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
  activity?: 'coffee' | 'board' | 'relax';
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
    accentColor: '#0A84FF',
    monitorGlowColor: 'rgba(56, 189, 248, 0.44)',
    seats: [
      // Floor 2 (Top — Server & Architecture Deck): 2 spacious desks
      {
        slot: 0,
        seatPos: { x: 0.528, y: 0.276 },
        handoffPos: { x: 0.470, y: 0.320 },
        monitorPos: { x: 0.556, y: 0.218 },
        facing: 'right',
        floor: 2,
      },
      {
        slot: 1,
        seatPos: { x: 0.678, y: 0.312 },
        handoffPos: { x: 0.605, y: 0.372 },
        monitorPos: { x: 0.650, y: 0.262 },
        facing: 'left',
        floor: 2,
      },
      // Floor 1 (Middle — Whiteboard & Lead Deck): 1 spacious lead desk
      {
        slot: 2,
        seatPos: { x: 0.650, y: 0.562 },
        handoffPos: { x: 0.565, y: 0.605 },
        monitorPos: { x: 0.626, y: 0.515 },
        facing: 'left',
        floor: 1,
      },
      // Floor 0 (Ground — Coffee Bar & Engineering Deck): 3 spacious desks
      {
        slot: 3,
        seatPos: { x: 0.506, y: 0.748 },
        handoffPos: { x: 0.432, y: 0.798 },
        monitorPos: { x: 0.478, y: 0.715 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.624, y: 0.802 },
        handoffPos: { x: 0.668, y: 0.840 },
        monitorPos: { x: 0.596, y: 0.758 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.530, y: 0.862 },
        handoffPos: { x: 0.455, y: 0.892 },
        monitorPos: { x: 0.502, y: 0.812 },
        facing: 'left',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.365, y: 0.795 }, facing: 'left', floor: 0, activity: 'coffee' },
      { pos: { x: 0.495, y: 0.595 }, facing: 'right', floor: 1, activity: 'board' },
      { pos: { x: 0.440, y: 0.328 }, facing: 'down', floor: 2, activity: 'relax' },
      { pos: { x: 0.405, y: 0.618 }, facing: 'right', floor: 1, activity: 'relax' },
      { pos: { x: 0.415, y: 0.848 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.558, y: 0.398 }, facing: 'down', floor: 2, activity: 'relax' },
    ],
  },

  studio: {
    id: 'studio',
    imageUrl: '/scenes/studio.jpg',
    characterStyle: 'pixel-topdown',
    themeMode: 'light',
    accentColor: '#007AFF',
    monitorGlowColor: 'rgba(125, 211, 252, 0.38)',
    seats: [
      // Upper row of 3 oak desks
      {
        slot: 0,
        seatPos: { x: 0.286, y: 0.478 },
        handoffPos: { x: 0.286, y: 0.580 },
        monitorPos: { x: 0.286, y: 0.326 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.520, y: 0.478 },
        handoffPos: { x: 0.520, y: 0.580 },
        monitorPos: { x: 0.520, y: 0.326 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.754, y: 0.478 },
        handoffPos: { x: 0.754, y: 0.580 },
        monitorPos: { x: 0.754, y: 0.326 },
        facing: 'up',
        floor: 0,
      },
      // Lower row of 3 oak desks
      {
        slot: 3,
        seatPos: { x: 0.286, y: 0.832 },
        handoffPos: { x: 0.286, y: 0.580 },
        monitorPos: { x: 0.286, y: 0.686 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.520, y: 0.832 },
        handoffPos: { x: 0.520, y: 0.580 },
        monitorPos: { x: 0.520, y: 0.686 },
        facing: 'up',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.754, y: 0.832 },
        handoffPos: { x: 0.754, y: 0.580 },
        monitorPos: { x: 0.754, y: 0.686 },
        facing: 'up',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.148, y: 0.425 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.148, y: 0.640 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.408, y: 0.305 }, facing: 'up', floor: 0, activity: 'board' },
      { pos: { x: 0.638, y: 0.268 }, facing: 'up', floor: 0, activity: 'board' },
      { pos: { x: 0.882, y: 0.490 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.408, y: 0.582 }, facing: 'down', floor: 0, activity: 'relax' },
    ],
  },

  loft: {
    id: 'loft',
    imageUrl: '/scenes/loft.jpg',
    characterStyle: 'loft-editorial',
    themeMode: 'light',
    accentColor: '#007AFF',
    monitorGlowColor: 'rgba(253, 230, 138, 0.34)',
    seats: [
      // Left walnut desk pair
      {
        slot: 0,
        seatPos: { x: 0.136, y: 0.858 },
        handoffPos: { x: 0.088, y: 0.916 },
        monitorPos: { x: 0.206, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.312, y: 0.858 },
        handoffPos: { x: 0.362, y: 0.916 },
        monitorPos: { x: 0.242, y: 0.756 },
        facing: 'left',
        floor: 0,
      },
      // Center walnut desk pair
      {
        slot: 2,
        seatPos: { x: 0.412, y: 0.858 },
        handoffPos: { x: 0.362, y: 0.916 },
        monitorPos: { x: 0.480, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.588, y: 0.858 },
        handoffPos: { x: 0.638, y: 0.916 },
        monitorPos: { x: 0.518, y: 0.756 },
        facing: 'left',
        floor: 0,
      },
      // Right walnut desk pair
      {
        slot: 4,
        seatPos: { x: 0.688, y: 0.858 },
        handoffPos: { x: 0.638, y: 0.916 },
        monitorPos: { x: 0.756, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.864, y: 0.858 },
        handoffPos: { x: 0.912, y: 0.916 },
        monitorPos: { x: 0.792, y: 0.756 },
        facing: 'left',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.080, y: 0.916 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.362, y: 0.916 }, facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.638, y: 0.916 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.918, y: 0.916 }, facing: 'left', floor: 0, activity: 'coffee' },
      { pos: { x: 0.348, y: 0.916 }, facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.652, y: 0.916 }, facing: 'left', floor: 0, activity: 'relax' },
    ],
  },
};

