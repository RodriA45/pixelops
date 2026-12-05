import type { AgentConfig, AgentStatus, AvatarId, DeskSlot, OfficeEvent, SceneId } from '@/lib/types';
import type { CanvasHitTarget } from '@/lib/canvas/office-map';
import {
  SCENE_DEFINITIONS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  buildScenePath,
  hitTestScene,
  mapClientPointToSceneNorm,
  type NormPoint,
  type SceneFacing,
} from '@/lib/canvas/scenes';
import { AVATAR_PALETTES } from '@/lib/canvas/sprites';

interface SceneActor {
  config: AgentConfig;
  status: AgentStatus;
  x: number;
  y: number;
  floor: number;
  targetFloor: number;
  path: NormPoint[];
  facing: SceneFacing;
  completedFlashUntil: number;
  nextIdleMoveAt: number;
  idleActivity: 'coffee' | 'board' | 'relax';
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

// Natural unhurried human walking pace
const WALK_SPEED_NORM_PER_SEC = 0.135;

export class MultiSceneOfficeEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private images = new Map<SceneId, HTMLImageElement>();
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

    this.preloadScenes();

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
      const lounge = def.loungeSpots[idx % def.loungeSpots.length];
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
      } else {
        actor.x = lounge.pos.x;
        actor.y = lounge.pos.y;
        actor.floor = lounge.floor;
        actor.targetFloor = lounge.floor;
        actor.facing = lounge.facing;
        actor.idleActivity = lounge.activity ?? 'relax';
      }
      actor.path = [];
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
        const home = def.loungeSpots[idx % def.loungeSpots.length];
        const useSeatInitially = idx === 0;
        nextMap.set(agent.id, {
          config: agent,
          status: 'idle',
          x: useSeatInitially ? seat.seatPos.x : home.pos.x,
          y: useSeatInitially ? seat.seatPos.y : home.pos.y,
          floor: useSeatInitially ? seat.floor : home.floor,
          targetFloor: useSeatInitially ? seat.floor : home.floor,
          path: [],
          facing: useSeatInitially ? seat.facing : home.facing,
          completedFlashUntil: 0,
          nextIdleMoveAt: this.elapsed + 6 + idx * 4.5,
          idleActivity: home.activity ?? 'relax',
          phaseOffset: idx * 1.7,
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
          actor.nextIdleMoveAt = this.elapsed + 14 + actor.phaseOffset;
        }
        break;
      }
      case 'agent_walking': {
        const actor = this.actors.get(event.agentId);
        const seat = def.seats[event.deskSlot];
        if (actor && seat) {
          actor.status = 'walking_to_desk';
          actor.targetFloor = seat.floor;
          actor.path = buildScenePath(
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
            if (dist > 0.025) {
              actor.targetFloor = seat.floor;
              actor.path = buildScenePath(
                this.sceneId,
                { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
                { pos: seat.seatPos, floor: seat.floor }
              );
            } else {
              actor.x = seat.seatPos.x;
              actor.y = seat.seatPos.y;
              actor.floor = seat.floor;
              actor.path = [];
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
        }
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
            color: '#34C759',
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
          const toTarget = buildScenePath(
            this.sceneId,
            { pos: { x: fromActor.x, y: fromActor.y }, floor: fromActor.floor },
            { pos: targetSeat.handoffPos, floor: targetSeat.floor }
          );
          const backToLounge = buildScenePath(
            this.sceneId,
            { pos: targetSeat.handoffPos, floor: targetSeat.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          fromActor.targetFloor = lounge.floor;
          fromActor.path = [...toTarget, ...backToLounge];
          this.ripples.push({
            x: targetSeat.handoffPos.x * SCENE_WIDTH,
            y: targetSeat.handoffPos.y * SCENE_HEIGHT,
            startedAt: this.elapsed + 0.7,
            color: '#0A84FF',
          });
        }
        break;
      }
      case 'agent_error': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'error';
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
          actor.idleActivity = lounge.activity ?? 'relax';
          actor.path = buildScenePath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          actor.nextIdleMoveAt = this.elapsed + 9 + idx * 4;
          idx++;
        }
        break;
      }
      case 'agent_chunk':
        break;
    }
  }

  private preloadScenes(): void {
    for (const id of Object.keys(SCENE_DEFINITIONS) as SceneId[]) {
      if (this.images.has(id)) continue;
      const img = new Image();
      img.src = SCENE_DEFINITIONS[id].imageUrl;
      this.images.set(id, img);
    }
  }

  private isSeatedAtDesk(actor: SceneActor): boolean {
    if (actor.path.length > 0) return false;
    const seat = SCENE_DEFINITIONS[this.sceneId].seats[actor.config.deskSlot];
    if (!seat) return false;
    return Math.hypot(actor.x - seat.seatPos.x, actor.y - seat.seatPos.y) < 0.025;
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const step = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - this.lastTimestamp) / 1000));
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

    // Prune expired ripples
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

      if (actor.path.length > 0) {
        const next = actor.path[0];
        const dx = next.x - actor.x;
        const dy = next.y - actor.y;
        const dist = Math.hypot(dx, dy);
        // Slightly slower speed for calm idle strolling, normal for task walks
        const speed = actor.status === 'idle' ? WALK_SPEED_NORM_PER_SEC * 0.65 : WALK_SPEED_NORM_PER_SEC;
        const step = speed * dt;

        if (this.sceneId === 'loft') {
          if (Math.abs(dx) > 0.001) actor.facing = dx > 0 ? 'right' : 'left';
        } else if (Math.abs(dx) > Math.abs(dy)) {
          actor.facing = dx > 0 ? 'right' : 'left';
        } else if (Math.abs(dy) > 0.001) {
          actor.facing = dy > 0 ? 'down' : 'up';
        }

        if (dist <= step) {
          actor.x = next.x;
          actor.y = next.y;
          actor.path.shift();
          if (actor.path.length === 0) {
            actor.floor = actor.targetFloor;
            const seat = def.seats[actor.config.deskSlot];
            if (actor.status === 'working' || actor.status === 'walking_to_desk') {
              actor.facing = seat?.facing ?? 'up';
            } else if (actor.status === 'handoff') {
              actor.status = 'idle';
              actor.facing = 'down';
              actor.nextIdleMoveAt = this.elapsed + 8 + actor.phaseOffset;
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      } else if (actor.status === 'idle' && !this.isSeatedAtDesk(actor) && this.elapsed >= actor.nextIdleMoveAt) {
        // Calm autonomous studio life: stroll to another free lounge spot
        const freeSpots = def.loungeSpots.filter((spot) => {
          const farFromSelf = Math.hypot(spot.pos.x - actor.x, spot.pos.y - actor.y) > 0.06;
          if (!farFromSelf) return false;
          for (const other of this.actors.values()) {
            if (other.config.id === actor.config.id) continue;
            if (Math.hypot(spot.pos.x - other.x, spot.pos.y - other.y) < 0.06) return false;
          }
          return true;
        });

        if (freeSpots.length > 0) {
          const pick = freeSpots[Math.floor((this.elapsed * 13 + actor.phaseOffset) % freeSpots.length)];
          actor.targetFloor = pick.floor;
          actor.idleActivity = pick.activity ?? 'relax';
          actor.path = buildScenePath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: pick.pos, floor: pick.floor }
          );
        }
        actor.nextIdleMoveAt = this.elapsed + 11 + ((actor.phaseOffset * 2.3) % 7);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const def = SCENE_DEFINITIONS[this.sceneId];

    // 1. Background illustrated scene
    const img = this.images.get(this.sceneId);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = this.sceneId === 'loft';
      ctx.drawImage(img, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    } else {
      ctx.fillStyle = def.themeMode === 'dark' ? '#000000' : '#F2F2F7';
      ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    }

    const occupiedBySlot = new Map<DeskSlot, SceneActor>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);
    }

    // 2. Active monitor ambient glow + floating work motes + open-desk "+" pins
    for (const seat of def.seats) {
      const occupant = occupiedBySlot.get(seat.slot);
      const isWorkingAtDesk =
        Boolean(occupant) && occupant!.status === 'working' && this.isSeatedAtDesk(occupant!);

      if (isWorkingAtDesk) {
        const mx = seat.monitorPos.x * SCENE_WIDTH;
        const my = seat.monitorPos.y * SCENE_HEIGHT;
        const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 4.2);
        const radius = this.sceneId === 'studio' ? 74 : 58;
        const grad = ctx.createRadialGradient(mx, my, 4, mx, my, radius);
        grad.addColorStop(0, def.monitorGlowColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rising "active work" glowing motes above monitor
        for (let i = 0; i < 3; i++) {
          const cycle = (this.elapsed * 0.75 + i * 0.33) % 1;
          const moteX = mx + Math.sin(cycle * Math.PI * 2 + i * 2) * 14;
          const moteY = my - 10 - cycle * 26;
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
          ctx.fillStyle = def.themeMode === 'dark' ? '#7DD3FC' : '#007AFF';
          ctx.beginPath();
          ctx.arc(moteX, moteY, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (!occupant) {
        const isHovered =
          this.hoveredTarget?.type === 'empty_desk' && this.hoveredTarget.deskSlot === seat.slot;
        drawEmptySeatPin(
          ctx,
          seat.seatPos.x * SCENE_WIDTH,
          seat.seatPos.y * SCENE_HEIGHT,
          isHovered,
          def.themeMode === 'dark',
          this.elapsed
        );
      }
    }

    // 3. Handoff / completion expanding ripples
    for (const r of this.ripples) {
      const age = this.elapsed - r.startedAt;
      if (age < 0) continue;
      const progress = Math.min(1, age / 1.1);
      ctx.save();
      ctx.globalAlpha = (1 - progress) * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 12 + progress * 34, 6 + progress * 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Depth-sorted animated characters
    const sorted = Array.from(this.actors.values()).sort((a, b) => a.y - b.y);
    for (const actor of sorted) {
      const seated = this.isSeatedAtDesk(actor);
      const isMoving = actor.path.length > 0;
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;
      const visualStatus: AgentStatus =
        actor.status === 'working' && !seated
          ? 'walking_to_desk'
          : isMoving && actor.status === 'idle'
            ? 'walking_to_desk'
            : actor.status;

      if (def.characterStyle === 'loft-editorial') {
        drawLoftPerson(ctx, px, py, {
          avatarId: actor.config.avatarId,
          name: actor.config.name,
          status: visualStatus,
          facing: actor.facing,
          seated,
          isMoving,
          selected: isSelected,
          hovered: isHovered,
          idleActivity: actor.idleActivity,
          phaseOffset: actor.phaseOffset,
          time: this.elapsed,
        });
      } else {
        drawDetailedPixelCharacter(ctx, px, py, {
          avatarId: actor.config.avatarId,
          name: actor.config.name,
          status: visualStatus,
          facing: actor.facing,
          seated,
          isMoving,
          isIso: def.characterStyle === 'pixel-iso',
          selected: isSelected,
          hovered: isHovered,
          scale: this.sceneId === 'tower' ? 3.2 : 4.2,
          darkTheme: def.themeMode === 'dark',
          idleActivity: actor.idleActivity,
          phaseOffset: actor.phaseOffset,
          time: this.elapsed,
        });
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

/* ------------------------------------------------------------------ */
/* Subtle Open-Desk Pin (iOS Glass Circle)                             */
/* ------------------------------------------------------------------ */

function drawEmptySeatPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hovered: boolean,
  dark: boolean,
  time: number
): void {
  const pulse = hovered ? 1 : 0.72 + 0.16 * Math.sin(time * 2.2);
  const r = hovered ? 14 : 11;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = hovered
    ? '#007AFF'
    : dark
      ? 'rgba(28, 28, 30, 0.76)'
      : 'rgba(255, 255, 255, 0.86)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = hovered
    ? '#FFFFFF'
    : dark
      ? 'rgba(255, 255, 255, 0.28)'
      : 'rgba(0, 0, 0, 0.18)';
  ctx.stroke();

  ctx.fillStyle = hovered ? '#FFFFFF' : dark ? '#F5F5F7' : '#1D1D1F';
  ctx.fillRect(Math.round(x - 4), Math.round(y - 0.8), 8, 1.6);
  ctx.fillRect(Math.round(x - 0.8), Math.round(y - 4), 1.6, 8);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* iOS-Style Floating Pill Nameplate & Status Badge                    */
/* ------------------------------------------------------------------ */

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawNameplate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  name: string,
  selected: boolean,
  hovered: boolean,
  darkTheme: boolean
): void {
  ctx.save();
  ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  const label = name.slice(0, 14);
  const padX = 10;
  const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
  const h = 21;
  const x = Math.round(cx - w / 2);

  drawRoundedPill(ctx, x, y, w, h, 10.5);
  if (selected) {
    ctx.fillStyle = darkTheme ? '#0A84FF' : '#007AFF';
  } else if (hovered) {
    ctx.fillStyle = darkTheme ? 'rgba(44, 44, 46, 0.96)' : 'rgba(29, 29, 31, 0.88)';
  } else {
    ctx.fillStyle = darkTheme ? 'rgba(28, 28, 30, 0.82)' : 'rgba(255, 255, 255, 0.90)';
  }
  ctx.fill();

  ctx.lineWidth = 0.75;
  ctx.strokeStyle = selected
    ? 'rgba(255,255,255,0.4)'
    : darkTheme
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(0, 0, 0, 0.10)';
  ctx.stroke();

  ctx.fillStyle = selected || hovered || darkTheme ? '#FFFFFF' : '#1D1D1F';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, y + h / 2 + 0.5);
  ctx.restore();
}

function drawStatusTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  status: AgentStatus,
  time: number
): void {
  if (status === 'idle' || status === 'walking_to_desk' || status === 'handoff') return;
  const floatY = Math.sin(time * 4) * 2.8;
  const y = Math.round(topY - 28 + floatY);

  ctx.save();
  let bg = '#1C1C1E';
  let fg = '#FFFFFF';
  let text = '•••';

  if (status === 'working') {
    const dots = '•'.repeat((Math.floor(time * 2.5) % 3) + 1);
    bg = '#007AFF';
    fg = '#FFFFFF';
    text = dots;
  } else if (status === 'waiting_approval') {
    bg = '#FF9F0A';
    fg = '#1D1D1F';
    text = '!';
  } else if (status === 'completed') {
    bg = '#34C759';
    fg = '#FFFFFF';
    text = '✓';
  } else if (status === 'error') {
    bg = '#FF3B30';
    fg = '#FFFFFF';
    text = '×';
  }

  ctx.font = '700 13px -apple-system, BlinkMacSystemFont, sans-serif';
  const w = Math.max(26, Math.ceil(ctx.measureText(text).width) + 16);
  const h = 23;
  const x = Math.round(cx - w / 2);

  drawRoundedPill(ctx, x, y, w, h, 11.5);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 0.5);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* High-Craft Shaded Pixel Character (Tower 3/4 Iso & Studio Top-Down) */
/* ------------------------------------------------------------------ */

function drawDetailedPixelCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  opts: {
    avatarId: AvatarId;
    name: string;
    status: AgentStatus;
    facing: SceneFacing;
    seated: boolean;
    isMoving: boolean;
    isIso: boolean;
    selected: boolean;
    hovered: boolean;
    scale: number;
    darkTheme: boolean;
    idleActivity: 'coffee' | 'board' | 'relax';
    phaseOffset: number;
    time: number;
  }
): void {
  const pal = AVATAR_PALETTES[opts.avatarId] ?? AVATAR_PALETTES.cobalt;
  const s = opts.scale;
  const walkCycle = Math.floor(opts.time * 7.5) % 4; // 4-frame smooth stride
  const strideL = opts.isMoving ? (walkCycle === 0 ? -1.4 : walkCycle === 2 ? 0.8 : 0) : 0;
  const strideR = opts.isMoving ? (walkCycle === 2 ? -1.4 : walkCycle === 0 ? 0.8 : 0) : 0;
  const walkBob = opts.isMoving ? (walkCycle % 2 === 1 ? -1.1 * s : 0) : 0;
  const breathe = !opts.isMoving ? Math.sin(opts.time * 2.2 + opts.phaseOffset) * 0.35 * s : 0;
  const isBlinking = ((opts.time + opts.phaseOffset) % 4.1) > 3.96;
  const celebrateBob = opts.status === 'completed' ? Math.abs(Math.sin(opts.time * 9)) * -3 * s : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Soft directional contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2.2 * s, 6.4 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle selection halo
  if (opts.selected || opts.hovered) {
    ctx.strokeStyle = opts.selected ? '#0A84FF' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2.2 * s, 8.2 * s, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const x0 = Math.round(cx - 8 * s);
  const y0 = Math.round(cy - 18 * s + walkBob + breathe + celebrateBob);
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x0 + x * s),
      Math.round(y0 + y * s),
      Math.round(w * s),
      Math.round(h * s)
    );
  };

  const out = '#1A1614';

  // Legs with 4-frame alternating gait
  if (!opts.seated) {
    px(4, 16, 3.5, 4.5 + strideL, out);
    px(8.5, 16, 3.5, 4.5 + strideR, out);
    px(4.8, 16, 2, 3.2 + strideL, pal.pants);
    px(9.2, 16, 2, 3.2 + strideR, pal.pants);
    px(4.8, 19.2 + strideL, 2, 1, '#2B2420');
    px(9.2, 19.2 + strideR, 2, 1, '#2B2420');
  }

  // Torso with directional shading
  px(2, 9, 12, 8, out);
  px(3, 10, 10, 6, pal.shirt);
  px(3, 10, 10, 1, 'rgba(255,255,255,0.22)');
  px(3, 14, 10, 2, pal.shirtShade);
  if (opts.facing === 'down' || (opts.isIso && opts.facing !== 'up')) {
    const collarShift = opts.facing === 'left' ? -1 : opts.facing === 'right' ? 1 : 0;
    px(6 + collarShift, 10, 4, 1, pal.accent);
    px(7 + collarShift, 11, 2, 1, pal.accent);
  }

  // Expressive arms: typing, swinging while walking, sipping coffee when idle, or carrying brief
  const isWorking = opts.status === 'working' && opts.seated;
  const typeBeat = isWorking ? Math.sin(opts.time * 16 + opts.phaseOffset) : 0;
  const armSwing = opts.isMoving ? (walkCycle === 0 ? 1 : walkCycle === 2 ? -1 : 0) : 0;
  const sippingCoffee =
    !opts.isMoving &&
    !opts.seated &&
    opts.status === 'idle' &&
    opts.idleActivity === 'coffee' &&
    Math.sin(opts.time * 1.1 + opts.phaseOffset) > 0.35;

  px(1.5, 10 + armSwing * 0.6, 2, 5, pal.shirtShade);
  px(12.5, 10 - armSwing * 0.6, 2, 5, pal.shirtShade);
  px(1.5, 14.5 + armSwing * 0.6 - (typeBeat > 0 ? 1 : 0), 2, 1.5, pal.skin);
  px(12.5, 14.5 - armSwing * 0.6 - (typeBeat < 0 ? 1 : 0), 2, 1.5, pal.skin);

  if (sippingCoffee) {
    // Tiny warm espresso cup held up
    px(12, 11.5, 3, 3, out);
    px(12.5, 12, 2, 2, '#F5EFE2');
  } else if (opts.status === 'handoff') {
    px(11, 11, 6, 5, out);
    px(12, 12, 4, 3, '#FEF3C7');
    px(12, 12, 4, 1, '#F59E0B');
  }

  // Head (gentle scanning micro-tilt while working)
  const headShiftX = isWorking ? Math.sin(opts.time * 2.6 + opts.phaseOffset) * 0.4 : 0;
  px(3 + headShiftX, 0, 10, 10, out);
  if (opts.facing === 'up') {
    px(4 + headShiftX, 1, 8, 8, pal.hair);
    px(5 + headShiftX, 2, 3, 1, 'rgba(255,255,255,0.18)');
    if (pal.hairStyle === 'long') {
      px(3 + headShiftX, 8, 10, 4, out);
      px(4 + headShiftX, 8, 8, 3, pal.hair);
    }
  } else {
    px(4 + headShiftX, 1, 8, 3, pal.hair);
    px(4 + headShiftX, 4, 8, 5, pal.skin);
    px(4 + headShiftX, 4, 1, 2, pal.hair);
    px(11 + headShiftX, 4, 1, 2, pal.hair);
    const lookShift = opts.facing === 'left' ? -1 : opts.facing === 'right' ? 1 : 0;
    if (!isBlinking) {
      px(5.5 + lookShift + headShiftX, 6, 1.2, 1.8, '#171311');
      px(9.3 + lookShift + headShiftX, 6, 1.2, 1.8, '#171311');
    } else {
      px(5.3 + lookShift + headShiftX, 6.8, 1.6, 0.7, '#171311');
      px(9.1 + lookShift + headShiftX, 6.8, 1.6, 0.7, '#171311');
    }
    if (pal.glasses) {
      px(5 + lookShift + headShiftX, 6, 2.2, 1.8, 'rgba(224,242,254,0.85)');
      px(8.8 + lookShift + headShiftX, 6, 2.2, 1.8, 'rgba(224,242,254,0.85)');
      px(7.2 + lookShift + headShiftX, 6.4, 1.6, 0.8, out);
    }
  }

  if (pal.hairStyle === 'bun') {
    px(5 + headShiftX, -2.5, 6, 3.5, out);
    px(6 + headShiftX, -1.8, 4, 2, pal.hair);
  }

  ctx.restore();

  drawNameplate(
    ctx,
    cx,
    Math.round(cy + 6 * s),
    opts.name,
    opts.selected,
    opts.hovered,
    opts.darkTheme
  );
  drawStatusTag(ctx, cx, Math.round(y0), opts.status, opts.time);
}

