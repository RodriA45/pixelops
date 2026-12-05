import type { DeskSlot, SceneId } from '@/lib/types';
import type { CanvasHitTarget, RectLike } from '@/lib/canvas/office-map';

export const SCENE_WIDTH = 1264;
export const SCENE_HEIGHT = 848;

export interface NormPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface NavWaypoint extends NormPoint {
  floor: number;
  isStair?: boolean;
}

export type SceneFacing = 'left' | 'right' | 'up' | 'down';

export interface SceneSeat {
  slot: DeskSlot;
  seatPos: NormPoint;
  /** Open floor spot right beside the chair to stand up/sit down cleanly */
  approachNode: string;
  handoffPos: NormPoint;
  monitorPos: NormPoint;
  facing: SceneFacing;
  floor: number;
}

export interface SceneLoungeSpot {
  pos: NormPoint;
  approachNode: string;
  facing: SceneFacing;
  floor: number;
  activity?: 'coffee' | 'board' | 'relax';
}

interface NavNode {
  id: string;
  x: number;
  y: number;
  floor: number;
  isStair?: boolean;
}

interface NavGraph {
  nodes: Record<string, NavNode>;
  edges: Array<[string, string]>;
}

export interface SceneDefinition {
  id: SceneId;
  imageUrl: string;
  standHeightPx: number;
  seatedHeightPx: number;
  /** Subtle vertical pixel nudge so seated sprites plant squarely on chair cushions */
  seatOffsetY: number;
  monitorGlowColor: string;
  seats: SceneSeat[];
  loungeSpots: SceneLoungeSpot[];
  navGraph: NavGraph;
}

function makeNodes(list: NavNode[]): Record<string, NavNode> {
  const rec: Record<string, NavNode> = {};
  for (const n of list) rec[n.id] = n;
  return rec;
}

