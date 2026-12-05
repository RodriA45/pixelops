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
}

export interface SceneEngineCallbacks {
  onHoverChange?: (target: CanvasHitTarget, clientX: number, clientY: number) => void;
  onSelectAgent?: (agentId: string) => void;
  onSelectEmptyDesk?: (deskSlot: DeskSlot) => void;
}

const WALK_SPEED_NORM_PER_SEC = 0.24;

export class MultiSceneOfficeEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private images = new Map<SceneId, HTMLImageElement>();
  private sceneId: SceneId = 'tower';
  private actors = new Map<string, SceneActor>();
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

    // Reposition every actor cleanly to their matching seat or lounge spot in the new scene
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
        // Start newly added agents comfortably seated or in lounge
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
          actor.completedFlashUntil = this.elapsed + 2.2;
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
          actor.path = buildScenePath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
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
        const step = WALK_SPEED_NORM_PER_SEC * dt;

        if (this.sceneId === 'loft') {
          if (Math.abs(dx) > 0.002) actor.facing = dx > 0 ? 'right' : 'left';
        } else if (Math.abs(dx) > Math.abs(dy)) {
          actor.facing = dx > 0 ? 'right' : 'left';
        } else if (Math.abs(dy) > 0.002) {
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
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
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
      ctx.fillStyle = def.themeMode === 'dark' ? '#0C1220' : '#EFECE6';
      ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    }

    const occupiedBySlot = new Map<DeskSlot, SceneActor>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);
    }

    // 2. Active monitor ambient glow + open desk subtle "+" markers
    for (const seat of def.seats) {
      const occupant = occupiedBySlot.get(seat.slot);
      const isWorkingAtDesk =
        Boolean(occupant) && occupant!.status === 'working' && this.isSeatedAtDesk(occupant!);

      if (isWorkingAtDesk) {
        const mx = seat.monitorPos.x * SCENE_WIDTH;
        const my = seat.monitorPos.y * SCENE_HEIGHT;
        const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 5);
        const radius = this.sceneId === 'studio' ? 68 : 54;
        const grad = ctx.createRadialGradient(mx, my, 4, mx, my, radius);
        grad.addColorStop(0, def.monitorGlowColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.fill();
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

    // 3. Depth-sorted animated characters
    const sorted = Array.from(this.actors.values()).sort((a, b) => a.y - b.y);
    for (const actor of sorted) {
      const seated = this.isSeatedAtDesk(actor);
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;
      const visualStatus: AgentStatus =
        actor.status === 'working' && !seated ? 'walking_to_desk' : actor.status;

      if (def.characterStyle === 'loft-editorial') {
        drawLoftCharacter(ctx, px, py, {
          avatarId: actor.config.avatarId,
          name: actor.config.name,
          role: actor.config.role,
          status: visualStatus,
          facing: actor.facing,
          seated,
          selected: isSelected,
          hovered: isHovered,
          time: this.elapsed,
        });
      } else {
        drawDetailedPixelCharacter(ctx, px, py, {
          avatarId: actor.config.avatarId,
          name: actor.config.name,
          status: visualStatus,
          facing: actor.facing,
          seated,
          selected: isSelected,
          hovered: isHovered,
          scale: this.sceneId === 'tower' ? 3.2 : 4.2,
          darkTheme: def.themeMode === 'dark',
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
/* Subtle Open-Desk Pin                                                */
/* ------------------------------------------------------------------ */

function drawEmptySeatPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hovered: boolean,
  dark: boolean,
  time: number
): void {
  const pulse = hovered ? 1 : 0.72 + 0.18 * Math.sin(time * 2.5);
  const r = hovered ? 14 : 11;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = hovered
    ? dark
      ? 'rgba(56, 189, 248, 0.92)'
      : 'rgba(24, 24, 27, 0.88)'
    : dark
      ? 'rgba(15, 23, 42, 0.72)'
      : 'rgba(255, 255, 255, 0.82)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = hovered
    ? '#FFFFFF'
    : dark
      ? 'rgba(148, 163, 184, 0.55)'
      : 'rgba(24, 24, 27, 0.35)';
  ctx.stroke();

  // Crisp '+' symbol
  ctx.fillStyle = hovered
    ? dark
      ? '#0F172A'
      : '#FFFFFF'
    : dark
      ? '#E2E8F0'
      : '#27272A';
  ctx.fillRect(Math.round(x - 4), Math.round(y - 1), 8, 2);
  ctx.fillRect(Math.round(x - 1), Math.round(y - 4), 2, 8);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Refined Floating Nameplate & Status Badge                           */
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
  ctx.font = '600 12px ui-sans-serif, system-ui, -apple-system, sans-serif';
  const label = name.slice(0, 14);
  const padX = 9;
  const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
  const h = 21;
  const x = Math.round(cx - w / 2);

  drawRoundedPill(ctx, x, y, w, h, 6);
  if (selected) {
    ctx.fillStyle = darkTheme ? '#38BDF8' : '#18181B';
  } else if (hovered) {
    ctx.fillStyle = darkTheme ? 'rgba(30, 41, 59, 0.96)' : 'rgba(24, 24, 27, 0.88)';
  } else {
    ctx.fillStyle = darkTheme ? 'rgba(10, 15, 28, 0.84)' : 'rgba(255, 255, 255, 0.92)';
  }
  ctx.fill();

  ctx.lineWidth = 1;
  ctx.strokeStyle = selected
    ? darkTheme
      ? '#7DD3FC'
      : '#18181B'
    : darkTheme
      ? 'rgba(148, 163, 184, 0.35)'
      : 'rgba(24, 24, 27, 0.18)';
  ctx.stroke();

  ctx.fillStyle =
    selected && darkTheme
      ? '#090D16'
      : selected || hovered || darkTheme
        ? '#F8FAFC'
        : '#18181B';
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
  const floatY = Math.sin(time * 4.5) * 3;
  const y = Math.round(topY - 26 + floatY);

  ctx.save();
  let bg = '#0F172A';
  let fg = '#F8FAFC';
  let text = '•••';

  if (status === 'working') {
    const dots = '.'.repeat((Math.floor(time * 3) % 3) + 1);
    bg = '#0EA5E9';
    fg = '#FFFFFF';
    text = dots;
  } else if (status === 'waiting_approval') {
    bg = '#F59E0B';
    fg = '#0F172A';
    text = '!';
  } else if (status === 'completed') {
    bg = '#10B981';
    fg = '#FFFFFF';
    text = '✓';
  } else if (status === 'error') {
    bg = '#EF4444';
    fg = '#FFFFFF';
    text = '×';
  }

  ctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
  const w = Math.max(26, Math.ceil(ctx.measureText(text).width) + 14);
  const h = 22;
  const x = Math.round(cx - w / 2);

  drawRoundedPill(ctx, x, y, w, h, 11);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 0.5);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* High-Detail Shaded Pixel Character (Tower & Top-Down Studio)        */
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
    selected: boolean;
    hovered: boolean;
    scale: number;
    darkTheme: boolean;
    time: number;
  }
): void {
  const pal = AVATAR_PALETTES[opts.avatarId] ?? AVATAR_PALETTES.cobalt;
  const s = opts.scale;
  const isWalking = opts.status === 'walking_to_desk' || opts.status === 'handoff';
  const stepPhase = Math.floor(opts.time * 8) % 2;
  const bob = isWalking ? -stepPhase * s : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Soft directional contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2 * s, 6.2 * s, 2.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection ring on floor
  if (opts.selected || opts.hovered) {
    ctx.strokeStyle = opts.selected
      ? opts.darkTheme
        ? '#38BDF8'
        : '#D95D39'
      : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2 * s, 8 * s, 3.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const x0 = Math.round(cx - 8 * s);
  const y0 = Math.round(cy - 18 * s + bob);
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x0 + x * s), Math.round(y0 + y * s), Math.round(w * s), Math.round(h * s));
  };

  const out = '#1A1614';

  // Legs (hidden/tucked when seated)
  if (!opts.seated) {
    const lShift = isWalking ? (stepPhase === 0 ? -1 : 0) : 0;
    const rShift = isWalking ? (stepPhase === 1 ? -1 : 0) : 0;
    px(4, 16, 8, 5, out);
    px(5, 16, 2, 3 + lShift, pal.pants);
    px(9, 16, 2, 3 + rShift, pal.pants);
    px(5, 19 + lShift, 2, 1, '#2B2420');
    px(9, 19 + rShift, 2, 1, '#2B2420');
  }

  // Torso with shoulder highlight & shading
  px(2, 9, 12, 8, out);
  px(3, 10, 10, 6, pal.shirt);
  px(3, 10, 10, 1, 'rgba(255,255,255,0.22)');
  px(3, 14, 10, 2, pal.shirtShade);
  if (opts.facing === 'down') {
    px(6, 10, 4, 1, pal.accent);
    px(7, 11, 2, 1, pal.accent);
  }

  // Arms
  const typeBeat = opts.status === 'working' && opts.seated ? (Math.floor(opts.time * 9) % 2) : 0;
  px(2, 10, 2, 5, pal.shirtShade);
  px(12, 10, 2, 5, pal.shirtShade);
  px(2, 14 - typeBeat, 2, 1.5, pal.skin);
  px(12, 14 - (1 - typeBeat), 2, 1.5, pal.skin);

  // Handoff glowing document packet
  if (opts.status === 'handoff') {
    px(11, 11, 6, 5, out);
    px(12, 12, 4, 3, '#FEF3C7');
    px(12, 12, 4, 1, '#F59E0B');
  }

  // Head
  px(3, 0, 10, 10, out);
  if (opts.facing === 'up') {
    px(4, 1, 8, 8, pal.hair);
    px(5, 2, 3, 1, 'rgba(255,255,255,0.16)');
    if (pal.hairStyle === 'long') {
      px(3, 8, 10, 4, out);
      px(4, 8, 8, 3, pal.hair);
    }
  } else {
    px(4, 1, 8, 3, pal.hair);
    px(4, 4, 8, 5, pal.skin);
    px(4, 4, 1, 2, pal.hair);
    px(11, 4, 1, 2, pal.hair);
    const shift = opts.facing === 'left' ? -1 : opts.facing === 'right' ? 1 : 0;
    px(5.5 + shift, 6, 1.2, 1.8, '#171311');
    px(9.3 + shift, 6, 1.2, 1.8, '#171311');
    if (pal.glasses) {
      px(5 + shift, 6, 2.2, 1.8, 'rgba(224,242,254,0.85)');
      px(8.8 + shift, 6, 2.2, 1.8, 'rgba(224,242,254,0.85)');
      px(7.2 + shift, 6.4, 1.6, 0.8, out);
    }
  }

  if (pal.hairStyle === 'bun') {
    px(5, -2.5, 6, 3.5, out);
    px(6, -1.8, 4, 2, pal.hair);
  }

  ctx.restore();

  drawNameplate(ctx, cx, Math.round(cy + 6 * s), opts.name, opts.selected, opts.hovered, opts.darkTheme);
  drawStatusTag(ctx, cx, Math.round(y0), opts.status, opts.time);
}

/* ------------------------------------------------------------------ */
/* Editorial Architectural Side-Profile Figure (Loft Scene)            */
/* ------------------------------------------------------------------ */

function drawLoftCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  opts: {
    avatarId: AvatarId;
    name: string;
    role: string;
    status: AgentStatus;
    facing: SceneFacing;
    seated: boolean;
    selected: boolean;
    hovered: boolean;
    time: number;
  }
): void {
  const pal = AVATAR_PALETTES[opts.avatarId] ?? AVATAR_PALETTES.cobalt;
  const dir = opts.facing === 'left' ? -1 : 1;
  const isWalking = opts.status === 'walking_to_desk' || opts.status === 'handoff';
  const isWorking = opts.status === 'working' && opts.seated;

  ctx.save();
  ctx.translate(cx, cy);

  // Subtle floor shadow when standing/walking
  if (!opts.seated) {
    ctx.fillStyle = 'rgba(24, 24, 27, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.selected || opts.hovered) {
    ctx.strokeStyle = opts.selected ? '#18181B' : 'rgba(24,24,27,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, opts.seated ? 42 : 1, 20, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.scale(dir, 1);

  if (opts.seated) {
    // Seated architectural silhouette in chair, leaning gently toward monitor
    const lean = isWorking ? 2 + Math.sin(opts.time * 8) * 1.2 : 0;

    // Legs (thigh + shin resting on floor)
    ctx.fillStyle = pal.pants;
    ctx.beginPath();
    ctx.roundRect(-5, -10, 26, 9, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(14, -4, 8, 38, 4);
    ctx.fill();
    // Shoe
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.roundRect(14, 31, 15, 5, 2.5);
    ctx.fill();

    // Torso / blazer
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.roundRect(-10 + lean * 0.4, -52, 20, 44, 7);
    ctx.fill();
    // Shirt collar accent
    ctx.fillStyle = pal.accent;
    ctx.fillRect(3 + lean * 0.4, -50, 5, 10);

    // Forearm reaching toward keyboard
    const armBounce = isWorking ? Math.sin(opts.time * 14) * 2 : 0;
    ctx.strokeStyle = pal.shirtShade;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0 + lean * 0.4, -42);
    ctx.lineTo(14 + lean, -24);
    ctx.lineTo(28 + lean, -24 + armBounce);
    ctx.stroke();
    // Hand
    ctx.fillStyle = pal.skin;
    ctx.beginPath();
    ctx.arc(30 + lean, -24 + armBounce, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Neck & Head
    ctx.fillStyle = pal.skin;
    ctx.fillRect(-3 + lean * 0.6, -59, 6, 8);
    ctx.beginPath();
    ctx.arc(2 + lean * 0.8, -69, 10.5, 0, Math.PI * 2);
    ctx.fill();
    // Hair cap
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.arc(0.5 + lean * 0.8, -71, 10.8, Math.PI * 0.85, Math.PI * 2.08);
    ctx.fill();
    ctx.fillRect(-10 + lean * 0.8, -74, 8, 12);
  } else {
    // Standing / Walking architectural figure (feet at y = 0)
    const swing = isWalking ? Math.sin(opts.time * 9) * 11 : 0;

    // Back leg
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(-swing * 0.8, -4);
    ctx.stroke();

    // Front leg
    ctx.strokeStyle = pal.pants;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(swing * 0.8, -4);
    ctx.stroke();

    // Torso / tailored jacket
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.roundRect(-10, -96, 20, 50, 7);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(3, -94, 5, 12);

    // Arm (carrying folder on handoff, swinging when walking)
    ctx.strokeStyle = pal.shirtShade;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    if (opts.status === 'handoff') {
      ctx.lineTo(14, -68);
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.5;
      ctx.fillRect(12, -76, 14, 18);
      ctx.strokeRect(12, -76, 14, 18);
    } else {
      ctx.lineTo(-swing * 0.65, -56);
      ctx.stroke();
    }

    // Neck & Head
    ctx.fillStyle = pal.skin;
    ctx.fillRect(-3, -104, 6, 9);
    ctx.beginPath();
    ctx.arc(1, -114, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.arc(-0.5, -116, 10.8, Math.PI * 0.85, Math.PI * 2.08);
    ctx.fill();
    ctx.fillRect(-10.5, -119, 8, 12);
  }

  ctx.restore();

  const headTopY = opts.seated ? cy - 82 : cy - 128;
  const tagY = opts.seated ? cy + 44 : cy + 8;
  drawNameplate(ctx, cx, tagY, opts.name, opts.selected, opts.hovered, false);
  drawStatusTag(ctx, cx, headTopY, opts.status, opts.time);
}
