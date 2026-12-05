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
import { buildAnimatedSpriteSet, type AnimatedSpriteSet } from '@/lib/canvas/sprite-animator';
import { AVATAR_IDS } from '@/lib/templates';

type IdleActivity = 'coffee' | 'board' | 'relax' | null;

interface SceneActor {
  config: AgentConfig;
  status: AgentStatus;
  x: number;
  y: number;
  floor: number;
  targetFloor: number;
  path: NavWaypoint[];
  facing: SceneFacing;
  facingScaleX: number;
  currentSpeed: number;
  walkCycle: number;
  onStairs: boolean;
  sitBlend: number;
  idleActivity: IdleActivity;
  pendingActivity: IdleActivity;
  speechText: string | null;
  speechUntil: number;
  nextLookAt: number;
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

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  startedAt: number;
  color: string;
  size: number;
}

export interface SceneEngineCallbacks {
  onHoverChange?: (target: CanvasHitTarget, clientX: number, clientY: number) => void;
  onSelectAgent?: (agentId: string) => void;
  onSelectEmptyDesk?: (deskSlot: DeskSlot) => void;
}

const WALK_SPEED_NORM_PER_SEC = 0.115;
const STAIR_SPEED_MULTIPLIER = 0.72;
const ACCEL_RATE = 0.44;