export const SCENE_DEFINITIONS: Record<SceneId, SceneDefinition> = {
  // TORRE: 3-story isometric cutaway tech HQ (public/scenes/tower.png)
  tower: {
    id: 'tower',
    imageUrl: '/scenes/tower.png',
    standHeightPx: 72,
    seatedHeightPx: 60,
    seatOffsetY: 4,
    monitorGlowColor: 'rgba(56, 189, 248, 0.50)',
    navGraph: {
      nodes: makeNodes([
        // Floor 2 open corridor along railing
        { id: 'f2_left', x: 0.408, y: 0.378, floor: 2 },
        { id: 'f2_mid', x: 0.468, y: 0.338, floor: 2 },
        { id: 'f2_right', x: 0.556, y: 0.284, floor: 2 },
        { id: 'f2_stair_top', x: 0.606, y: 0.258, floor: 2, isStair: true },
        // Right open staircase (Floor 2 <-> Floor 1)
        { id: 'f1_stair_mid', x: 0.633, y: 0.312, floor: 1, isStair: true },
        { id: 'f1_stair_bot', x: 0.658, y: 0.365, floor: 1, isStair: true },
        // Floor 1 open walkways
        { id: 'f1_wb', x: 0.654, y: 0.388, floor: 1 },
        { id: 'f1_door', x: 0.585, y: 0.422, floor: 1 },
        { id: 'f1_mid_r', x: 0.570, y: 0.486, floor: 1 },
        { id: 'f1_center', x: 0.548, y: 0.558, floor: 1 },
        { id: 'f1_lower_turn', x: 0.530, y: 0.608, floor: 1 },
        { id: 'f1_left', x: 0.468, y: 0.605, floor: 1 },
        // Lower center staircase (Floor 1 <-> Floor 0)
        { id: 'f1_c_stair_top', x: 0.514, y: 0.678, floor: 1, isStair: true },
        { id: 'f0_c_stair_bot', x: 0.544, y: 0.742, floor: 0, isStair: true },
        // Floor 0 open walkways
        { id: 'f0_door', x: 0.576, y: 0.748, floor: 0 },
        { id: 'f0_right', x: 0.592, y: 0.802, floor: 0 },
        { id: 'f0_center', x: 0.556, y: 0.858, floor: 0 },
        { id: 'f0_left', x: 0.512, y: 0.768, floor: 0 },
      ]),
      edges: [
        ['f2_left', 'f2_mid'],
        ['f2_mid', 'f2_right'],
        ['f2_right', 'f2_stair_top'],
        ['f2_stair_top', 'f1_stair_mid'],
        ['f1_stair_mid', 'f1_stair_bot'],
        ['f1_stair_bot', 'f1_wb'],
        ['f1_wb', 'f1_door'],
        ['f1_door', 'f1_mid_r'],
        ['f1_mid_r', 'f1_center'],
        ['f1_center', 'f1_lower_turn'],
        ['f1_lower_turn', 'f1_left'],
        ['f1_lower_turn', 'f1_c_stair_top'],
        ['f1_c_stair_top', 'f0_c_stair_bot'],
        ['f0_c_stair_bot', 'f0_door'],
        ['f0_c_stair_bot', 'f0_left'],
        ['f0_door', 'f0_right'],
        ['f0_right', 'f0_center'],
      ],
    },
    seats: [
      // Floor 2
      {
        slot: 0,
        seatPos: { x: 0.360, y: 0.378 },
        approachNode: 'f2_left',
        handoffPos: { x: 0.408, y: 0.378 },
        monitorPos: { x: 0.378, y: 0.324 },
        facing: 'right',
        floor: 2,
      },
      {
        slot: 1,
        seatPos: { x: 0.512, y: 0.284 },
        approachNode: 'f2_right',
        handoffPos: { x: 0.556, y: 0.284 },
        monitorPos: { x: 0.486, y: 0.232 },
        facing: 'left',
        floor: 2,
      },
      // Floor 1
      {
        slot: 2,
        seatPos: { x: 0.598, y: 0.492 },
        approachNode: 'f1_mid_r',
        handoffPos: { x: 0.572, y: 0.486 },
        monitorPos: { x: 0.618, y: 0.435 },
        facing: 'right',
        floor: 1,
      },
      {
        slot: 3,
        seatPos: { x: 0.492, y: 0.584 },
        approachNode: 'f1_center',
        handoffPos: { x: 0.548, y: 0.555 },
        monitorPos: { x: 0.516, y: 0.525 },
        facing: 'right',
        floor: 1,
      },
      // Floor 0
      {
        slot: 4,
        seatPos: { x: 0.616, y: 0.788 },
        approachNode: 'f0_right',
        handoffPos: { x: 0.590, y: 0.798 },
        monitorPos: { x: 0.640, y: 0.730 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.506, y: 0.886 },
        approachNode: 'f0_center',
        handoffPos: { x: 0.556, y: 0.858 },
        monitorPos: { x: 0.528, y: 0.822 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.585, y: 0.422 }, approachNode: 'f1_door', facing: 'right', floor: 1, activity: 'relax' },
      { pos: { x: 0.654, y: 0.388 }, approachNode: 'f1_wb', facing: 'left', floor: 1, activity: 'board' },
      { pos: { x: 0.468, y: 0.338 }, approachNode: 'f2_mid', facing: 'right', floor: 2, activity: 'relax' },
      { pos: { x: 0.576, y: 0.748 }, approachNode: 'f0_door', facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.512, y: 0.768 }, approachNode: 'f0_left', facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.468, y: 0.605 }, approachNode: 'f1_left', facing: 'right', floor: 1, activity: 'relax' },
    ],
  },

  // ESTUDIO: Sunlit warm-wood isometric studio (public/scenes/studio.png)
  studio: {
    id: 'studio',
    imageUrl: '/scenes/studio.png',
    standHeightPx: 98,
    seatedHeightPx: 84,
    seatOffsetY: 5,
    monitorGlowColor: 'rgba(14, 165, 233, 0.46)',
    navGraph: {
      nodes: makeNodes([
        { id: 's_espresso', x: 0.422, y: 0.665, floor: 0 },
        { id: 's_conf_door', x: 0.482, y: 0.558, floor: 0 },
        { id: 's_top_aisle', x: 0.502, y: 0.458, floor: 0 },
        { id: 's_top_rug', x: 0.508, y: 0.382, floor: 0 },
        { id: 's_mid_left', x: 0.525, y: 0.602, floor: 0 },
        { id: 's_mid_center', x: 0.595, y: 0.602, floor: 0 },
        { id: 's_mid_right', x: 0.684, y: 0.618, floor: 0 },
        { id: 's_right_edge', x: 0.732, y: 0.548, floor: 0 },
        { id: 's_lounge', x: 0.772, y: 0.584, floor: 0 },
        { id: 's_front_right', x: 0.678, y: 0.780, floor: 0 },
        { id: 's_front_bot', x: 0.575, y: 0.878, floor: 0 },
      ]),
      edges: [
        ['s_espresso', 's_conf_door'],
        ['s_espresso', 's_mid_left'],
        ['s_conf_door', 's_top_aisle'],
        ['s_top_aisle', 's_top_rug'],
        ['s_conf_door', 's_mid_left'],
        ['s_mid_left', 's_mid_center'],
        ['s_mid_center', 's_mid_right'],
        ['s_mid_right', 's_right_edge'],
        ['s_right_edge', 's_lounge'],
        ['s_mid_right', 's_front_right'],
        ['s_front_right', 's_front_bot'],
      ],
    },
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.638, y: 0.562 },
        approachNode: 's_mid_center',
        handoffPos: { x: 0.595, y: 0.602 },
        monitorPos: { x: 0.602, y: 0.438 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.706, y: 0.508 },
        approachNode: 's_right_edge',
        handoffPos: { x: 0.735, y: 0.548 },
        monitorPos: { x: 0.668, y: 0.392 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.538, y: 0.428 },
        approachNode: 's_top_aisle',
        handoffPos: { x: 0.502, y: 0.458 },
        monitorPos: { x: 0.578, y: 0.418 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.510, y: 0.868 },
        approachNode: 's_front_bot',
        handoffPos: { x: 0.556, y: 0.878 },
        monitorPos: { x: 0.468, y: 0.742 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.574, y: 0.826 },
        approachNode: 's_front_right',
        handoffPos: { x: 0.648, y: 0.785 },
        monitorPos: { x: 0.605, y: 0.708 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.492, y: 0.664 },
        approachNode: 's_mid_left',
        handoffPos: { x: 0.525, y: 0.602 },
        monitorPos: { x: 0.530, y: 0.652 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.422, y: 0.665 }, approachNode: 's_espresso', facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.688, y: 0.618 }, approachNode: 's_mid_right', facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.482, y: 0.558 }, approachNode: 's_conf_door', facing: 'left', floor: 0, activity: 'board' },
      { pos: { x: 0.772, y: 0.584 }, approachNode: 's_lounge', facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.508, y: 0.382 }, approachNode: 's_top_rug', facing: 'right', floor: 0, activity: 'board' },
      { pos: { x: 0.595, y: 0.602 }, approachNode: 's_mid_center', facing: 'right', floor: 0, activity: 'relax' },
    ],
  },

  // LOFT: Industrial brick loft with mezzanine lounge & arcade (public/scenes/loft.png)
  loft: {
    id: 'loft',
    imageUrl: '/scenes/loft.png',
    standHeightPx: 90,
    seatedHeightPx: 76,
    seatOffsetY: 4,
    monitorGlowColor: 'rgba(251, 191, 36, 0.46)',
    navGraph: {
      nodes: makeNodes([
        // Main concrete floor
        { id: 'l_win', x: 0.365, y: 0.608, floor: 0 },
        { id: 'l_srv', x: 0.275, y: 0.635, floor: 0 },
        { id: 'l_c_back', x: 0.485, y: 0.625, floor: 0 },
        { id: 'l_center', x: 0.538, y: 0.665, floor: 0 },
        { id: 'l_mid_l', x: 0.465, y: 0.718, floor: 0 },
        { id: 'l_low_l', x: 0.415, y: 0.775, floor: 0 },
        { id: 'l_mid_r', x: 0.552, y: 0.735, floor: 0 },
        { id: 'l_front', x: 0.568, y: 0.858, floor: 0 },
        { id: 'l_right_f', x: 0.698, y: 0.790, floor: 0 },
        { id: 'l_kitchen_pre', x: 0.685, y: 0.625, floor: 0 },
        { id: 'l_kitchen', x: 0.736, y: 0.695, floor: 0 },
        // Steel mezzanine staircase
        { id: 'l_stair_bot', x: 0.708, y: 0.585, floor: 0, isStair: true },
        { id: 'l_stair_mid', x: 0.658, y: 0.475, floor: 0, isStair: true },
        { id: 'l_stair_top', x: 0.606, y: 0.365, floor: 1, isStair: true },
        // Mezzanine leather sofa lounge
        { id: 'l_mezz_r', x: 0.530, y: 0.366, floor: 1 },
        { id: 'l_mezz_l', x: 0.486, y: 0.355, floor: 1 },
      ]),
      edges: [
        ['l_srv', 'l_win'],
        ['l_win', 'l_c_back'],
        ['l_c_back', 'l_center'],
        ['l_center', 'l_mid_l'],
        ['l_mid_l', 'l_low_l'],
        ['l_center', 'l_mid_r'],
        ['l_mid_r', 'l_front'],
        ['l_front', 'l_right_f'],
        ['l_right_f', 'l_kitchen'],
        ['l_center', 'l_stair_bot'],
        ['l_stair_bot', 'l_kitchen_pre'],
        ['l_kitchen_pre', 'l_kitchen'],
        ['l_stair_bot', 'l_stair_mid'],
        ['l_stair_mid', 'l_stair_top'],
        ['l_stair_top', 'l_mezz_r'],
        ['l_mezz_r', 'l_mezz_l'],
      ],
    },
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.312, y: 0.602 },
        approachNode: 'l_win',
        handoffPos: { x: 0.365, y: 0.608 },
        monitorPos: { x: 0.342, y: 0.518 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.368, y: 0.772 },
        approachNode: 'l_low_l',
        handoffPos: { x: 0.415, y: 0.775 },
        monitorPos: { x: 0.335, y: 0.680 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.428, y: 0.724 },
        approachNode: 'l_mid_l',
        handoffPos: { x: 0.465, y: 0.718 },
        monitorPos: { x: 0.398, y: 0.630 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.520, y: 0.878 },
        approachNode: 'l_front',
        handoffPos: { x: 0.568, y: 0.858 },
        monitorPos: { x: 0.488, y: 0.788 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.580, y: 0.740 },
        approachNode: 'l_mid_r',
        handoffPos: { x: 0.552, y: 0.735 },
        monitorPos: { x: 0.615, y: 0.648 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.640, y: 0.786 },
        approachNode: 'l_right_f',
        handoffPos: { x: 0.695, y: 0.785 },
        monitorPos: { x: 0.675, y: 0.692 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.538, y: 0.665 }, approachNode: 'l_center', facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.530, y: 0.366 }, approachNode: 'l_mezz_r', facing: 'left', floor: 1, activity: 'relax' },
      { pos: { x: 0.736, y: 0.695 }, approachNode: 'l_kitchen', facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.275, y: 0.635 }, approachNode: 'l_srv', facing: 'left', floor: 0, activity: 'board' },
      { pos: { x: 0.486, y: 0.355 }, approachNode: 'l_mezz_l', facing: 'right', floor: 1, activity: 'relax' },
      { pos: { x: 0.695, y: 0.785 }, approachNode: 'l_right_f', facing: 'left', floor: 0, activity: 'relax' },
    ],
  },
};

