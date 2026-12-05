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
import {
  ISO_SCENE_DESKS,
  drawIsoSwivelChair,
  drawIsoWorkstationDesk,
  getDeskAnchors,
  isoToScreen,
  renderIsoBackdrop,
  renderTowerMezzanineSlab,
  type IsoDeskSpec,
  type LiveDeskState,
} from '@/lib/canvas/iso-diorama';
import { AVATAR_IDS } from '@/lib/templates';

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

const WALK_SPEED_NORM_PER_SEC = 0.13;

export class MultiSceneOfficeEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private standSprites = new Map<AvatarId, HTMLImageElement>();
  private seatedSprites = new Map<AvatarId, HTMLImageElement>();
  private sceneId: SceneId = 'tower';
  private missionTitle = 'PIXELOPS SPRINT';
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

  setMissionTitle(title: string): void {
    this.missionTitle = title.trim() || 'PIXELOPS SPRINT';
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
        const home = def.loungeSpots[(idx - 1 + def.loungeSpots.length) % def.loungeSpots.length];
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
          nextIdleMoveAt: this.elapsed + 8 + idx * 5,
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
        this.missionTitle = event.prompt.trim() || this.missionTitle;
        for (const actor of this.actors.values()) {
          actor.status = 'idle';
          actor.completedFlashUntil = 0;
          actor.nextIdleMoveAt = this.elapsed + 15 + actor.phaseOffset;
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
          actor.path = buildScenePath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: lounge.pos, floor: lounge.floor }
          );
          actor.nextIdleMoveAt = this.elapsed + 10 + idx * 4;
          idx++;
        }
        break;
      }
      case 'agent_chunk':
        break;
    }
  }

  private preloadAssets(): void {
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
        const speed =
          actor.status === 'idle' ? WALK_SPEED_NORM_PER_SEC * 0.65 : WALK_SPEED_NORM_PER_SEC;
        const step = speed * dt;

        if (Math.abs(dx) > 0.001) {
          actor.facing = dx > 0 ? 'right' : 'left';
        }

        if (dist <= step) {
          actor.x = next.x;
          actor.y = next.y;
          actor.path.shift();
          if (actor.path.length === 0) {
            actor.floor = actor.targetFloor;
            const seat = def.seats[actor.config.deskSlot];
            if (actor.status === 'working' || actor.status === 'walking_to_desk') {
              actor.facing = seat?.facing ?? 'right';
            } else if (actor.status === 'handoff') {
              actor.status = 'idle';
              actor.nextIdleMoveAt = this.elapsed + 9 + actor.phaseOffset;
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      } else if (
        actor.status === 'idle' &&
        !this.isSeatedAtDesk(actor) &&
        this.elapsed >= actor.nextIdleMoveAt
      ) {
        const freeSpots = def.loungeSpots.filter((spot) => {
          if (Math.hypot(spot.pos.x - actor.x, spot.pos.y - actor.y) < 0.06) return false;
          for (const other of this.actors.values()) {
            if (other.config.id === actor.config.id) continue;
            if (Math.hypot(spot.pos.x - other.x, spot.pos.y - other.y) < 0.06) return false;
          }
          return true;
        });

        if (freeSpots.length > 0) {
          const pick =
            freeSpots[Math.floor((this.elapsed * 11 + actor.phaseOffset) % freeSpots.length)];
          actor.targetFloor = pick.floor;
          actor.path = buildScenePath(
            this.sceneId,
            { pos: { x: actor.x, y: actor.y }, floor: actor.floor },
            { pos: pick.pos, floor: pick.floor }
          );
        }
        actor.nextIdleMoveAt = this.elapsed + 12 + ((actor.phaseOffset * 2.5) % 8);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const def = SCENE_DEFINITIONS[this.sceneId];

    // Transparent canvas so diorama floats seamlessly on Dark & Light app cards!
    ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    const occupiedBySlot = new Map<DeskSlot, SceneActor>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);
    }

    const deskStates = new Map<DeskSlot, LiveDeskState>();
    const isoDesks = ISO_SCENE_DESKS[this.sceneId];
    for (const d of isoDesks) {
      const occ = occupiedBySlot.get(d.slot);
      const hovered =
        this.hoveredTarget?.type === 'empty_desk' && this.hoveredTarget.deskSlot === d.slot;
      deskStates.set(d.slot, {
        occupied: Boolean(occ),
        status: occ ? occ.status : 'idle',
        hovered,
      });
    }

    const boardAgents = Array.from(this.actors.values())
      .sort((a, b) => a.config.order - b.config.order)
      .map((a) => ({
        name: a.config.name,
        role: a.config.role,
        status: a.status,
      }));

    // 1. Isometric Architectural Backdrop (Walls, Windows, Conference Room, Live Whiteboard, Clock, Stairs)
    renderIsoBackdrop(ctx, {
      sceneId: this.sceneId,
      elapsed: this.elapsed,
      missionTitle: this.missionTitle,
      agents: boardAgents,
      desks: deskStates,
    });

    // 2. Render Ground Floor (floor === 0) depth-sorted workstations & agents
    this.renderFloorLayer(ctx, 0, isoDesks, deskStates, occupiedBySlot, def);

    // 3. In Torre, draw Mezzanine slab & railing OVER ground floor, then render Mezzanine (floor === 1)
    if (this.sceneId === 'tower') {
      renderTowerMezzanineSlab(ctx);
      this.renderFloorLayer(ctx, 1, isoDesks, deskStates, occupiedBySlot, def);
    } else if (this.sceneId === 'loft') {
      // Loft balcony agents (floor === 1)
      this.renderFloorLayer(ctx, 1, isoDesks, deskStates, occupiedBySlot, def);
    }

    // 4. Handoff & completion ripples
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

    // 5. Crisp floating nameplates on top so labels are never occluded by furniture or walls
    const sortedForLabels = Array.from(this.actors.values()).sort((a, b) => a.y - b.y);
    for (const actor of sortedForLabels) {
      const seated = this.isSeatedAtDesk(actor);
      const isMoving = actor.path.length > 0;
      const px = actor.x * SCENE_WIDTH;
      const py = actor.y * SCENE_HEIGHT;
      const isSelected = actor.config.id === this.selectedAgentId;
      const isHovered =
        this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;
      const targetH = seated ? def.seatedHeightPx : def.standHeightPx;
      const walkBob = isMoving ? Math.abs(Math.sin(this.elapsed * 8.5 + actor.phaseOffset)) * -5 : 0;
      const celebrateBob =
        actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 9)) * -6 : 0;

      drawMockupNameplate(
        ctx,
        px,
        Math.round(py - targetH - 22 + walkBob + celebrateBob),
        actor.config.name,
        actor.status,
        isSelected,
        isHovered,
        this.elapsed
      );
    }
  }

  private renderFloorLayer(
    ctx: CanvasRenderingContext2D,
    floor: number,
    isoDesks: IsoDeskSpec[],
    deskStates: Map<DeskSlot, LiveDeskState>,
    occupiedBySlot: Map<DeskSlot, SceneActor>,
    def: (typeof SCENE_DEFINITIONS)[SceneId]
  ): void {
    type DrawItem = { depth: number; draw: () => void };
    const items: DrawItem[] = [];

    for (const desk of isoDesks) {
      if (desk.floor !== floor) continue;
      const state = deskStates.get(desk.slot) ?? {
        occupied: false,
        status: 'idle' as AgentStatus,
        hovered: false,
      };
      const anchors = getDeskAnchors(desk);
      const deskScreen = isoToScreen(desk.gx, desk.gy, desk.gz);
      const seatScreen = isoToScreen(anchors.seat.gx, anchors.seat.gy, anchors.seat.gz);
      const occupant = occupiedBySlot.get(desk.slot);

      // Desk item (monitor + oak table)
      items.push({
        depth: deskScreen.y,
        draw: () => {
          drawIsoWorkstationDesk(ctx, desk, state, this.elapsed);

          // Ambient monitor glow + rising work motes when working
          if (occupant && occupant.status === 'working' && this.isSeatedAtDesk(occupant)) {
            const mon = isoToScreen(anchors.monitor.gx, anchors.monitor.gy, anchors.monitor.gz);
            const pulse = 0.68 + 0.32 * Math.sin(this.elapsed * 4.5);
            const grad = ctx.createRadialGradient(mon.x, mon.y, 4, mon.x, mon.y, 48);
            grad.addColorStop(0, def.monitorGlowColor);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(mon.x, mon.y, 48, 0, Math.PI * 2);
            ctx.fill();

            for (let i = 0; i < 3; i++) {
              const cycle = (this.elapsed * 0.75 + i * 0.33) % 1;
              const mx = mon.x + Math.sin(cycle * Math.PI * 2 + i * 2) * 10;
              const my = mon.y - 8 - cycle * 22;
              ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.9;
              ctx.fillStyle = '#7DD3FC';
              ctx.beginPath();
              ctx.arc(mx, my, 2.1, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      });

      // Swivel chair + empty-seat interactive `+` pin
      items.push({
        depth: seatScreen.y - 2,
        draw: () => {
          drawIsoSwivelChair(ctx, desk);
          if (!occupant) {
            drawEmptySeatPin(ctx, seatScreen.x, seatScreen.y - 18, state.hovered, this.elapsed);
          }
        },
      });
    }

    // Actors currently on this floor
    for (const actor of this.actors.values()) {
      const effectiveFloor = actor.path.length > 0 ? Math.max(actor.floor, actor.targetFloor) : actor.floor;
      if (effectiveFloor !== floor) continue;
      const py = actor.y * SCENE_HEIGHT;
      items.push({
        depth: py + 1,
        draw: () => this.drawActorSprite(ctx, actor, def),
      });
    }

    items.sort((a, b) => a.depth - b.depth);
    for (const item of items) item.draw();
  }

  private drawActorSprite(
    ctx: CanvasRenderingContext2D,
    actor: SceneActor,
    def: (typeof SCENE_DEFINITIONS)[SceneId]
  ): void {
    const seated = this.isSeatedAtDesk(actor);
    const isMoving = actor.path.length > 0;
    const px = actor.x * SCENE_WIDTH;
    const py = actor.y * SCENE_HEIGHT;
    const isSelected = actor.config.id === this.selectedAgentId;
    const isHovered =
      this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id;

    const sprite = seated
      ? this.seatedSprites.get(actor.config.avatarId)
      : this.standSprites.get(actor.config.avatarId);

    const targetH = seated ? def.seatedHeightPx : def.standHeightPx;
    const walkT = this.elapsed * 8.5 + actor.phaseOffset;
    const walkBob = isMoving ? Math.abs(Math.sin(walkT)) * -5 : 0;
    const walkTilt = isMoving ? Math.sin(walkT) * 0.04 : 0;
    const breatheScaleY = !isMoving ? 1 + Math.sin(this.elapsed * 2.2 + actor.phaseOffset) * 0.013 : 1;
    const typingJitterY =
      actor.status === 'working' && seated ? Math.sin(this.elapsed * 16 + actor.phaseOffset) * 1.0 : 0;
    const celebrateBob =
      actor.status === 'completed' ? Math.abs(Math.sin(this.elapsed * 9)) * -6 : 0;

    ctx.save();
    // Ground shadow
    if (!seated) {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.34)';
      ctx.beginPath();
      ctx.ellipse(px, py + 1, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle Apple blue selection ring
    if (isSelected || isHovered) {
      ctx.strokeStyle = isSelected ? '#0A84FF' : 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + 2, 22, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const drawH = targetH;
      const drawW = drawH * aspect;
      const flipX = actor.facing === 'left' ? -1 : 1;
      const seatOffsetY = seated ? -5 : 0;

      ctx.translate(px, py + seatOffsetY + walkBob + typingJitterY + celebrateBob);
      ctx.rotate(walkTilt);
      ctx.scale(flipX, breatheScaleY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);

      if (actor.status === 'handoff') {
        ctx.scale(flipX, 1);
        ctx.fillStyle = '#FEF3C7';
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(drawW * 0.25, -drawH * 0.62, 15, 12, 3);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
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

  // Dark translucent glass pill matching media_1796448418136_9c6facaa.jpg (`Sofía ✓` / `Mateo` / `Valen`)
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
