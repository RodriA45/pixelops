import type { DeskSlot, SceneId } from '@/lib/types';
import type { CanvasHitTarget, RectLike } from '@/lib/canvas/office-map';

export const SCENE_WIDTH = 1264;
export const SCENE_HEIGHT = 848;

export interface NormPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export type SceneFacing = 'left' | 'right' | 'up' | 'down';

export interface SceneSeat {
  slot: DeskSlot;
  seatPos: NormPoint;
  handoffPos: NormPoint;
  monitorPos: NormPoint;
  facing: SceneFacing;
  floor: number;
}

export interface SceneLoungeSpot {
  pos: NormPoint;
  facing: SceneFacing;
  floor: number;
}

export interface SceneDefinition {
  id: SceneId;
  imageUrl: string;
  characterStyle: 'pixel-iso' | 'pixel-topdown' | 'loft-editorial';
  themeMode: 'dark' | 'light';
  accentColor: string;
  monitorGlowColor: string;
  seats: SceneSeat[];
  loungeSpots: SceneLoungeSpot[];
}

export const SCENE_DEFINITIONS: Record<SceneId, SceneDefinition> = {
  tower: {
    id: 'tower',
    imageUrl: '/scenes/tower.jpg',
    characterStyle: 'pixel-iso',
    themeMode: 'dark',
    accentColor: '#38BDF8',
    monitorGlowColor: 'rgba(56, 189, 248, 0.42)',
    seats: [
      // Top floor (floor 2) — 2 workstations
      {
        slot: 0,
        seatPos: { x: 0.618, y: 0.376 },
        handoffPos: { x: 0.562, y: 0.352 },
        monitorPos: { x: 0.592, y: 0.324 },
        facing: 'up',
        floor: 2,
      },
      {
        slot: 1,
        seatPos: { x: 0.668, y: 0.336 },
        handoffPos: { x: 0.610, y: 0.312 },
        monitorPos: { x: 0.642, y: 0.286 },
        facing: 'up',
        floor: 2,
      },
      // Middle floor (floor 1) — 2 workstations
      {
        slot: 2,
        seatPos: { x: 0.590, y: 0.612 },
        handoffPos: { x: 0.536, y: 0.590 },
        monitorPos: { x: 0.562, y: 0.562 },
        facing: 'up',
        floor: 1,
      },
      {
        slot: 3,
        seatPos: { x: 0.672, y: 0.556 },
        handoffPos: { x: 0.618, y: 0.532 },
        monitorPos: { x: 0.644, y: 0.502 },
        facing: 'up',
        floor: 1,
      },
      // Ground floor (floor 0) — 2 workstations
      {
        slot: 4,
        seatPos: { x: 0.518, y: 0.870 },
        handoffPos: { x: 0.478, y: 0.822 },
        monitorPos: { x: 0.538, y: 0.800 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.678, y: 0.774 },
        handoffPos: { x: 0.628, y: 0.750 },
        monitorPos: { x: 0.654, y: 0.720 },
        facing: 'up',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.488, y: 0.292 }, facing: 'down', floor: 2 },
      { pos: { x: 0.448, y: 0.558 }, facing: 'down', floor: 1 },
      { pos: { x: 0.456, y: 0.785 }, facing: 'down', floor: 0 },
      { pos: { x: 0.432, y: 0.312 }, facing: 'right', floor: 2 },
      { pos: { x: 0.370, y: 0.518 }, facing: 'right', floor: 1 },
      { pos: { x: 0.590, y: 0.725 }, facing: 'down', floor: 0 },
    ],
  },

  studio: {
    id: 'studio',
    imageUrl: '/scenes/studio.jpg',
    characterStyle: 'pixel-topdown',
    themeMode: 'light',
    accentColor: '#D95D39',
    monitorGlowColor: 'rgba(125, 211, 252, 0.38)',
    seats: [
      // Upper row of 3 oak desks
      {
        slot: 0,
        seatPos: { x: 0.286, y: 0.488 },
        handoffPos: { x: 0.286, y: 0.578 },
        monitorPos: { x: 0.286, y: 0.328 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.520, y: 0.488 },
        handoffPos: { x: 0.520, y: 0.578 },
        monitorPos: { x: 0.520, y: 0.328 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.754, y: 0.488 },
        handoffPos: { x: 0.754, y: 0.578 },
        monitorPos: { x: 0.754, y: 0.328 },
        facing: 'up',
        floor: 0,
      },
      // Lower row of 3 oak desks
      {
        slot: 3,
        seatPos: { x: 0.286, y: 0.842 },
        handoffPos: { x: 0.286, y: 0.578 },
        monitorPos: { x: 0.286, y: 0.688 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.520, y: 0.842 },
        handoffPos: { x: 0.520, y: 0.578 },
        monitorPos: { x: 0.520, y: 0.688 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.754, y: 0.842 },
        handoffPos: { x: 0.754, y: 0.578 },
        monitorPos: { x: 0.754, y: 0.688 },
        facing: 'up',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.148, y: 0.420 }, facing: 'right', floor: 0 },
      { pos: { x: 0.148, y: 0.635 }, facing: 'right', floor: 0 },
      { pos: { x: 0.408, y: 0.305 }, facing: 'down', floor: 0 },
      { pos: { x: 0.638, y: 0.305 }, facing: 'down', floor: 0 },
      { pos: { x: 0.882, y: 0.480 }, facing: 'left', floor: 0 },
      { pos: { x: 0.408, y: 0.578 }, facing: 'down', floor: 0 },
    ],
  },

  loft: {
    id: 'loft',
    imageUrl: '/scenes/loft.jpg',
    characterStyle: 'loft-editorial',
    themeMode: 'light',
    accentColor: '#18181B',
    monitorGlowColor: 'rgba(253, 230, 138, 0.35)',
    seats: [
      // Left walnut desk pair
      {
        slot: 0,
        seatPos: { x: 0.138, y: 0.862 },
        handoffPos: { x: 0.105, y: 0.912 },
        monitorPos: { x: 0.206, y: 0.758 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.312, y: 0.862 },
        handoffPos: { x: 0.362, y: 0.912 },
        monitorPos: { x: 0.242, y: 0.758 },
        facing: 'left',
        floor: 0,
      },
      // Center walnut desk pair
      {
        slot: 2,
        seatPos: { x: 0.412, y: 0.862 },
        handoffPos: { x: 0.362, y: 0.912 },
        monitorPos: { x: 0.480, y: 0.758 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.588, y: 0.862 },
        handoffPos: { x: 0.638, y: 0.912 },
        monitorPos: { x: 0.518, y: 0.758 },
        facing: 'left',
        floor: 0,
      },
      // Right walnut desk pair
      {
        slot: 4,
        seatPos: { x: 0.688, y: 0.862 },
        handoffPos: { x: 0.638, y: 0.912 },
        monitorPos: { x: 0.756, y: 0.758 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.862, y: 0.862 },
        handoffPos: { x: 0.905, y: 0.912 },
        monitorPos: { x: 0.792, y: 0.758 },
        facing: 'left',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.088, y: 0.912 }, facing: 'right', floor: 0 },
      { pos: { x: 0.362, y: 0.912 }, facing: 'right', floor: 0 },
      { pos: { x: 0.638, y: 0.912 }, facing: 'left', floor: 0 },
      { pos: { x: 0.910, y: 0.912 }, facing: 'left', floor: 0 },
      { pos: { x: 0.112, y: 0.912 }, facing: 'right', floor: 0 },
      { pos: { x: 0.616, y: 0.912 }, facing: 'left', floor: 0 },
    ],
  },
};

