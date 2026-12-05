import type { DeskSlot, SceneId } from '@/lib/types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type CameraPresetId = 'overview' | 'engineering' | 'executive' | 'lounge';

export interface CameraPreset {
  id: CameraPresetId;
  position: Vec3;
  target: Vec3;
}

export interface Desk3DSpec {
  slot: DeskSlot;
  /** Center of desk in world coords */
  deskPos: Vec3;
  /** Exact seated hip/chair position */
  seatPos: Vec3;
  /** Approach point in open aisle next to chair */
  approachNode: string;
  /** Yaw rotation (radians) the seated character faces toward the monitor */
  facingYaw: number;
  /** Department label key */
  zone: 'engineering' | 'executive';
}

export interface LoungeSpot3D {
  id: string;
  pos: Vec3;
  approachNode: string;
  facingYaw: number;
  activity: 'coffee' | 'board' | 'sofa' | 'relax';
  seated?: boolean;
}

export interface NavNode3D {
  id: string;
  x: number;
  z: number;
}

export interface DepartmentLabel3D {
  id: CameraPresetId;
  pos: Vec3;
  labelEs: string;
  labelEn: string;
  accent: string;
}

/**
 * Shared 22m x 16m architectural 3D floor plan (`x: -11..+11`, `z: -8..+8`)
 * carefully zoned so all 3 distinct 3D themes (Penthouse, Estudio, Maqueta)
 * share verified obstacle-free corridors, 6 interactive workstations,
 * executive hub, lounge, coffee bar, and neon floor data-flow conduits.
 */
export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: 'overview',
    position: { x: 14.5, y: 14.2, z: 16.5 },
    target: { x: 0.2, y: 0.8, z: 0.4 },
  },
  engineering: {
    id: 'engineering',
    position: { x: 9.2, y: 7.4, z: 8.6 },
    target: { x: 2.8, y: 1.0, z: -1.4 },
  },
  executive: {
    id: 'executive',
    position: { x: -1.2, y: 6.8, z: 4.5 },
    target: { x: -6.2, y: 1.1, z: -3.6 },
  },
  lounge: {
    id: 'lounge',
    position: { x: 2.2, y: 6.2, z: 12.6 },
    target: { x: -3.8, y: 0.9, z: 4.5 },
  },
};

export const DEPARTMENT_LABELS: DepartmentLabel3D[] = [
  {
    id: 'executive',
    pos: { x: -6.2, y: 0.08, z: -0.6 },
    labelEs: 'DIRECCIÓN',
    labelEn: 'EXECUTIVE',
    accent: '#f59e0b',
  },
  {
    id: 'engineering',
    pos: { x: 3.0, y: 0.08, z: 2.2 },
    labelEs: 'INGENIERÍA',
    labelEn: 'ENGINEERING',
    accent: '#0a84ff',
  },
  {
    id: 'lounge',
    pos: { x: -3.8, y: 0.08, z: 6.9 },
    labelEs: 'LOUNGE & CAFÉ',
    labelEn: 'LOUNGE & CAFE',
    accent: '#30d158',
  },
];

/** Central holographic command hub where data pulses branch out to every desk */
export const COMMAND_HUB_POS: Vec3 = { x: -1.6, y: 0.06, z: 0.0 };

export const DESKS_3D: Desk3DSpec[] = [
  // Row A (Back engineering pod, z = -4.0, facing -Z toward back monitors)
  {
    slot: 0,
    deskPos: { x: 0.2, y: 0, z: -4.2 },
    seatPos: { x: 0.2, y: 0, z: -3.1 },
    approachNode: 'aisle_a0',
    facingYaw: Math.PI, // looking toward -Z
    zone: 'engineering',
  },
  {
    slot: 1,
    deskPos: { x: 3.4, y: 0, z: -4.2 },
    seatPos: { x: 3.4, y: 0, z: -3.1 },
    approachNode: 'aisle_a1',
    facingYaw: Math.PI,
    zone: 'engineering',
  },
  {
    slot: 2,
    deskPos: { x: 6.6, y: 0, z: -4.2 },
    seatPos: { x: 6.6, y: 0, z: -3.1 },
    approachNode: 'aisle_a2',
    facingYaw: Math.PI,
    zone: 'engineering',
  },
  // Row B (Front engineering pod, z = 0.2, facing -Z toward monitors)
  {
    slot: 3,
    deskPos: { x: 0.2, y: 0, z: 0.0 },
    seatPos: { x: 0.2, y: 0, z: 1.1 },
    approachNode: 'aisle_b0',
    facingYaw: Math.PI,
    zone: 'engineering',
  },
  {
    slot: 4,
    deskPos: { x: 3.4, y: 0, z: 0.0 },
    seatPos: { x: 3.4, y: 0, z: 1.1 },
    approachNode: 'aisle_b1',
    facingYaw: Math.PI,
    zone: 'engineering',
  },
  {
    slot: 5,
    deskPos: { x: 6.6, y: 0, z: 0.0 },
    seatPos: { x: 6.6, y: 0, z: 1.1 },
    approachNode: 'aisle_b2',
    facingYaw: Math.PI,
    zone: 'engineering',
  },
];

