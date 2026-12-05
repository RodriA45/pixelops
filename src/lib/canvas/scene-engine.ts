import type { AgentConfig, AgentStatus, AvatarId, DeskSlot, OfficeEvent, SceneId } from '@/lib/types';
import type { CanvasHitTarget } from '@/lib/canvas/office-map';
import {
  SCENE_DEFINITIONS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  buildSceneNavPath,
  hitTestScene,
  mapClientPointToSceneNorm,
  type NavWaypoint,
  type SceneFacing,
} from '@/lib/canvas/scenes';
import { AVATAR_IDS } from '@/lib/templates';

interface SceneActor {
  config: AgentConfig;
  status: AgentStatus;
  x: number;
  y: number;
  floor: number;
  targetFloor: number;
  path: NavWaypoint[];
  facing: SceneFacing;
  /** Smoothly interpolated horizontal facing (-1 left .. +1 right) */
  facingScaleX: number;
  /** Current normalized walk speed for smooth acceleration & deceleration */
  currentSpeed: number;
  /** Accumulated stride phase driven by real distance traveled (never moonwalks) */
  walkCycle: number;
  /** True while traversing a staircase segment */
  onStairs: boolean;
  /** Smoothly blended seated posture (0 = standing, 1 = fully seated in chair) */
  sitBlend: number;
  completedFlashUntil: number;
  nextIdleMoveAt: number;
  phaseOffset: number;
}

interface RippleEffect {
  x: number;
  y: number;
  startedAt: number;
  color: string;
}

export interface SceneEngineCallbacks {
  onHoverChange?: (target: CanvasHitTarget, clientX: number, clientY: number) => void;
  onSelectAgent?: (agentId: string) => void;
  onSelectEmptyDesk?: (deskSlot: DeskSlot) => void;
}

const WALK_SPEED_NORM_PER_SEC = 0.115;
const STAIR_SPEED_MULTIPLIER = 0.72;
const ACCEL_RATE = 0.42; // norm/s^2 smooth start & stop inertia