export const SCENE_LIST: SceneId[] = ['tower', 'studio', 'loft'];

/**
 * Generates clean scene-aware walking waypoints from one normalized point to another:
 * - `loft`: walks cleanly along the flat studio floor (`y = 0.912`).
 * - `studio`: navigates via the main open aisles (`y = 0.578` / `y = 0.258`) so characters never step over desks.
 * - `tower`: climbs the real isometric staircases between floors 0, 1, and 2.
 */
export function buildScenePath(
  sceneId: SceneId,
  from: { pos: NormPoint; floor: number },
  to: { pos: NormPoint; floor: number }
): NormPoint[] {
  const dist = Math.hypot(to.pos.x - from.pos.x, to.pos.y - from.pos.y);
  if (dist < 0.01 && from.floor === to.floor) return [];

  if (sceneId === 'loft') {
    const floorY = 0.912;
    const pts: NormPoint[] = [];
    if (Math.abs(from.pos.y - floorY) > 0.01) {
      pts.push({ x: from.pos.x, y: floorY });
    }
    pts.push({ x: to.pos.x, y: floorY });
    if (Math.abs(to.pos.y - floorY) > 0.01) {
      pts.push({ x: to.pos.x, y: to.pos.y });
    }
    return pts;
  }

  if (sceneId === 'studio') {
    const midCorridorY = 0.578;
    const topCorridorY = 0.258;
    const corridorY =
      from.pos.y < 0.34 && to.pos.y < 0.34 ? topCorridorY : midCorridorY;

    // If going into/out of lower row, route cleanly via vertical aisle next to the desk
    const pts: NormPoint[] = [];
    const needsAisle = (p: NormPoint) => p.y > 0.66;
    const nearestAisleX = (x: number) => {
      const aisles = [0.165, 0.405, 0.640, 0.875];
      return aisles.reduce((best, a) => (Math.abs(a - x) < Math.abs(best - x) ? a : best), aisles[0]);
    };

    if (needsAisle(from.pos)) {
      const ax = nearestAisleX(from.pos.x);
      pts.push({ x: ax, y: from.pos.y });
      pts.push({ x: ax, y: corridorY });
    } else if (Math.abs(from.pos.y - corridorY) > 0.04) {
      pts.push({ x: from.pos.x, y: corridorY });
    }

    if (needsAisle(to.pos)) {
      const ax = nearestAisleX(to.pos.x);
      pts.push({ x: ax, y: corridorY });
      pts.push({ x: ax, y: to.pos.y });
      pts.push(to.pos);
    } else {
      pts.push({ x: to.pos.x, y: corridorY });
      pts.push(to.pos);
    }
    return pts;
  }

  // `tower`: route via real staircases between floors 0, 1, 2
  const pts: NormPoint[] = [];
  let curFloor = from.floor;
  const stair2Top = { x: 0.415, y: 0.382 };
  const stair1Landing = { x: 0.362, y: 0.518 };
  const stair1Lower = { x: 0.468, y: 0.642 };
  const stair0Landing = { x: 0.515, y: 0.742 };

  while (curFloor !== to.floor) {
    if (curFloor === 2 && to.floor < 2) {
      pts.push(stair2Top, stair1Landing);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 0) {
      pts.push(stair1Lower, stair0Landing);
      curFloor = 0;
    } else if (curFloor === 0 && to.floor > 0) {
      pts.push(stair0Landing, stair1Lower);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 2) {
      pts.push(stair1Landing, stair2Top);
      curFloor = 2;
    }
  }
  pts.push(to.pos);
  return pts;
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
  // 1. Check direct agent hits first
  for (const agent of agents) {
    const dx = Math.abs(normX - agent.x);
    const dy = Math.abs(normY - (agent.y - 0.03));
    if (dx <= 0.045 && dy <= 0.075) {
      return { type: 'agent', agentId: agent.agentId };
    }
  }

  // 2. Check desk seats (occupied selects that agent, empty opens hire modal)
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
    if ((dx <= 0.055 && dy <= 0.065) || (mdx <= 0.055 && mdy <= 0.055)) {
      const occ = occupiedSlots.get(seat.slot);
      if (occ) return { type: 'agent', agentId: occ };
      return { type: 'empty_desk', deskSlot: seat.slot };
    }
  }

  return null;
}