export const SCENE_LIST: SceneId[] = ['tower', 'studio', 'loft'];

/**
 * Generates clean scene-aware walking waypoints from one normalized point to another:
 * - `loft`: walks cleanly along the flat studio floor (`y = 0.916`).
 * - `studio`: navigates via the main open aisles (`y = 0.580` / `y = 0.268`) so characters never step over desks.
 * - `tower`: climbs the wide open exterior staircases (left stairs for Floor 2<->1, right stairs for Floor 1<->0).
 */
export function buildScenePath(
  sceneId: SceneId,
  from: { pos: NormPoint; floor: number },
  to: { pos: NormPoint; floor: number }
): NormPoint[] {
  const dist = Math.hypot(to.pos.x - from.pos.x, to.pos.y - from.pos.y);
  if (dist < 0.01 && from.floor === to.floor) return [];

  if (sceneId === 'loft') {
    const floorY = 0.916;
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
    const midCorridorY = 0.580;
    const topCorridorY = 0.285;
    const corridorY = from.pos.y < 0.34 && to.pos.y < 0.34 ? topCorridorY : midCorridorY;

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

  // `tower`: climb open exterior staircases (left stairs: 2 <-> 1, right stairs: 1 <-> 0)
  const pts: NormPoint[] = [];
  let curFloor = from.floor;
  const stair2Top = { x: 0.295, y: 0.325 };
  const stair2Mid = { x: 0.212, y: 0.448 };
  const stair1Left = { x: 0.312, y: 0.595 };

  const stair1Right = { x: 0.732, y: 0.605 };
  const stair0Mid = { x: 0.798, y: 0.712 };
  const stair0Right = { x: 0.692, y: 0.858 };

  while (curFloor !== to.floor) {
    if (curFloor === 2 && to.floor < 2) {
      pts.push(stair2Top, stair2Mid, stair1Left);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 0) {
      pts.push(stair1Right, stair0Mid, stair0Right);
      curFloor = 0;
    } else if (curFloor === 0 && to.floor > 0) {
      pts.push(stair0Right, stair0Mid, stair1Right);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 2) {
      pts.push(stair1Left, stair2Mid, stair2Top);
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
  for (const agent of agents) {
    const dx = Math.abs(normX - agent.x);
    const dy = Math.abs(normY - (agent.y - 0.035));
    if (dx <= 0.045 && dy <= 0.075) {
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
    if ((dx <= 0.055 && dy <= 0.065) || (mdx <= 0.055 && mdy <= 0.055)) {
      const occ = occupiedSlots.get(seat.slot);
      if (occ) return { type: 'agent', agentId: occ };
      return { type: 'empty_desk', deskSlot: seat.slot };
    }
  }

  return null;
}