export const LOUNGE_SPOTS_3D: LoungeSpot3D[] = [
  {
    id: 'lounge_hub',
    pos: { x: -1.8, y: 0, z: 1.4 },
    approachNode: 'hub_south',
    facingYaw: 0.35,
    activity: 'relax',
  },
  {
    id: 'lounge_coffee',
    pos: { x: -7.5, y: 0, z: 3.4 },
    approachNode: 'lounge_west',
    facingYaw: -Math.PI / 2,
    activity: 'coffee',
  },
  {
    id: 'lounge_sofa_1',
    pos: { x: -4.4, y: 0, z: 5.55 },
    approachNode: 'lounge_mid',
    facingYaw: Math.PI,
    activity: 'sofa',
    seated: true,
  },
  {
    id: 'lounge_board',
    pos: { x: 6.8, y: 0, z: 4.4 },
    approachNode: 'east_lounge',
    facingYaw: Math.PI / 2,
    activity: 'board',
  },
  {
    id: 'lounge_exec',
    pos: { x: -4.8, y: 0, z: -2.2 },
    approachNode: 'exec_door',
    facingYaw: -Math.PI * 0.75,
    activity: 'board',
  },
  {
    id: 'lounge_sofa_2',
    pos: { x: -2.9, y: 0, z: 5.55 },
    approachNode: 'lounge_mid',
    facingYaw: Math.PI,
    activity: 'sofa',
    seated: true,
  },
];

const NAV_NODES: Record<string, NavNode3D> = {
  // Central Spine (x = -1.6)
  hub_north: { id: 'hub_north', x: -1.6, z: -2.2 },
  hub_south: { id: 'hub_south', x: -1.6, z: 2.2 },
  exec_door: { id: 'exec_door', x: -3.6, z: -2.2 },

  // Engineering Row A aisle (z = -2.2, cleanly behind chairs at -3.1)
  aisle_a0: { id: 'aisle_a0', x: 0.2, z: -2.2 },
  aisle_a1: { id: 'aisle_a1', x: 3.4, z: -2.2 },
  aisle_a2: { id: 'aisle_a2', x: 6.6, z: -2.2 },

  // Engineering Row B aisle (z = 2.2, cleanly behind chairs at 1.1)
  aisle_b0: { id: 'aisle_b0', x: 0.2, z: 2.2 },
  aisle_b1: { id: 'aisle_b1', x: 3.4, z: 2.2 },
  aisle_b2: { id: 'aisle_b2', x: 6.6, z: 2.2 },

  // East walkway connecting Row A, Row B, and strategy board
  east_mid: { id: 'east_mid', x: 8.6, z: -2.2 },
  east_south: { id: 'east_south', x: 8.6, z: 2.2 },
  east_lounge: { id: 'east_lounge', x: 6.6, z: 4.4 },

  // Lounge & Coffee corridor (z = 4.0)
  lounge_mid: { id: 'lounge_mid', x: -3.6, z: 4.0 },
  lounge_west: { id: 'lounge_west', x: -6.4, z: 3.6 },
};

const NAV_EDGES: Array<[string, string]> = [
  ['exec_door', 'hub_north'],
  ['hub_north', 'hub_south'],
  ['hub_north', 'aisle_a0'],
  ['aisle_a0', 'aisle_a1'],
  ['aisle_a1', 'aisle_a2'],
  ['aisle_a2', 'east_mid'],
  ['east_mid', 'east_south'],
  ['hub_south', 'aisle_b0'],
  ['aisle_b0', 'aisle_b1'],
  ['aisle_b1', 'aisle_b2'],
  ['aisle_b2', 'east_south'],
  ['aisle_b2', 'east_lounge'],
  ['hub_south', 'lounge_mid'],
  ['lounge_mid', 'lounge_west'],
  ['aisle_b0', 'lounge_mid'],
];

