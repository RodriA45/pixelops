import type { DeskSlot } from '@/lib/types';

export const MAP_COLS = 24;
export const MAP_ROWS = 16;
export const TILE_SIZE = 16;

export interface GridPoint {
  col: number;
  row: number;
}

export interface DeskSlotLayout {
  slot: DeskSlot;
  deskTile: GridPoint;
  deskWidth: number;
  chairTile: GridPoint;
  handoffTile: GridPoint;
}

export const DESK_SLOTS: DeskSlotLayout[] = [
  { slot: 0, deskTile: { col: 3, row: 6 }, deskWidth: 2, chairTile: { col: 3, row: 7 }, handoffTile: { col: 5, row: 7 } },
  { slot: 1, deskTile: { col: 10, row: 6 }, deskWidth: 2, chairTile: { col: 10, row: 7 }, handoffTile: { col: 12, row: 7 } },
  { slot: 2, deskTile: { col: 17, row: 6 }, deskWidth: 2, chairTile: { col: 17, row: 7 }, handoffTile: { col: 19, row: 7 } },
  { slot: 3, deskTile: { col: 3, row: 11 }, deskWidth: 2, chairTile: { col: 3, row: 12 }, handoffTile: { col: 5, row: 12 } },
  { slot: 4, deskTile: { col: 10, row: 11 }, deskWidth: 2, chairTile: { col: 10, row: 12 }, handoffTile: { col: 12, row: 12 } },
  { slot: 5, deskTile: { col: 17, row: 11 }, deskWidth: 2, chairTile: { col: 17, row: 12 }, handoffTile: { col: 19, row: 12 } },
];

export const LOUNGE_SPOTS: GridPoint[] = [
  { col: 2, row: 4 },
  { col: 4, row: 4 },
  { col: 6, row: 3 },
  { col: 8, row: 4 },
  { col: 14, row: 4 },
  { col: 21, row: 4 },
];

// Build collision matrix once (true = blocked)
const SOLID_TILES = new Set<string>();

function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

function initSolidTiles(): void {
  // Perimeter walls (top wall is rows 0 and 1, bottom wall row 15, left col 0, right col 23)
  for (let c = 0; c < MAP_COLS; c++) {
    SOLID_TILES.add(tileKey(c, 0));
    SOLID_TILES.add(tileKey(c, 1));
    SOLID_TILES.add(tileKey(c, MAP_ROWS - 1));
  }
  for (let r = 0; r < MAP_ROWS; r++) {
    SOLID_TILES.add(tileKey(0, r));
    SOLID_TILES.add(tileKey(MAP_COLS - 1, r));
  }

  // Coffee bar counter (cols 2..4, row 2)
  SOLID_TILES.add(tileKey(2, 2));
  SOLID_TILES.add(tileKey(3, 2));
  SOLID_TILES.add(tileKey(4, 2));

  // Corner decorative plants
  SOLID_TILES.add(tileKey(1, 2));
  SOLID_TILES.add(tileKey(22, 2));
  SOLID_TILES.add(tileKey(1, 14));
  SOLID_TILES.add(tileKey(22, 14));

  // Bookshelf along top-right wall (row 2, cols 18..20)
  SOLID_TILES.add(tileKey(18, 2));
  SOLID_TILES.add(tileKey(19, 2));
  SOLID_TILES.add(tileKey(20, 2));

  // Printer cabinet (cols 13..14) and water cooler (col 16) against the back wall
  SOLID_TILES.add(tileKey(13, 2));
  SOLID_TILES.add(tileKey(14, 2));
  SOLID_TILES.add(tileKey(16, 2));

  // 6 Desks (each 2 tiles wide)
  for (const desk of DESK_SLOTS) {
    for (let dx = 0; dx < desk.deskWidth; dx++) {
      SOLID_TILES.add(tileKey(desk.deskTile.col + dx, desk.deskTile.row));
    }
  }
}

initSolidTiles();

export function isWalkable(col: number, row: number): boolean {
  if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) {
    return false;
  }
  return !SOLID_TILES.has(tileKey(col, row));
}