export const SCENE_LIST: SceneId[] = ['tower', 'studio', 'loft'];

function findNearestNode(graph: NavGraph, pos: NormPoint, floor: number): NavNode {
  const all = Object.values(graph.nodes);
  const sameFloor = all.filter((n) => n.floor === floor);
  const pool = sameFloor.length > 0 ? sameFloor : all;
  let best = pool[0];
  let bestDist = Infinity;
  for (const n of pool) {
    const d = Math.hypot(n.x - pos.x, n.y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

/** Dijkstra shortest path along ONLY verified obstacle-free corridor & staircase edges */
export function buildSceneNavPath(
  sceneId: SceneId,
  from: { pos: NormPoint; floor: number },
  to: { pos: NormPoint; floor: number }
): NavWaypoint[] {
  const distDirect = Math.hypot(to.pos.x - from.pos.x, to.pos.y - from.pos.y);
  if (distDirect < 0.008 && from.floor === to.floor) return [];

  const graph = SCENE_DEFINITIONS[sceneId].navGraph;
  const startNode = findNearestNode(graph, from.pos, from.floor);
  const endNode = findNearestNode(graph, to.pos, to.floor);

  // Build adjacency list
  const adj = new Map<string, Array<{ id: string; w: number }>>();
  for (const id of Object.keys(graph.nodes)) adj.set(id, []);
  for (const [a, b] of graph.edges) {
    const na = graph.nodes[a];
    const nb = graph.nodes[b];
    if (!na || !nb) continue;
    const w = Math.hypot(nb.x - na.x, nb.y - na.y);
    adj.get(a)?.push({ id: b, w });
    adj.get(b)?.push({ id: a, w });
  }

  // Dijkstra
  const distMap = new Map<string, number>();
  const prevMap = new Map<string, string | null>();
  const unvisited = new Set<string>(Object.keys(graph.nodes));
  for (const id of unvisited) {
    distMap.set(id, Infinity);
    prevMap.set(id, null);
  }
  distMap.set(startNode.id, 0);

  while (unvisited.size > 0) {
    let cur: string | null = null;
    let minD = Infinity;
    for (const id of unvisited) {
      const d = distMap.get(id) ?? Infinity;
      if (d < minD) {
        minD = d;
        cur = id;
      }
    }
    if (!cur || minD === Infinity) break;
    unvisited.delete(cur);
    if (cur === endNode.id) break;

    for (const edge of adj.get(cur) ?? []) {
      if (!unvisited.has(edge.id)) continue;
      const alt = minD + edge.w;
      if (alt < (distMap.get(edge.id) ?? Infinity)) {
        distMap.set(edge.id, alt);
        prevMap.set(edge.id, cur);
      }
    }
  }

  // Reconstruct node sequence
  const nodeIds: string[] = [];
  let cursor: string | null = endNode.id;
  while (cursor) {
    nodeIds.unshift(cursor);
    cursor = prevMap.get(cursor) ?? null;
  }

  const waypoints: NavWaypoint[] = [];
  const pushIfDistinct = (pt: NavWaypoint) => {
    const last = waypoints[waypoints.length - 1];
    if (!last) {
      if (Math.hypot(pt.x - from.pos.x, pt.y - from.pos.y) > 0.008) {
        waypoints.push(pt);
      }
      return;
    }
    if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.008) {
      waypoints.push(pt);
    }
  };

  for (const id of nodeIds) {
    const n = graph.nodes[id];
    if (n) {
      pushIfDistinct({ x: n.x, y: n.y, floor: n.floor, isStair: n.isStair });
    }
  }
  pushIfDistinct({ x: to.pos.x, y: to.pos.y, floor: to.floor, isStair: false });

  // Ensure exact final destination
  if (waypoints.length === 0) {
    waypoints.push({ x: to.pos.x, y: to.pos.y, floor: to.floor, isStair: false });
  } else {
    const last = waypoints[waypoints.length - 1];
    last.x = to.pos.x;
    last.y = to.pos.y;
    last.floor = to.floor;
  }

  return waypoints;
}

export function buildScenePath(
  sceneId: SceneId,
  from: { pos: NormPoint; floor: number },
  to: { pos: NormPoint; floor: number }
): NormPoint[] {
  return buildSceneNavPath(sceneId, from, to).map(({ x, y }) => ({ x, y }));
}

export function mapClientPointToSceneNorm(
  clientX: number,
  clientY: number,
  rect: RectLike
): NormPoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const targetAspect = SCENE_WIDTH / SCENE_HEIGHT;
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
    x: relX / contentWidth,
    y: relY / contentHeight,
  };
}