function nearestNavNode(x: number, z: number): NavNode3D {
  let best = NAV_NODES.hub_south;
  let bestDist = Infinity;
  for (const n of Object.values(NAV_NODES)) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

/** Obstacle-free Dijkstra path in 3D world space (XZ floor plane) */
export function findPath3D(from: Vec3, to: Vec3): Vec3[] {
  if (Math.hypot(to.x - from.x, to.z - from.z) < 0.15) return [];

  const start = nearestNavNode(from.x, from.z);
  const goal = nearestNavNode(to.x, to.z);

  const adj = new Map<string, Array<{ id: string; w: number }>>();
  for (const id of Object.keys(NAV_NODES)) adj.set(id, []);
  for (const [a, b] of NAV_EDGES) {
    const na = NAV_NODES[a];
    const nb = NAV_NODES[b];
    const w = Math.hypot(nb.x - na.x, nb.z - na.z);
    adj.get(a)?.push({ id: b, w });
    adj.get(b)?.push({ id: a, w });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(Object.keys(NAV_NODES));
  for (const id of unvisited) {
    dist.set(id, Infinity);
    prev.set(id, null);
  }
  dist.set(start.id, 0);

  while (unvisited.size > 0) {
    let cur: string | null = null;
    let minD = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < minD) {
        minD = d;
        cur = id;
      }
    }
    if (!cur || minD === Infinity) break;
    unvisited.delete(cur);
    if (cur === goal.id) break;

    for (const e of adj.get(cur) ?? []) {
      if (!unvisited.has(e.id)) continue;
      const alt = minD + e.w;
      if (alt < (dist.get(e.id) ?? Infinity)) {
        dist.set(e.id, alt);
        prev.set(e.id, cur);
      }
    }
  }

  const ids: string[] = [];
  let cursor: string | null = goal.id;
  while (cursor) {
    ids.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }

  const pts: Vec3[] = [];
  const pushDistinct = (p: Vec3) => {
    const last = pts[pts.length - 1];
    if (!last) {
      if (Math.hypot(p.x - from.x, p.z - from.z) > 0.15) pts.push(p);
      return;
    }
    if (Math.hypot(p.x - last.x, p.z - last.z) > 0.15) pts.push(p);
  };

  for (const id of ids) {
    const n = NAV_NODES[id];
    pushDistinct({ x: n.x, y: 0, z: n.z });
  }
  pushDistinct({ x: to.x, y: to.y, z: to.z });

  if (pts.length === 0) {
    pts.push({ x: to.x, y: to.y, z: to.z });
  } else {
    pts[pts.length - 1] = { x: to.x, y: to.y, z: to.z };
  }
  return pts;
}

/** Floor conduit polyline from Command Hub to a given desk (for glowing Corsenta-style data pulses!) */
export function getConduitPathForDesk(slot: DeskSlot): Vec3[] {
  const desk = DESKS_3D[slot] ?? DESKS_3D[0];
  const spineZ = slot < 3 ? -2.2 : 2.2;
  return [
    { x: COMMAND_HUB_POS.x, y: 0.035, z: COMMAND_HUB_POS.z },
    { x: COMMAND_HUB_POS.x, y: 0.035, z: spineZ },
    { x: desk.deskPos.x, y: 0.035, z: spineZ },
    { x: desk.deskPos.x, y: 0.035, z: desk.deskPos.z },
  ];
}

export const SCENE_STYLE_META: Record<
  SceneId,
  { accentHex: string; conduitColor: number; fogNear: number; fogFar: number }
> = {
  tower: {
    accentHex: '#30d158',
    conduitColor: 0x34d399,
    fogNear: 34,
    fogFar: 92,
  },
  studio: {
    accentHex: '#0a84ff',
    conduitColor: 0x38bdf8,
    fogNear: 36,
    fogFar: 88,
  },
  loft: {
    accentHex: '#f59e0b',
    conduitColor: 0xfbbf24,
    fogNear: 34,
    fogFar: 84,
  },
};