export class MultiSceneOfficeEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private sceneImages = new Map<SceneId, HTMLImageElement>();
  private standSprites = new Map<AvatarId, HTMLImageElement>();
  private seatedSprites = new Map<AvatarId, HTMLImageElement>();
  private animatedSets = new Map<AvatarId, AnimatedSpriteSet>();
  private sceneId: SceneId = 'tower';
  private actors = new Map<string, SceneActor>();
  private ripples: RippleEffect[] = [];
  private sparkles: SparkleParticle[] = [];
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
        actor.idleActivity = null;
      } else {
        actor.x = lounge.pos.x;
        actor.y = lounge.pos.y;
        actor.floor = lounge.floor;
        actor.targetFloor = lounge.floor;
        actor.facing = lounge.facing;
        actor.facingScaleX = lounge.facing === 'left' ? -1 : 1;
        actor.sitBlend = 0;
        actor.idleActivity = lounge.activity ?? 'relax';
      }
      actor.pendingActivity = actor.idleActivity;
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
        const initAct: IdleActivity = useSeatInitially ? null : (home.activity ?? 'relax');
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
          idleActivity: initAct,
          pendingActivity: initAct,
          speechText: null,
          speechUntil: 0,
          nextLookAt: this.elapsed + 3 + idx * 2.5,
          completedFlashUntil: 0,
          // Start strolling within a few seconds so the office immediately feels alive!
          nextIdleMoveAt: this.elapsed + 3.5 + idx * 3.5,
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
          actor.speechText = null;
          actor.nextIdleMoveAt = this.elapsed + 14 + actor.phaseOffset * 2;
        }
        break;
      }
      case 'agent_walking': {
        const actor = this.actors.get(event.agentId);
        const seat = def.seats[event.deskSlot];
        if (actor && seat) {
          actor.status = 'walking_to_desk';
          actor.idleActivity = null;
          actor.pendingActivity = null;
          actor.targetFloor = seat.floor;
          actor.speechText = 'En camino...';
          actor.speechUntil = this.elapsed + 2.2;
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
          actor.idleActivity = null;
          actor.pendingActivity = null;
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
        if (actor) {
          actor.status = 'waiting_approval';
          actor.speechText = '¿Revisás esto?';
          actor.speechUntil = this.elapsed + 4.5;
        }
        break;
      }
      case 'agent_completed': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'completed';
          actor.completedFlashUntil = this.elapsed + 2.8;
          actor.speechText = '¡Listo! ✓';
          actor.speechUntil = this.elapsed + 2.4;
          const ax = actor.x * SCENE_WIDTH;
          const ay = actor.y * SCENE_HEIGHT;
          this.ripples.push({
            x: ax,
            y: ay,
            startedAt: this.elapsed,
            color: '#30D158',
          });
          // Celebration sparkles burst
          const colors = ['#30D158', '#38BDF8', '#FDE047', '#FFFFFF'];
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + 0.3;
            this.sparkles.push({
              x: ax + Math.cos(ang) * 10,
              y: ay - 36 + Math.sin(ang) * 6,
              vx: Math.cos(ang) * (24 + (i % 3) * 10),
              vy: -38 - (i % 3) * 14,
              startedAt: this.elapsed,
              color: colors[i % colors.length],
              size: 3 + (i % 2) * 1.5,
            });
          }
        }
        break;
      }
      case 'agent_handoff': {
        const fromActor = this.actors.get(event.fromAgentId);
        const targetSeat = def.seats[event.toDeskSlot];
        if (fromActor && targetSeat) {
          fromActor.status = 'handoff';
          fromActor.idleActivity = null;
          fromActor.speechText = '¡Te paso mi parte!';
          fromActor.speechUntil = this.elapsed + 2.8;
          const lounge = def.loungeSpots[fromActor.config.deskSlot % def.loungeSpots.length];
          fromActor.pendingActivity = lounge.activity ?? 'relax';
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
        if (actor) {
          actor.status = 'error';
          actor.speechText = 'Hubo un error';
          actor.speechUntil = this.elapsed + 4;
        }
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
          actor.idleActivity = null;
          actor.pendingActivity = lounge.activity ?? 'relax';
          actor.path = buildSceneNavPath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          actor.nextIdleMoveAt = this.elapsed + 12 + idx * 4;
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
      const tryBuildSet = () => {
        if (this.animatedSets.has(avatarId)) return;
        const st = this.standSprites.get(avatarId);
        const se = this.seatedSprites.get(avatarId);
        if (st?.complete && st.naturalWidth > 0 && se?.complete && se.naturalWidth > 0) {
          this.animatedSets.set(avatarId, buildAnimatedSpriteSet(st, se));
        }
      };

      if (!this.standSprites.has(avatarId)) {
        const stand = new Image();
        stand.onload = tryBuildSet;
        stand.src = `/sprites/${avatarId}-stand.png`;
        this.standSprites.set(avatarId, stand);
      }
      if (!this.seatedSprites.has(avatarId)) {
        const seated = new Image();
        seated.onload = tryBuildSet;
        seated.src = `/sprites/${avatarId}-seated.png`;
        this.seatedSprites.set(avatarId, seated);
      }
      tryBuildSet();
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
    this.sparkles = this.sparkles.filter((s) => this.elapsed - s.startedAt < 1.25);

    for (const actor of this.actors.values()) {
      if (
        actor.status === 'completed' &&
        actor.completedFlashUntil > 0 &&
        this.elapsed >= actor.completedFlashUntil
      ) {
        actor.status = 'idle';
        actor.completedFlashUntil = 0;
      }
      if (actor.speechText && this.elapsed >= actor.speechUntil) {
        actor.speechText = null;
      }

      const wantsSeated = this.isSeatedAtDesk(actor);
      const sitRate = dt * 4.5;
      if (wantsSeated) {
        actor.sitBlend = Math.min(1, actor.sitBlend + sitRate);
      } else {
        actor.sitBlend = Math.max(0, actor.sitBlend - sitRate * 1.4);
      }

      const readyToWalk = actor.path.length > 0 && actor.sitBlend <= 0.35;

      if (readyToWalk) {
        actor.idleActivity = null;
        const next = actor.path[0];
        const dx = next.x - actor.x;
        const dy = next.y - actor.y;
        const dist = Math.hypot(dx, dy);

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
          actor.status === 'idle' ? WALK_SPEED_NORM_PER_SEC * 0.74 : WALK_SPEED_NORM_PER_SEC;
        const stairAdjusted = isStairSegment ? baseTarget * STAIR_SPEED_MULTIPLIER : baseTarget;
        const arrivalFactor = Math.min(1, Math.max(0.35, totalRemaining / 0.045));
        const desiredSpeed = stairAdjusted * arrivalFactor;

        if (actor.currentSpeed < desiredSpeed) {
          actor.currentSpeed = Math.min(desiredSpeed, actor.currentSpeed + ACCEL_RATE * dt);
        } else {
          actor.currentSpeed = Math.max(desiredSpeed, actor.currentSpeed - ACCEL_RATE * 1.3 * dt);
        }

        const step = actor.currentSpeed * dt;

        if (Math.abs(dx) > 0.008) {
          actor.facing = dx > 0 ? 'right' : 'left';
        }

        if (dist <= step) {
          actor.x = next.x;
          actor.y = next.y;
          actor.floor = next.floor;
          actor.walkCycle += dist * 68;
          actor.path.shift();

          if (actor.path.length === 0) {
            actor.floor = actor.targetFloor;
            actor.currentSpeed = 0;
            actor.onStairs = false;
            const seat = def.seats[actor.config.deskSlot];
            if (actor.status === 'working' || actor.status === 'walking_to_desk') {
              actor.facing = seat?.facing ?? 'right';
              actor.idleActivity = null;
            } else {
              if (actor.status === 'handoff') {
                actor.status = 'idle';
                actor.nextIdleMoveAt = this.elapsed + 12 + actor.phaseOffset * 2;
              }
              actor.idleActivity = actor.pendingActivity ?? 'relax';
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
          actor.walkCycle += step * (isStairSegment ? 84 : 68);
        }
      } else if (actor.path.length === 0) {
        actor.currentSpeed = 0;
        actor.onStairs = false;

        // Subtle curious look-around while standing idle
        if (actor.status === 'idle' && !wantsSeated && this.elapsed >= actor.nextLookAt) {
          actor.facing = actor.facing === 'left' ? 'right' : 'left';
          actor.nextLookAt = this.elapsed + 4.5 + ((actor.phaseOffset * 2.3) % 4);
        }

        // Lively autonomous strolls between verified corridor lounge spots (coffee, whiteboard, mezzanine...)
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
            actor.pendingActivity = pick.activity ?? 'relax';
            actor.path = buildSceneNavPath(
              this.sceneId,
              { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
              { pos: pick.pos, floor: pick.floor }
            );
          }
          actor.nextIdleMoveAt = this.elapsed + 11 + ((actor.phaseOffset * 3.1) % 8);
        }
      }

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

    // 2. Productive live monitor glow + work motes + empty-desk `+` pins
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

    // 4. Depth-sorted animated 32-bit character sprites
    const sorted = Array.from(this.actors.values()).sort((a, b) => a.y - b.y);
    for (const actor of sorted) {
      const showSeated = actor.sitBlend >= 0.5;
      const isMoving = actor.currentSpeed > 0.005;
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;

      const animSet = this.animatedSets.get(actor.config.avatarId);
      const fallbackSprite = showSeated
        ? this.seatedSprites.get(actor.config.avatarId)
        : this.standSprites.get(actor.config.avatarId);

      // Select the exact live animation frame!
      let frameSource: CanvasImageSource | undefined = fallbackSprite;
      let padHeightRatio = 1;
      if (animSet) {
        if (showSeated) {
          padHeightRatio = 1.08;
          if (actor.status === 'working') {
            const typeIdx = Math.floor(this.elapsed * 7.2 + actor.phaseOffset) % animSet.typingFrames.length;
            frameSource = animSet.typingFrames[typeIdx];
          } else {
            frameSource = animSet.seatedIdle;
          }
        } else if (isMoving) {
          padHeightRatio = 1.06;
          const walkIdx = Math.floor(actor.walkCycle * 1.15) % animSet.walkFrames.length;
          frameSource = animSet.walkFrames[walkIdx];
        } else {
          padHeightRatio = 1.06;
          frameSource = animSet.standIdle;
        }
      }

      const targetH = showSeated ? def.seatedHeightPx : def.standHeightPx;
      const strideSin = Math.sin(actor.walkCycle);
      const strideLift = isMoving
        ? Math.abs(strideSin) * (actor.onStairs ? -2.4 : -1.2)
        : 0;
      const forwardLean = isMoving
        ? (actor.facing === 'right' ? 0.015 : -0.015) * Math.min(1, actor.currentSpeed / WALK_SPEED_NORM_PER_SEC)
        : 0;

      const sitSettleY = showSeated
        ? def.seatOffsetY - (1 - actor.sitBlend) * 4
        : actor.sitBlend * 3;

      const breatheScaleY = !isMoving ? 1 + Math.sin(this.elapsed * 2.1 + actor.phaseOffset) * 0.011 : 1;
      const celebrateBob =
        actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 8.5)) * -4.5 : 0;

      ctx.save();
      // Grounded contact shadow pinned directly beneath feet/chair casters
      const shadowScale = isMoving ? 0.94 + Math.abs(strideSin) * 0.09 : 1;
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

      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#0A84FF' : 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py + (showSeated ? def.seatOffsetY - 1 : 0.5), 19, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (frameSource) {
        const fw =
          frameSource instanceof HTMLCanvasElement
            ? frameSource.width
            : (frameSource as HTMLImageElement).naturalWidth;
        const fh =
          frameSource instanceof HTMLCanvasElement
            ? frameSource.height
            : (frameSource as HTMLImageElement).naturalHeight;

        if (fw > 0 && fh > 0) {
          const aspect = fw / fh;
          const drawH = targetH * padHeightRatio;
          const drawW = drawH * aspect;

          ctx.translate(px, py + sitSettleY + strideLift + celebrateBob);
          ctx.rotate(forwardLean);
          ctx.scale(actor.facingScaleX, breatheScaleY);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(frameSource, -drawW / 2, -drawH, drawW, drawH);

          // Deliverable folder carried during handoff
          if (actor.status === 'handoff') {
            const unflip = actor.facingScaleX >= 0 ? 1 : -1;
            ctx.scale(unflip / Math.max(0.18, Math.abs(actor.facingScaleX)), 1);
            ctx.fillStyle = '#FEF3C7';
            ctx.strokeStyle = '#D97706';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(10, -targetH * 0.56, 15, 12, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#F59E0B';
            ctx.fillRect(10, -targetH * 0.56, 7, 3);
          }

          // Steaming coffee cup prop when taking a coffee break!
          if (!isMoving && !showSeated && actor.status === 'idle' && actor.idleActivity === 'coffee') {
            const unflip = actor.facingScaleX >= 0 ? 1 : -1;
            ctx.scale(unflip / Math.max(0.18, Math.abs(actor.facingScaleX)), 1);
            const cupX = actor.facing === 'left' ? -16 : 9;
            const cupY = -targetH * 0.52;
            ctx.fillStyle = '#F8FAFC';
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(cupX, cupY, 8, 9, 2);
            ctx.fill();
            ctx.stroke();
            // Animated rising steam wisps
            for (let s = 0; s < 2; s++) {
              const cyc = (this.elapsed * 0.9 + s * 0.5 + actor.phaseOffset) % 1;
              ctx.strokeStyle = `rgba(226, 232, 240, ${Math.sin(cyc * Math.PI) * 0.8})`;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(cupX + 2.5 + s * 3, cupY - 2 - cyc * 11);
              ctx.lineTo(cupX + 3.5 + s * 3 + Math.sin(cyc * 6) * 1.5, cupY - 5 - cyc * 11);
              ctx.stroke();
            }
          }
        }
      }
      ctx.restore();
    }

    // 5. Celebration sparkles
    for (const sp of this.sparkles) {
      const age = this.elapsed - sp.startedAt;
      if (age < 0) continue;
      const t = age / 1.25;
      const sx = sp.x + sp.vx * age;
      const sy = sp.y + sp.vy * age + 28 * age * age;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Floating nameplates + lively activity & speech bubbles on top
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
        ? Math.abs(Math.sin(actor.walkCycle)) * (actor.onStairs ? -2.4 : -1.2)
        : 0;
      const celebrateBob =
        actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 8.5)) * -4.5 : 0;
      const sitSettleY = showSeated ? def.seatOffsetY : 0;
      const plateY = Math.round(py + sitSettleY - targetH - 22 + strideLift + celebrateBob);

      drawMockupNameplate(
        ctx,
        px,
        plateY,
        actor.config.name,
        actor.status,
        isSelected,
        isHovered,
        this.elapsed
      );

      // Contextual live bubble above nameplate (speech, coding pulse, coffee/idea/chat)
      let bubble: { text: string; accent: string } | null = null;
      if (actor.speechText) {
        bubble = {
          text: actor.speechText,
          accent:
            actor.status === 'waiting_approval'
              ? '#FF9F0A'
              : actor.status === 'completed'
                ? '#30D158'
                : '#38BDF8',
        };
      } else if (actor.status === 'working' && showSeated) {
        const icons = ['</> trabajando', '⚡ analizando', '··· generando'];
        const pick = icons[Math.floor((this.elapsed * 0.65 + actor.phaseOffset) % icons.length)];
        bubble = { text: pick, accent: '#0A84FF' };
      } else if (!isMoving && !showSeated && actor.status === 'idle') {
        const wave = Math.sin(this.elapsed * 0.55 + actor.phaseOffset);
        if (actor.idleActivity === 'board' && wave > 0.35) {
          bubble = { text: '💡 planificando', accent: '#FBBF24' };
        } else if (actor.idleActivity === 'coffee' && wave > 0.45) {
          bubble = { text: '☕ pausa café', accent: '#D97706' };
        } else if (wave > 0.65) {
          // Check if a teammate is nearby to show subtle chat bubble
          const nearTeammate = sorted.some(
            (other) =>
              other.config.id !== actor.config.id &&
              other.floor === actor.floor &&
              Math.hypot(other.x - actor.x, other.y - actor.y) < 0.17
          );
          if (nearTeammate) {
            bubble = { text: '💬 charlando...', accent: '#94A3B8' };
          }
        }
      }

      if (bubble) {
        drawActivityBubble(ctx, px, plateY - 24, bubble.text, bubble.accent);
      }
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

function drawActivityBubble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  text: string,
  accent: string
): void {
  ctx.save();
  ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 16;
  const h = 20;
  const x = Math.round(cx - w / 2);

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 999);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 0.5);
  ctx.restore();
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