export class MultiSceneOfficeEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private sceneImages = new Map<SceneId, HTMLImageElement>();
  private standSprites = new Map<AvatarId, HTMLImageElement>();
  private seatedSprites = new Map<AvatarId, HTMLImageElement>();
  private sceneId: SceneId = 'tower';
  private actors = new Map<string, SceneActor>();
  private ripples: RippleEffect[] = [];
  private selectedAgentId: string | null = null;
  private hoveredTarget: CanvasHitTarget = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;
  private callbacks: SceneEngineCallbacks;

  private readonly boundVisibilityChange = () => this.onVisibilityChange();
  private readonly boundPointerMove = (e: PointerEvent) => this.onPointerMove(e);
  private readonly boundPointerLeave = () => this.onPointerLeave();
  private readonly boundClick = (e: MouseEvent) => this.onClick(e);

  constructor(initialScene: SceneId = 'tower', callbacks: SceneEngineCallbacks = {}) {
    this.sceneId = initialScene;
    this.callbacks = callbacks;
  }

  attach(canvas: HTMLCanvasElement): void {
    this.detach();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = SCENE_WIDTH;
    canvas.height = SCENE_HEIGHT;

    this.preloadAssets();

    document.addEventListener('visibilitychange', this.boundVisibilityChange);
    canvas.addEventListener('pointermove', this.boundPointerMove);
    canvas.addEventListener('pointerleave', this.boundPointerLeave);
    canvas.addEventListener('click', this.boundClick);

    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  detach(): void {
    this.stopLoop();
    document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    if (this.canvas) {
      this.canvas.removeEventListener('pointermove', this.boundPointerMove);
      this.canvas.removeEventListener('pointerleave', this.boundPointerLeave);
      this.canvas.removeEventListener('click', this.boundClick);
    }
    this.canvas = null;
    this.ctx = null;
  }

  setMissionTitle(_title: string): void {}

  setScene(nextScene: SceneId): void {
    if (nextScene === this.sceneId) return;
    const prevWasSeated = new Map<string, boolean>();
    for (const actor of this.actors.values()) {
      prevWasSeated.set(actor.config.id, this.isSeatedAtDesk(actor));
    }
    this.sceneId = nextScene;
    const def = SCENE_DEFINITIONS[nextScene];

    let idx = 0;
    for (const actor of this.actors.values()) {
      const seat = def.seats[actor.config.deskSlot] ?? def.seats[0];
      const lounge = def.loungeSpots[(idx - 1 + def.loungeSpots.length) % def.loungeSpots.length];
      const atDesk =
        prevWasSeated.get(actor.config.id) ||
        actor.status === 'working' ||
        actor.status === 'waiting_approval' ||
        actor.status === 'error' ||
        actor.status === 'walking_to_desk';

      if (atDesk) {
        actor.x = seat.seatPos.x;
        actor.y = seat.seatPos.y;
        actor.floor = seat.floor;
        actor.targetFloor = seat.floor;
        actor.facing = seat.facing;
        actor.facingScaleX = seat.facing === 'left' ? -1 : 1;
        actor.sitBlend = 1;
      } else {
        actor.x = lounge.pos.x;
        actor.y = lounge.pos.y;
        actor.floor = lounge.floor;
        actor.targetFloor = lounge.floor;
        actor.facing = lounge.facing;
        actor.facingScaleX = lounge.facing === 'left' ? -1 : 1;
        actor.sitBlend = 0;
      }
      actor.path = [];
      actor.currentSpeed = 0;
      actor.onStairs = false;
      idx++;
    }
  }

  setSelectedAgent(agentId: string | null): void {
    this.selectedAgentId = agentId;
  }

  setAgents(agents: AgentConfig[]): void {
    const def = SCENE_DEFINITIONS[this.sceneId];
    const nextMap = new Map<string, SceneActor>();
    agents.forEach((agent, idx) => {
      const existing = this.actors.get(agent.id);
      if (existing) {
        existing.config = agent;
        nextMap.set(agent.id, existing);
      } else {
        const seat = def.seats[agent.deskSlot] ?? def.seats[0];
        const home = def.loungeSpots[(idx - 1 + def.loungeSpots.length) % def.loungeSpots.length];
        const useSeatInitially = idx === 0;
        const initFacing = useSeatInitially ? seat.facing : home.facing;
        nextMap.set(agent.id, {
          config: agent,
          status: 'idle',
          x: useSeatInitially ? seat.seatPos.x : home.pos.x,
          y: useSeatInitially ? seat.seatPos.y : home.pos.y,
          floor: useSeatInitially ? seat.floor : home.floor,
          targetFloor: useSeatInitially ? seat.floor : home.floor,
          path: [],
          facing: initFacing,
          facingScaleX: initFacing === 'left' ? -1 : 1,
          currentSpeed: 0,
          walkCycle: idx * 1.4,
          onStairs: false,
          sitBlend: useSeatInitially ? 1 : 0,
          completedFlashUntil: 0,
          nextIdleMoveAt: this.elapsed + 14 + idx * 7,
          phaseOffset: idx * 1.9,
        });
      }
    });
    this.actors = nextMap;
  }

  handleEvent(event: OfficeEvent): void {
    const def = SCENE_DEFINITIONS[this.sceneId];

    switch (event.type) {
      case 'run_started': {
        for (const actor of this.actors.values()) {
          actor.status = 'idle';
          actor.completedFlashUntil = 0;
          actor.nextIdleMoveAt = this.elapsed + 18 + actor.phaseOffset * 2;
        }
        break;
      }
      case 'agent_walking': {
        const actor = this.actors.get(event.agentId);
        const seat = def.seats[event.deskSlot];
        if (actor && seat) {
          actor.status = 'walking_to_desk';
          actor.targetFloor = seat.floor;
          actor.path = buildSceneNavPath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: seat.seatPos, floor: seat.floor }
          );
        }
        break;
      }
      case 'agent_working': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          const seat = def.seats[actor.config.deskSlot];
          actor.status = 'working';
          if (seat) {
            const dist = Math.hypot(actor.x - seat.seatPos.x, actor.y - seat.seatPos.y);
            if (dist > 0.02) {
              actor.targetFloor = seat.floor;
              actor.path = buildSceneNavPath(
                this.sceneId,
                { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
                { pos: seat.seatPos, floor: seat.floor }
              );
            } else {
              actor.x = seat.seatPos.x;
              actor.y = seat.seatPos.y;
              actor.floor = seat.floor;
              actor.path = [];
              actor.currentSpeed = 0;
              actor.onStairs = false;
              actor.facing = seat.facing;
            }
          }
        }
        break;
      }
      case 'agent_waiting_approval': {
        const actor = this.actors.get(event.agentId);
        if (actor) actor.status = 'waiting_approval';
        break;
      }
      case 'agent_completed': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'completed';
          actor.completedFlashUntil = this.elapsed + 2.6;
          this.ripples.push({
            x: actor.x * SCENE_WIDTH,
            y: actor.y * SCENE_HEIGHT,
            startedAt: this.elapsed,
            color: '#30D158',
          });
        }
        break;
      }
      case 'agent_handoff': {
        const fromActor = this.actors.get(event.fromAgentId);
        const targetSeat = def.seats[event.toDeskSlot];
        if (fromActor && targetSeat) {
          fromActor.status = 'handoff';
          const lounge = def.loungeSpots[fromActor.config.deskSlot % def.loungeSpots.length];
          const toTarget = buildSceneNavPath(
            this.sceneId,
            { pos: { x: fromActor.x, y: fromActor.y }, floor: fromActor.floor },
            { pos: targetSeat.handoffPos, floor: targetSeat.floor }
          );
          const backToLounge = buildSceneNavPath(
            this.sceneId,
            { pos: targetSeat.handoffPos, floor: targetSeat.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          fromActor.targetFloor = lounge.floor;
          fromActor.path = [...toTarget, ...backToLounge];
          this.ripples.push({
            x: targetSeat.handoffPos.x * SCENE_WIDTH,
            y: targetSeat.handoffPos.y * SCENE_HEIGHT,
            startedAt: this.elapsed + 0.8,
            color: '#0A84FF',
          });
        }
        break;
      }
      case 'agent_error': {
        const actor = this.actors.get(event.agentId);
        if (actor) actor.status = 'error';
        break;
      }
      case 'run_completed':
      case 'run_cancelled': {
        let idx = 0;
        for (const actor of this.actors.values()) {
          if (event.type === 'run_cancelled') {
            actor.status = 'idle';
          }
          const lounge = def.loungeSpots[idx % def.loungeSpots.length];
          actor.targetFloor = lounge.floor;
          actor.path = buildSceneNavPath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          actor.nextIdleMoveAt = this.elapsed + 14 + idx * 5;
          idx++;
        }
        break;
      }
      case 'agent_chunk':
        break;
    }
  }

  private preloadAssets(): void {
    for (const id of Object.keys(SCENE_DEFINITIONS) as SceneId[]) {
      if (!this.sceneImages.has(id)) {
        const img = new Image();
        img.src = SCENE_DEFINITIONS[id].imageUrl;
        this.sceneImages.set(id, img);
      }
    }
    for (const avatarId of AVATAR_IDS) {
      if (!this.standSprites.has(avatarId)) {
        const stand = new Image();
        stand.src = `/sprites/${avatarId}-stand.png`;
        this.standSprites.set(avatarId, stand);
      }
      if (!this.seatedSprites.has(avatarId)) {
        const seated = new Image();
        seated.src = `/sprites/${avatarId}-seated.png`;
        this.seatedSprites.set(avatarId, seated);
      }
    }
  }

  private isSeatedAtDesk(actor: SceneActor): boolean {
    if (actor.path.length > 0) return false;
    const seat = SCENE_DEFINITIONS[this.sceneId].seats[actor.config.deskSlot];
    if (!seat) return false;
    return Math.hypot(actor.x - seat.seatPos.x, actor.y - seat.seatPos.y) < 0.022;
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private onVisibilityChange(): void {
    if (document.hidden) {
      this.stopLoop();
    } else {
      this.lastTimestamp = performance.now();
      this.startLoop();
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    const def = SCENE_DEFINITIONS[this.sceneId];
    this.ripples = this.ripples.filter((r) => this.elapsed - r.startedAt < 1.3);

    for (const actor of this.actors.values()) {
      if (
        actor.status === 'completed' &&
        actor.completedFlashUntil > 0 &&
        this.elapsed >= actor.completedFlashUntil
      ) {
        actor.status = 'idle';
        actor.completedFlashUntil = 0;
      }

      // Smoothly ease seated posture (sit down / stand up)
      const wantsSeated = this.isSeatedAtDesk(actor);
      const sitRate = dt * 4.5;
      if (wantsSeated) {
        actor.sitBlend = Math.min(1, actor.sitBlend + sitRate);
      } else {
        actor.sitBlend = Math.max(0, actor.sitBlend - sitRate * 1.4);
      }

      // Wait briefly to stand up cleanly from chair before walking out
      const readyToWalk = actor.path.length > 0 && actor.sitBlend <= 0.35;

      if (readyToWalk) {
        const next = actor.path[0];
        const dx = next.x - actor.x;
        const dy = next.y - actor.y;
        const dist = Math.hypot(dx, dy);

        // Compute total remaining distance to gently decelerate before stopping
        let totalRemaining = dist;
        for (let i = 0; i < actor.path.length - 1; i++) {
          totalRemaining += Math.hypot(
            actor.path[i + 1].x - actor.path[i].x,
            actor.path[i + 1].y - actor.path[i].y
          );
        }

        const isStairSegment = Boolean(next.isStair);
        actor.onStairs = isStairSegment;

        const baseTarget =
          actor.status === 'idle' ? WALK_SPEED_NORM_PER_SEC * 0.72 : WALK_SPEED_NORM_PER_SEC;
        const stairAdjusted = isStairSegment ? baseTarget * STAIR_SPEED_MULTIPLIER : baseTarget;
        // Gentle ease-out in the final 0.045 norm units of the walk
        const arrivalFactor = Math.min(1, Math.max(0.32, totalRemaining / 0.045));
        const desiredSpeed = stairAdjusted * arrivalFactor;

        if (actor.currentSpeed < desiredSpeed) {
          actor.currentSpeed = Math.min(desiredSpeed, actor.currentSpeed + ACCEL_RATE * dt);
        } else {
          actor.currentSpeed = Math.max(desiredSpeed, actor.currentSpeed - ACCEL_RATE * 1.3 * dt);
        }

        const step = actor.currentSpeed * dt;

        // Hysteresis prevents rapid horizontal mirroring jitter on near-vertical paths
        if (Math.abs(dx) > 0.008) {
          actor.facing = dx > 0 ? 'right' : 'left';
        }

        if (dist <= step) {
          actor.x = next.x;
          actor.y = next.y;
          actor.floor = next.floor;
          actor.walkCycle += dist * 58;
          actor.path.shift();

          if (actor.path.length === 0) {
            actor.floor = actor.targetFloor;
            actor.currentSpeed = 0;
            actor.onStairs = false;
            const seat = def.seats[actor.config.deskSlot];
            if (actor.status === 'working' || actor.status === 'walking_to_desk') {
              actor.facing = seat?.facing ?? 'right';
            } else if (actor.status === 'handoff') {
              actor.status = 'idle';
              actor.nextIdleMoveAt = this.elapsed + 14 + actor.phaseOffset * 2;
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
          actor.walkCycle += step * (isStairSegment ? 74 : 58);
        }
      } else if (actor.path.length === 0) {
        actor.currentSpeed = 0;
        actor.onStairs = false;

        // Calm, natural idle strolls between verified open lounge spots
        if (
          actor.status === 'idle' &&
          !wantsSeated &&
          this.elapsed >= actor.nextIdleMoveAt
        ) {
          const freeSpots = def.loungeSpots.filter((spot) => {
            if (Math.hypot(spot.pos.x - actor.x, spot.pos.y - actor.y) < 0.065) return false;
            for (const other of this.actors.values()) {
              if (other.config.id === actor.config.id) continue;
              if (Math.hypot(spot.pos.x - other.x, spot.pos.y - other.y) < 0.075) return false;
            }
            return true;
          });

          if (freeSpots.length > 0) {
            const pick =
              freeSpots[Math.floor((this.elapsed * 7 + actor.phaseOffset) % freeSpots.length)];
            actor.targetFloor = pick.floor;
            actor.path = buildSceneNavPath(
              this.sceneId,
              { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
              { pos: pick.pos, floor: pick.floor }
            );
          }
          actor.nextIdleMoveAt = this.elapsed + 16 + ((actor.phaseOffset * 3.7) % 10);
        }
      }

      // Smoothly glide horizontal facing scale between -1 and +1 (no abrupt snap)
      const targetScaleX = actor.facing === 'left' ? -1 : 1;
      const turnLerp = Math.min(1, dt * 14);
      actor.facingScaleX += (targetScaleX - actor.facingScaleX) * turnLerp;
      if (Math.abs(actor.facingScaleX) < 0.18) {
        actor.facingScaleX = targetScaleX * 0.18;
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const def = SCENE_DEFINITIONS[this.sceneId];

    // Transparent canvas so the illustrated floating diorama blends seamlessly in Dark & Light modes
    ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    // 1. Illustrated transparent PNG office diorama
    const img = this.sceneImages.get(this.sceneId);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    }

    const occupiedBySlot = new Map<DeskSlot, SceneActor>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);
    }

    // 2. Productive live monitor glow + work motes + interactive empty-desk `+` pins
    for (const seat of def.seats) {
      const occupant = occupiedBySlot.get(seat.slot);
      const isWorkingAtDesk =
        Boolean(occupant) && occupant!.status === 'working' && this.isSeatedAtDesk(occupant!);
      const isWaitingAtDesk =
        Boolean(occupant) &&
        occupant!.status === 'waiting_approval' &&
        this.isSeatedAtDesk(occupant!);

      if (isWorkingAtDesk || isWaitingAtDesk) {
        const mx = seat.monitorPos.x * SCENE_WIDTH;
        const my = seat.monitorPos.y * SCENE_HEIGHT;
        const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 4.2);
        const radius = this.sceneId === 'tower' ? 44 : 58;
        const glowColor = isWaitingAtDesk ? 'rgba(255, 159, 10, 0.55)' : def.monitorGlowColor;
        const grad = ctx.createRadialGradient(mx, my, 4, mx, my, radius);
        grad.addColorStop(0, glowColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.fill();

        if (isWorkingAtDesk) {
          for (let i = 0; i < 3; i++) {
            const cycle = (this.elapsed * 0.72 + i * 0.33) % 1;
            const moteX = mx + Math.sin(cycle * Math.PI * 2 + i * 2) * 11;
            const moteY = my - 8 - cycle * 22;
            ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.9;
            ctx.fillStyle = '#7DD3FC';
            ctx.beginPath();
            ctx.arc(moteX, moteY, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (!occupant) {
        const isHovered =
          this.hoveredTarget?.type === 'empty_desk' && this.hoveredTarget.deskSlot === seat.slot;
        drawEmptySeatPin(
          ctx,
          seat.seatPos.x * SCENE_WIDTH,
          seat.seatPos.y * SCENE_HEIGHT - 16,
          isHovered,
          this.elapsed
        );
      }
    }

    // 3. Handoff & completion ripples
    for (const r of this.ripples) {
      const age = this.elapsed - r.startedAt;
      if (age < 0) continue;
      const progress = Math.min(1, age / 1.1);
      ctx.save();
      ctx.globalAlpha = (1 - progress) * 0.78;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 12 + progress * 34, 6 + progress * 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Depth-sorted real 32-bit illustrated character sprites with grounded physics
    const sorted = Array.from(this.actors.values()).sort((a, b) => a.y - b.y);
    for (const actor of sorted) {
      const showSeated = actor.sitBlend >= 0.5;
      const isMoving = actor.currentSpeed > 0.005;
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;

      const sprite = showSeated
        ? this.seatedSprites.get(actor.config.avatarId)
        : this.standSprites.get(actor.config.avatarId);

      const targetH = showSeated ? def.seatedHeightPx : def.standHeightPx;

      // Grounded stride physics — feet stay planted close to floor shadow (zero cartoon floating!)
      const strideSin = Math.sin(actor.walkCycle);
      const strideLift = isMoving
        ? Math.abs(strideSin) * (actor.onStairs ? -2.4 : -1.4)
        : 0;
      const strideScaleY = isMoving ? 1 - Math.abs(strideSin) * 0.018 : 1;
      const strideScaleX = isMoving ? 1 + Math.abs(strideSin) * 0.014 : 1;
      // Gentle forward lean into movement instead of side-to-side rocking
      const forwardLean = isMoving
        ? (actor.facing === 'right' ? 0.018 : -0.018) * Math.min(1, actor.currentSpeed / WALK_SPEED_NORM_PER_SEC)
        : 0;

      // Smooth sit-down crouch settle
      const sitSettleY = showSeated
        ? def.seatOffsetY - (1 - actor.sitBlend) * 4
        : actor.sitBlend * 3;

      const breatheScaleY = !isMoving ? 1 + Math.sin(this.elapsed * 2.1 + actor.phaseOffset) * 0.01 : 1;
      const typingMicroY =
        actor.status === 'working' && showSeated
          ? Math.sin(this.elapsed * 14 + actor.phaseOffset) * 0.7
          : 0;
      const celebrateBob =
        actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 8.5)) * -4.5 : 0;

      ctx.save();
      // Grounded contact shadow pinned directly beneath feet/chair casters
      const shadowScale = isMoving ? 0.94 + Math.abs(strideSin) * 0.08 : 1;
      ctx.fillStyle = showSeated ? 'rgba(10, 14, 24, 0.22)' : 'rgba(10, 14, 24, 0.36)';
      ctx.beginPath();
      ctx.ellipse(
        px,
        py + (showSeated ? def.seatOffsetY - 1 : 0.5),
        (showSeated ? 14 : 13) * shadowScale,
        (showSeated ? 4.2 : 4.6) * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle Apple blue selection ring on floor
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#0A84FF' : 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py + (showSeated ? def.seatOffsetY - 1 : 0.5), 19, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const aspect = sprite.naturalWidth / sprite.naturalHeight;
        const drawH = targetH;
        const drawW = drawH * aspect;

        ctx.translate(px, py + sitSettleY + strideLift + typingMicroY + celebrateBob);
        ctx.rotate(forwardLean);
        ctx.scale(actor.facingScaleX * strideScaleX, breatheScaleY * strideScaleY);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);

        if (actor.status === 'handoff') {
          const unflip = actor.facingScaleX >= 0 ? 1 : -1;
          ctx.scale(unflip / Math.max(0.18, Math.abs(actor.facingScaleX)), 1);
          ctx.fillStyle = '#FEF3C7';
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(drawW * 0.22, -drawH * 0.62, 15, 12, 3);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Crisp floating nameplates on top so labels are always legible
    for (const actor of sorted) {
      const showSeated = actor.sitBlend >= 0.5;
      const isMoving = actor.currentSpeed > 0.005;
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;
      const targetH = showSeated ? def.seatedHeightPx : def.standHeightPx;
      const strideLift = isMoving
        ? Math.abs(Math.sin(actor.walkCycle)) * (actor.onStairs ? -2.4 : -1.4)
        : 0;
      const celebrateBob =
        actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 8.5)) * -4.5 : 0;
      const sitSettleY = showSeated ? def.seatOffsetY : 0;

      drawMockupNameplate(
        ctx,
        px,
        Math.round(py + sitSettleY - targetH - 22 + strideLift + celebrateBob),
        actor.config.name,
        actor.status,
        isSelected,
        isHovered,
        this.elapsed
      );
    }
  }

  private computeHit(clientX: number, clientY: number): CanvasHitTarget {
    if (!this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const norm = mapClientPointToSceneNorm(clientX, clientY, rect);
    if (!norm) return null;
    const boxes = Array.from(this.actors.values()).map((a) => ({
      agentId: a.config.id,
      deskSlot: a.config.deskSlot,
      x: a.x,
      y: a.y,
    }));
    return hitTestScene(norm.x, norm.y, this.sceneId, boxes);
  }

  private onPointerMove(e: PointerEvent): void {
    const target = this.computeHit(e.clientX, e.clientY);
    this.hoveredTarget = target;
    if (this.canvas) {
      this.canvas.style.cursor = target ? 'pointer' : 'default';
    }
    this.callbacks.onHoverChange?.(target, e.clientX, e.clientY);
  }

  private onPointerLeave(): void {
    this.hoveredTarget = null;
    if (this.canvas) {
      this.canvas.style.cursor = 'default';
    }
    this.callbacks.onHoverChange?.(null, 0, 0);
  }

  private onClick(e: MouseEvent): void {
    const target = this.computeHit(e.clientX, e.clientY);
    if (!target) return;
    if (target.type === 'agent') {
      this.callbacks.onSelectAgent?.(target.agentId);
    } else if (target.type === 'empty_desk') {
      this.callbacks.onSelectEmptyDesk?.(target.deskSlot);
    }
  }
}

function drawEmptySeatPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hovered: boolean,
  time: number
): void {
  const pulse = hovered ? 1 : 0.7 + 0.16 * Math.sin(time * 2.4);
  const r = hovered ? 12 : 9.5;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = hovered ? '#0A84FF' : 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = hovered ? '#FFFFFF' : 'rgba(255, 255, 255, 0.38)';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(Math.round(x - 4), Math.round(y - 0.8), 8, 1.6);
  ctx.fillRect(Math.round(x - 0.8), Math.round(y - 4), 1.6, 8);
  ctx.restore();
}

function drawMockupNameplate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  name: string,
  status: AgentStatus,
  selected: boolean,
  hovered: boolean,
  time: number
): void {
  ctx.save();
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  const label = name.slice(0, 14);
  const showShield = selected || status === 'completed';
  const hasBadge =
    showShield ||
    status === 'working' ||
    status === 'waiting_approval' ||
    status === 'error';

  const textW = Math.ceil(ctx.measureText(label).width);
  const badgeExtra = hasBadge ? 20 : 0;
  const padX = 10;
  const w = textW + padX * 2 + badgeExtra;
  const h = 24;
  const x = Math.round(cx - w / 2);

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  if (selected) {
    ctx.fillStyle = 'rgba(18, 42, 78, 0.94)';
  } else if (hovered) {
    ctx.fillStyle = 'rgba(24, 32, 48, 0.94)';
  } else {
    ctx.fillStyle = 'rgba(22, 29, 43, 0.88)';
  }
  ctx.fill();

  ctx.lineWidth = selected ? 1.5 : 1;
  ctx.strokeStyle = selected ? '#38BDF8' : 'rgba(148, 163, 184, 0.36)';
  ctx.stroke();

  ctx.fillStyle = selected ? '#7DD3FC' : '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + h / 2 + 0.5);

  if (hasBadge) {
    const bx = x + padX + textW + 10;
    const by = y + h / 2;
    let badgeBg = '#30D158';
    let glyph = '✓';
    if (status === 'working') {
      badgeBg = '#0A84FF';
      glyph = Math.floor(time * 3) % 2 === 0 ? '••' : '•';
    } else if (status === 'waiting_approval') {
      badgeBg = '#FF9F0A';
      glyph = '!';
    } else if (status === 'error') {
      badgeBg = '#FF453A';
      glyph = '×';
    }

    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fillStyle = badgeBg;
    ctx.fill();
    ctx.fillStyle = status === 'waiting_approval' ? '#111827' : '#FFFFFF';
    ctx.font = '700 9px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(glyph, bx, by + 0.5);
  }

  ctx.restore();
}
