import type { AgentConfig, AgentStatus, DeskSlot, OfficeEvent } from '@/lib/types';
import {
  DESK_SLOTS,
  LOUNGE_SPOTS,
  MAP_COLS,
  MAP_ROWS,
  TILE_SIZE,
  findPathBFS,
  hitTestGrid,
  type CanvasHitTarget,
  type GridPoint,
} from '@/lib/canvas/office-map';
import {
  drawAgentSprite,
  drawDesk,
  drawOfficeBackground,
  type Facing,
} from '@/lib/canvas/sprites';

interface AgentActor {
  config: AgentConfig;
  status: AgentStatus;
  col: number;
  row: number;
  path: GridPoint[];
  facing: Facing;
  completedFlashUntil: number;
}

export interface EngineCallbacks {
  onHoverChange?: (target: CanvasHitTarget, clientX: number, clientY: number) => void;
  onSelectAgent?: (agentId: string) => void;
  onSelectEmptyDesk?: (deskSlot: DeskSlot) => void;
}

const WALK_SPEED_TILES_PER_SEC = 5.4;

export class OfficeCanvasEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private actors = new Map<string, AgentActor>();
  private selectedAgentId: string | null = null;
  private hoveredTarget: CanvasHitTarget = null;
  private missionTitle = 'NO ACTIVE MISSION';
  private coffeeLabel = 'COFFEE';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;
  private callbacks: EngineCallbacks;

  private readonly boundVisibilityChange = () => this.onVisibilityChange();
  private readonly boundPointerMove = (e: PointerEvent) => this.onPointerMove(e);
  private readonly boundPointerLeave = () => this.onPointerLeave();
  private readonly boundClick = (e: MouseEvent) => this.onClick(e);

  constructor(callbacks: EngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  attach(canvas: HTMLCanvasElement): void {
    this.detach();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = MAP_COLS * TILE_SIZE;
    canvas.height = MAP_ROWS * TILE_SIZE;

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

  setLabels(missionTitle: string, coffeeLabel: string): void {
    this.missionTitle = missionTitle;
    this.coffeeLabel = coffeeLabel;
  }

  setSelectedAgent(agentId: string | null): void {
    this.selectedAgentId = agentId;
  }

  setAgents(agents: AgentConfig[]): void {
    const nextMap = new Map<string, AgentActor>();
    agents.forEach((agent, idx) => {
      const existing = this.actors.get(agent.id);
      if (existing) {
        existing.config = agent;
        nextMap.set(agent.id, existing);
      } else {
        const home = LOUNGE_SPOTS[idx % LOUNGE_SPOTS.length];
        nextMap.set(agent.id, {
          config: agent,
          status: 'idle',
          col: home.col,
          row: home.row,
          path: [],
          facing: 'down',
          completedFlashUntil: 0,
        });
      }
    });
    this.actors = nextMap;
  }

  handleEvent(event: OfficeEvent): void {
    switch (event.type) {
      case 'run_started': {
        this.missionTitle = event.prompt;
        for (const actor of this.actors.values()) {
          actor.status = 'idle';
          actor.completedFlashUntil = 0;
        }
        break;
      }
      case 'agent_walking': {
        const actor = this.actors.get(event.agentId);
        const desk = DESK_SLOTS[event.deskSlot];
        if (actor && desk) {
          actor.status = 'walking_to_desk';
          actor.path = findPathBFS(
            { col: Math.round(actor.col), row: Math.round(actor.row) },
            desk.chairTile
          );
        }
        break;
      }
      case 'agent_working': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          const desk = DESK_SLOTS[actor.config.deskSlot];
          actor.status = 'working';
          if (desk) {
            const dist = Math.hypot(actor.col - desk.chairTile.col, actor.row - desk.chairTile.row);
            if (dist > 0.2) {
              actor.path = findPathBFS(
                { col: Math.round(actor.col), row: Math.round(actor.row) },
                desk.chairTile
              );
            } else {
              actor.col = desk.chairTile.col;
              actor.row = desk.chairTile.row;
              actor.path = [];
              actor.facing = 'up';
            }
          }
        }
        break;
      }
      case 'agent_waiting_approval': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'waiting_approval';
          actor.facing = 'down';
        }
        break;
      }
      case 'agent_completed': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'completed';
          actor.completedFlashUntil = this.elapsed + 2.2;
          actor.facing = 'down';
        }
        break;
      }
      case 'agent_handoff': {
        const fromActor = this.actors.get(event.fromAgentId);
        const targetDesk = DESK_SLOTS[event.toDeskSlot];
        if (fromActor && targetDesk) {
          fromActor.status = 'handoff';
          const lounge = LOUNGE_SPOTS[fromActor.config.deskSlot % LOUNGE_SPOTS.length];
          const toTarget = findPathBFS(
            { col: Math.round(fromActor.col), row: Math.round(fromActor.row) },
            targetDesk.handoffTile
          );
          const backToLounge = findPathBFS(targetDesk.handoffTile, lounge);
          fromActor.path = [...toTarget, ...backToLounge];
        }
        break;
      }
      case 'agent_error': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'error';
          actor.facing = 'down';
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
          const lounge = LOUNGE_SPOTS[idx % LOUNGE_SPOTS.length];
          actor.path = findPathBFS(
            { col: Math.round(actor.col), row: Math.round(actor.row) },
            lounge
          );
          idx++;
        }
        break;
      }
      case 'agent_chunk':
        break;
    }
  }

  getAgentStatus(agentId: string): AgentStatus {
    return this.actors.get(agentId)?.status ?? 'idle';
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
    for (const actor of this.actors.values()) {
      if (actor.status === 'completed' && actor.completedFlashUntil > 0 && this.elapsed >= actor.completedFlashUntil) {
        actor.status = 'idle';
        actor.completedFlashUntil = 0;
      }

      if (actor.path.length > 0) {
        const next = actor.path[0];
        const dx = next.col - actor.col;
        const dy = next.row - actor.row;
        const dist = Math.hypot(dx, dy);
        const stepDist = WALK_SPEED_TILES_PER_SEC * dt;

        if (Math.abs(dx) > Math.abs(dy)) {
          actor.facing = dx > 0 ? 'right' : 'left';
        } else if (Math.abs(dy) > 0.01) {
          actor.facing = dy > 0 ? 'down' : 'up';
        }

        if (dist <= stepDist) {
          actor.col = next.col;
          actor.row = next.row;
          actor.path.shift();
          if (actor.path.length === 0) {
            if (actor.status === 'working' || actor.status === 'walking_to_desk') {
              actor.facing = 'up';
            } else if (actor.status === 'handoff') {
              actor.status = 'idle';
              actor.facing = 'down';
            } else {
              actor.facing = 'down';
            }
          }
        } else {
          actor.col += (dx / dist) * stepDist;
          actor.row += (dy / dist) * stepDist;
        }
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    drawOfficeBackground(ctx, this.missionTitle, this.coffeeLabel, this.elapsed);

    const occupiedBySlot = new Map<DeskSlot, AgentActor>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);
    }

    // Draw all 6 desks
    for (const desk of DESK_SLOTS) {
      const occupant = occupiedBySlot.get(desk.slot);
      const isHovered =
        (this.hoveredTarget?.type === 'empty_desk' && this.hoveredTarget.deskSlot === desk.slot) ||
        (this.hoveredTarget?.type === 'agent' && occupant?.config.id === this.hoveredTarget.agentId);

      drawDesk(ctx, desk, {
        occupied: Boolean(occupant),
        monitorActive: occupant?.status === 'working',
        hovered: isHovered,
        roleLabel: occupant?.config.role,
        time: this.elapsed,
      });
    }

    // Depth-sort actors by Y row so front characters cleanly overlap back characters
    const sortedActors = Array.from(this.actors.values()).sort((a, b) => a.row - b.row);
    for (const actor of sortedActors) {
      const cx = (actor.col + 0.5) * TILE_SIZE;
      const cy = (actor.row + 0.5) * TILE_SIZE;
      drawAgentSprite(ctx, cx, cy, {
        avatarId: actor.config.avatarId,
        name: actor.config.name,
        status: actor.status,
        facing: actor.facing,
        selected: actor.config.id === this.selectedAgentId,
        hovered:
          this.hoveredTarget?.type === 'agent' && this.hoveredTarget.agentId === actor.config.id,
        time: this.elapsed,
      });
    }
  }

  private clientToGrid(clientX: number, clientY: number): { col: number; row: number } | null {
    if (!this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    return {
      col: normX * MAP_COLS,
      row: normY * MAP_ROWS,
    };
  }

  private computeHit(clientX: number, clientY: number): CanvasHitTarget {
    const grid = this.clientToGrid(clientX, clientY);
    if (!grid) return null;
    const boxes = Array.from(this.actors.values()).map((a) => ({
      agentId: a.config.id,
      deskSlot: a.config.deskSlot,
      col: a.col + 0.5,
      row: a.row + 0.5,
    }));
    return hitTestGrid(grid.col, grid.row, boxes);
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