const DIRS: GridPoint[] = [
  { col: 0, row: -1 },
  { col: 1, row: 0 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
];

function findNearestWalkable(target: GridPoint): GridPoint | null {
  if (isWalkable(target.col, target.row)) return target;
  const visited = new Set<string>([tileKey(target.col, target.row)]);
  const queue: GridPoint[] = [target];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const d of DIRS) {
      const nc = curr.col + d.col;
      const nr = curr.row + d.row;
      if (nc < 0 || nc >= MAP_COLS || nr < 0 || nr >= MAP_ROWS) continue;
      const k = tileKey(nc, nr);
      if (visited.has(k)) continue;
      visited.add(k);
      if (isWalkable(nc, nr)) return { col: nc, row: nr };
      queue.push({ col: nc, row: nr });
    }
  }
  return null;
}

export function findPathBFS(start: GridPoint, goal: GridPoint): GridPoint[] {
  const safeStart = findNearestWalkable(start);
  const safeGoal = findNearestWalkable(goal);
  if (!safeStart || !safeGoal) return [];
  if (safeStart.col === safeGoal.col && safeStart.row === safeGoal.row) return [];

  const startKey = tileKey(safeStart.col, safeStart.row);
  const goalKey = tileKey(safeGoal.col, safeGoal.row);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridPoint>();
  const queue: GridPoint[] = [safeStart];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currKey = tileKey(curr.col, curr.row);
    if (currKey === goalKey) {
      const path: GridPoint[] = [];
      let trace: GridPoint | undefined = curr;
      while (trace && tileKey(trace.col, trace.row) !== startKey) {
        path.push(trace);
        trace = parent.get(tileKey(trace.col, trace.row));
      }
      path.reverse();
      return path;
    }

    for (const d of DIRS) {
      const nc = curr.col + d.col;
      const nr = curr.row + d.row;
      if (!isWalkable(nc, nr)) continue;
      const nk = tileKey(nc, nr);
      if (visited.has(nk)) continue;
      visited.add(nk);
      parent.set(nk, curr);
      queue.push({ col: nc, row: nr });
    }
  }

  return [];
}

export interface AgentHitBox {
  agentId: string;
  deskSlot: DeskSlot;
  col: number;
  row: number;
}

export type CanvasHitTarget =
  | { type: 'agent'; agentId: string }
  | { type: 'empty_desk'; deskSlot: DeskSlot }
  | null;

export function hitTestGrid(
  col: number,
  row: number,
  agents: AgentHitBox[]
): CanvasHitTarget {
  // 1. Direct click on or right above an agent sprite
  for (const agent of agents) {
    const distCol = Math.abs(col - agent.col);
    const distRow = Math.abs(row - agent.row);
    if (distCol <= 0.85 && distRow <= 1.05) {
      return { type: 'agent', agentId: agent.agentId };
    }
  }

  // 2. Click on a desk (either occupied agent's desk or open desk)
  const occupiedSlots = new Map<DeskSlot, string>();
  for (const a of agents) {
    occupiedSlots.set(a.deskSlot, a.agentId);
  }

  for (const desk of DESK_SLOTS) {
    const inDeskX = col >= desk.deskTile.col - 0.2 && col <= desk.deskTile.col + desk.deskWidth - 0.2;
    const inDeskY = row >= desk.deskTile.row - 0.3 && row <= desk.chairTile.row + 0.5;
    if (inDeskX && inDeskY) {
      const occupantId = occupiedSlots.get(desk.slot);
      if (occupantId) {
        return { type: 'agent', agentId: occupantId };
      }
      return { type: 'empty_desk', deskSlot: desk.slot };
    }
  }

  return null;
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Maps client pointer coordinates to 24x16 grid coordinates, accounting for
 * CSS `object-contain` horizontal or vertical letterboxing. Returns null
 * when the pointer lies inside the letterbox margin.
 */
export function mapClientPointToGrid(
  clientX: number,
  clientY: number,
  rect: RectLike
): { col: number; row: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;

  const targetAspect = MAP_COLS / MAP_ROWS;
  const boxAspect = rect.width / rect.height;

  let contentWidth = rect.width;
  let contentHeight = rect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (boxAspect > targetAspect) {
    contentWidth = rect.height * targetAspect;
    offsetX = (rect.width - contentWidth) / 2;
  } else if (boxAspect < targetAspect) {
    contentHeight = rect.width / targetAspect;
    offsetY = (rect.height - contentHeight) / 2;
  }

  const relX = clientX - rect.left - offsetX;
  const relY = clientY - rect.top - offsetY;
  if (relX < 0 || relX > contentWidth || relY < 0 || relY > contentHeight) {
    return null;
  }

  return {
    col: (relX / contentWidth) * MAP_COLS,
    row: (relY / contentHeight) * MAP_ROWS,
  };
}