/* ------------------------------------------------------------------ */
/* Architectural Illustrated Human Figures (Loft Scene — Realistic)    */
/* ------------------------------------------------------------------ */

const LOFT_OUTFITS: Record<
  AvatarId,
  { jacket: string; jacketDark: string; shirt: string; trousers: string; hair: string; skin: string; longHair: boolean }
> = {
  cobalt: {
    jacket: '#2C3E50',
    jacketDark: '#1E2B38',
    shirt: '#F8FAFC',
    trousers: '#1E242B',
    hair: '#2A1F1A',
    skin: '#ECC1A1',
    longHair: true,
  },
  emerald: {
    jacket: '#374A43',
    jacketDark: '#26342F',
    shirt: '#F4F1EA',
    trousers: '#232629',
    hair: '#3D2B1F',
    skin: '#DFAA84',
    longHair: false,
  },
  amber: {
    jacket: '#8C5A32',
    jacketDark: '#6B4223',
    shirt: '#FAF7F2',
    trousers: '#2A2E35',
    hair: '#4A2C1D',
    skin: '#F0C7A8',
    longHair: true,
  },
  violet: {
    jacket: '#3D3B4F',
    jacketDark: '#2A2838',
    shirt: '#F5F5F7',
    trousers: '#1F2026',
    hair: '#1B191C',
    skin: '#CE9671',
    longHair: false,
  },
  rose: {
    jacket: '#6E3B42',
    jacketDark: '#522A30',
    shirt: '#FAF5F2',
    trousers: '#242429',
    hair: '#3A2118',
    skin: '#ECC0A2',
    longHair: true,
  },
  slate: {
    jacket: '#3F464D',
    jacketDark: '#2B3036',
    shirt: '#F4F6F8',
    trousers: '#1C1E21',
    hair: '#26292E',
    skin: '#E3B290',
    longHair: false,
  },
};