export interface SceneAgentHitBox {
  agentId: string;
  deskSlot: DeskSlot;
  x: number;
  y: number;
}

export function hitTestScene(
  normX: number,
  normY: number,
  sceneId: SceneId,
  agents: SceneAgentHitBox[]
): CanvasHitTarget {
  for (const agent of agents) {
    const dx = Math.abs(normX - agent.x);
    const dy = Math.abs(normY - (agent.y - 0.04));
    if (dx <= 0.042 && dy <= 0.07) {
      return { type: 'agent', agentId: agent.agentId };
    }
  }

  const occupiedSlots = new Map<DeskSlot, string>();
  for (const a of agents) {
    occupiedSlots.set(a.deskSlot, a.agentId);
  }

  const scene = SCENE_DEFINITIONS[sceneId];
  for (const seat of scene.seats) {
    const dx = Math.abs(normX - seat.seatPos.x);
    const dy = Math.abs(normY - seat.seatPos.y);
    const mdx = Math.abs(normX - seat.monitorPos.x);
    const mdy = Math.abs(normY - seat.monitorPos.y);
    if ((dx <= 0.045 && dy <= 0.055) || (mdx <= 0.045 && mdy <= 0.05)) {
      const occ = occupiedSlots.get(seat.slot);
      if (occ) return { type: 'agent', agentId: occ };
      return { type: 'empty_desk', deskSlot: seat.slot };
    }
  }

  return null;
}