function drawLoftPerson(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  opts: {
    avatarId: AvatarId;
    name: string;
    status: AgentStatus;
    facing: SceneFacing;
    seated: boolean;
    isMoving: boolean;
    selected: boolean;
    hovered: boolean;
    idleActivity: 'coffee' | 'board' | 'relax';
    phaseOffset: number;
    time: number;
  }
): void {
  const o = LOFT_OUTFITS[opts.avatarId] ?? LOFT_OUTFITS.cobalt;
  const dir = opts.facing === 'left' ? -1 : 1;
  const isWorking = opts.status === 'working' && opts.seated;
  const breathe = Math.sin(opts.time * 2.1 + opts.phaseOffset) * 1.1;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft architectural ground contact shadow
  if (!opts.seated) {
    ctx.fillStyle = 'rgba(24, 24, 27, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 19, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle selection indicator on floor
  if (opts.selected || opts.hovered) {
    ctx.strokeStyle = opts.selected ? '#007AFF' : 'rgba(24,24,27,0.35)';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.ellipse(0, opts.seated ? 48 : 1.5, 22, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.scale(dir, 1);

  if (opts.seated) {
    // Seated figure matching the real chair cushion & walnut desktop height
    const lean = isWorking ? 4 + Math.sin(opts.time * 5 + opts.phaseOffset) * 1.2 : 1;
    const typeL = isWorking ? Math.sin(opts.time * 13 + opts.phaseOffset) * 2.2 : 0;

    // Back shin & shoe resting flat on floor
    ctx.fillStyle = '#181A1E';
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.lineTo(24, -4);
    ctx.lineTo(20, 42);
    ctx.lineTo(13, 42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(12, 40, 17, 6, 3);
    ctx.fill();

    // Thigh resting cleanly on ergonomic chair seat
    ctx.fillStyle = o.trousers;
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.quadraticCurveTo(6, -13, 24, -7);
    ctx.lineTo(22, 4);
    ctx.quadraticCurveTo(4, 3, -11, 1);
    ctx.closePath();
    ctx.fill();

    // Front shin & shoe
    ctx.beginPath();
    ctx.moveTo(16, -5);
    ctx.lineTo(25, -4);
    ctx.lineTo(23, 43);
    ctx.lineTo(16, 43);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111113';
    ctx.beginPath();
    ctx.roundRect(15, 41, 18, 6, 3);
    ctx.fill();

    // Tailored blazer torso (anatomical back curve + tapered waist)
    ctx.fillStyle = o.jacket;
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.quadraticCurveTo(-15 + lean * 0.3, -34, -8 + lean * 0.6, -58 + breathe * 0.4);
    ctx.quadraticCurveTo(0 + lean * 0.7, -64 + breathe * 0.4, 9 + lean * 0.7, -56 + breathe * 0.4);
    ctx.quadraticCurveTo(13 + lean * 0.4, -30, 8, -4);
    ctx.closePath();
    ctx.fill();

    // Crisp shirt collar peeking at neckline
    ctx.fillStyle = o.shirt;
    ctx.beginPath();
    ctx.moveTo(2 + lean * 0.7, -59 + breathe * 0.4);
    ctx.lineTo(10 + lean * 0.7, -55 + breathe * 0.4);
    ctx.lineTo(6 + lean * 0.6, -42 + breathe * 0.4);
    ctx.closePath();
    ctx.fill();

    // Articulated shoulder -> elbow -> forearm reaching cleanly to keyboard on desk
    ctx.strokeStyle = o.jacketDark;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-1 + lean * 0.6, -50 + breathe * 0.4);
    ctx.lineTo(8 + lean * 0.8, -28 + breathe * 0.2);
    ctx.lineTo(29 + lean, -29 + typeL);
    ctx.stroke();

    // Hand over keyboard
    ctx.fillStyle = o.skin;
    ctx.beginPath();
    ctx.ellipse(32 + lean, -29 + typeL, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Profile neck & sculpted head
    drawLoftProfileHead(ctx, 2 + lean * 0.9, -74 + breathe * 0.5, o);
  } else {
    // Standing / Walking architectural human figure (~136px tall, feet at y = 0)
    const walkT = opts.time * 6.2 + opts.phaseOffset;
    const stride = opts.isMoving ? Math.sin(walkT) : 0;
    const kneeLiftA = opts.isMoving ? Math.max(0, Math.cos(walkT)) * 6 : 0;
    const kneeLiftB = opts.isMoving ? Math.max(0, -Math.cos(walkT)) * 6 : 0;
    const stepBob = opts.isMoving ? Math.abs(Math.sin(walkT)) * -3.5 : 0;

    ctx.translate(0, stepBob);

    // Back leg (hip -> knee -> ankle)
    const backFootX = -stride * 17;
    const backKneeX = -stride * 8 + 3;
    drawTrouserLeg(ctx, -2, -58, backKneeX, -30 - kneeLiftB * 0.5, backFootX, -4 - kneeLiftB, '#1B1D21');

    // Front leg
    const frontFootX = stride * 17;
    const frontKneeX = stride * 8 + 3;
    drawTrouserLeg(ctx, 2, -58, frontKneeX, -30 - kneeLiftA * 0.5, frontFootX, -4 - kneeLiftA, o.trousers);

    // Tailored blazer / sweater torso with realistic sloped shoulders & waist taper
    ctx.fillStyle = o.jacket;
    ctx.beginPath();
    ctx.moveTo(-11, -55);
    ctx.quadraticCurveTo(-13, -84, -9, -108 + breathe * 0.5);
    ctx.quadraticCurveTo(0, -114 + breathe * 0.5, 10, -107 + breathe * 0.5);
    ctx.quadraticCurveTo(12, -82, 10, -55);
    ctx.closePath();
    ctx.fill();

    // Crisp shirt neckline & blazer lapel highlight
    ctx.fillStyle = o.shirt;
    ctx.beginPath();
    ctx.moveTo(2, -110 + breathe * 0.5);
    ctx.lineTo(10, -106 + breathe * 0.5);
    ctx.lineTo(6, -92 + breathe * 0.5);
    ctx.closePath();
    ctx.fill();

    // Arm: natural opposite walk swing, coffee cup sip, or holding brief folder
    const armSwing = opts.isMoving ? -stride * 13 : 0;
    const holdingCoffee =
      !opts.isMoving &&
      opts.status === 'idle' &&
      opts.idleActivity === 'coffee' &&
      Math.sin(opts.time * 1.1 + opts.phaseOffset) > 0.25;

    ctx.strokeStyle = o.jacketDark;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-1, -101 + breathe * 0.5);
    if (opts.status === 'handoff') {
      ctx.lineTo(6, -80);
      ctx.lineTo(18, -82);
      ctx.stroke();
      // Sleek architectural document folder
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(15, -92, 14, 18, 2);
      ctx.fill();
      ctx.stroke();
    } else if (holdingCoffee) {
      ctx.lineTo(6, -82 + breathe * 0.4);
      ctx.lineTo(16, -86 + breathe * 0.4);
      ctx.stroke();
      // Ceramic takeaway cup
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#A1A1AA';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(15, -95 + breathe * 0.4, 7, 10, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78716C';
      ctx.fillRect(15, -91 + breathe * 0.4, 7, 3);
    } else {
      ctx.lineTo(armSwing * 0.55, -80 + breathe * 0.3);
      ctx.lineTo(armSwing, -61 + breathe * 0.2);
      ctx.stroke();
      ctx.fillStyle = o.skin;
      ctx.beginPath();
      ctx.arc(armSwing, -59 + breathe * 0.2, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Profile neck & sculpted head
    drawLoftProfileHead(ctx, 1, -125 + breathe * 0.6, o);
  }

  ctx.restore();

  const headTopY = opts.seated ? cy - 88 : cy - 140;
  const tagY = opts.seated ? cy + 50 : cy + 8;
  drawNameplate(ctx, cx, tagY, opts.name, opts.selected, opts.hovered, false);
  drawStatusTag(ctx, cx, headTopY, opts.status, opts.time);
}

function drawTrouserLeg(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  kx: number,
  ky: number,
  fx: number,
  fy: number,
  color: string
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.lineTo(fx, fy);
  ctx.stroke();

  // Sleek tapered shoe
  ctx.fillStyle = '#111113';
  ctx.beginPath();
  ctx.roundRect(fx - 4, fy - 1, 15, 5.5, 2.8);
  ctx.fill();
}

function drawLoftProfileHead(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  o: { hair: string; skin: string; longHair: boolean }
): void {
  // Neck
  ctx.fillStyle = o.skin;
  ctx.fillRect(hx - 3.5, hy + 8, 7, 10);

  // Sculpted side-profile head & jaw
  ctx.beginPath();
  ctx.ellipse(hx + 1, hy, 9.5, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Subtle profile nose bridge
  ctx.beginPath();
  ctx.moveTo(hx + 9, hy - 2);
  ctx.lineTo(hx + 12.2, hy + 1.5);
  ctx.lineTo(hx + 9.2, hy + 3.5);
  ctx.closePath();
  ctx.fill();

  // Hair styling
  ctx.fillStyle = o.hair;
  ctx.beginPath();
  ctx.ellipse(hx - 1, hy - 3.5, 10.2, 9.2, -0.15, Math.PI * 0.85, Math.PI * 2.08);
  ctx.fill();
  // Back hair / bob or short cropped nape
  if (o.longHair) {
    ctx.beginPath();
    ctx.moveTo(hx - 10.5, hy - 4);
    ctx.quadraticCurveTo(hx - 12.5, hy + 9, hx - 7.5, hy + 18);
    ctx.lineTo(hx - 1, hy + 15);
    ctx.quadraticCurveTo(hx - 3, hy + 4, hx - 2, hy - 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(hx - 10, hy - 5, 7.5, 13, 3);
    ctx.fill();
  }
}
