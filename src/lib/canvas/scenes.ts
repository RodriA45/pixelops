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
  standHeightPx: number;
  seatedHeightPx: number;
  monitorGlowColor: string;
  seats: SceneSeat[];
  loungeSpots: SceneLoungeSpot[];
}

export const SCENE_DEFINITIONS: Record<SceneId, SceneDefinition> = {
  // Calibrated to public/scenes/tower.jpg (twilight blue 3-story cutaway)
  tower: {
    id: 'tower',
    imageUrl: '/scenes/tower.jpg',
    standHeightPx: 92,
    seatedHeightPx: 76,
    monitorGlowColor: 'rgba(56, 189, 248, 0.46)',
    seats: [
      // Floor 2 (Top — Server Deck): 2 desks
      {
        slot: 0,
        seatPos: { x: 0.514, y: 0.415 },
        handoffPos: { x: 0.556, y: 0.376 },
        monitorPos: { x: 0.492, y: 0.362 },
        facing: 'left',
        floor: 2,
      },
      {
        slot: 1,
        seatPos: { x: 0.448, y: 0.362 },
        handoffPos: { x: 0.422, y: 0.382 },
        monitorPos: { x: 0.474, y: 0.352 },
        facing: 'right',
        floor: 2,
      },
      // Floor 1 (Middle — Whiteboard Deck): 2 desks
      {
        slot: 2,
        seatPos: { x: 0.444, y: 0.594 },
        handoffPos: { x: 0.492, y: 0.625 },
        monitorPos: { x: 0.418, y: 0.546 },
        facing: 'left',
        floor: 1,
      },
      {
        slot: 3,
        seatPos: { x: 0.540, y: 0.506 },
        handoffPos: { x: 0.495, y: 0.562 },
        monitorPos: { x: 0.514, y: 0.486 },
        facing: 'left',
        floor: 1,
      },
      // Floor 0 (Ground — Coffee & Engineering Deck): 2 front-facing desks
      {
        slot: 4,
        seatPos: { x: 0.610, y: 0.782 },
        handoffPos: { x: 0.570, y: 0.752 },
        monitorPos: { x: 0.638, y: 0.735 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.542, y: 0.808 },
        handoffPos: { x: 0.500, y: 0.840 },
        monitorPos: { x: 0.566, y: 0.794 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.492, y: 0.642 }, facing: 'right', floor: 1, activity: 'board' },
      { pos: { x: 0.505, y: 0.862 }, facing: 'left', floor: 0, activity: 'coffee' },
      { pos: { x: 0.548, y: 0.378 }, facing: 'left', floor: 2, activity: 'relax' },
      { pos: { x: 0.415, y: 0.628 }, facing: 'right', floor: 1, activity: 'board' },
      { pos: { x: 0.568, y: 0.742 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.418, y: 0.376 }, facing: 'right', floor: 2, activity: 'relax' },
    ],
  },

  // Calibrated to public/scenes/studio.jpg (sunlit top-down 32-bit studio)
  studio: {
    id: 'studio',
    imageUrl: '/scenes/studio.jpg',
    standHeightPx: 118,
    seatedHeightPx: 106,
    monitorGlowColor: 'rgba(125, 211, 252, 0.38)',
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.286, y: 0.516 },
        handoffPos: { x: 0.286, y: 0.580 },
        monitorPos: { x: 0.286, y: 0.326 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.520, y: 0.516 },
        handoffPos: { x: 0.520, y: 0.580 },
        monitorPos: { x: 0.520, y: 0.326 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.754, y: 0.516 },
        handoffPos: { x: 0.754, y: 0.580 },
        monitorPos: { x: 0.754, y: 0.326 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.286, y: 0.868 },
        handoffPos: { x: 0.286, y: 0.580 },
        monitorPos: { x: 0.286, y: 0.686 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.520, y: 0.868 },
        handoffPos: { x: 0.520, y: 0.580 },
        monitorPos: { x: 0.520, y: 0.686 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.754, y: 0.868 },
        handoffPos: { x: 0.754, y: 0.580 },
        monitorPos: { x: 0.754, y: 0.686 },
        facing: 'left',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.148, y: 0.425 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.148, y: 0.640 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.408, y: 0.305 }, facing: 'right', floor: 0, activity: 'board' },
      { pos: { x: 0.638, y: 0.280 }, facing: 'left', floor: 0, activity: 'board' },
      { pos: { x: 0.882, y: 0.490 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.408, y: 0.582 }, facing: 'right', floor: 0, activity: 'relax' },
    ],
  },

  // Calibrated to public/scenes/loft.jpg (architectural side-elevation loft)
  loft: {
    id: 'loft',
    imageUrl: '/scenes/loft.jpg',
    standHeightPx: 150,
    seatedHeightPx: 128,
    monitorGlowColor: 'rgba(253, 230, 138, 0.35)',
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.142, y: 0.916 },
        handoffPos: { x: 0.088, y: 0.916 },
        monitorPos: { x: 0.206, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.308, y: 0.916 },
        handoffPos: { x: 0.362, y: 0.916 },
        monitorPos: { x: 0.242, y: 0.756 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.416, y: 0.916 },
        handoffPos: { x: 0.362, y: 0.916 },
        monitorPos: { x: 0.480, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.584, y: 0.916 },
        handoffPos: { x: 0.638, y: 0.916 },
        monitorPos: { x: 0.518, y: 0.756 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.692, y: 0.916 },
        handoffPos: { x: 0.638, y: 0.916 },
        monitorPos: { x: 0.756, y: 0.756 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.858, y: 0.916 },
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
      { pos: { x: 0.916, y: 0.916 }, facing: 'left', floor: 0, activity: 'coffee' },
      { pos: { x: 0.352, y: 0.916 }, facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.648, y: 0.916 }, facing: 'left', floor: 0, activity: 'relax' },
    ],
  },
};

export const SCENE_LIST: SceneId[] = ['tower', 'studio', 'loft'];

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
    if (Math.abs(from.pos.y - floorY) > 0.004) {
      pts.push({ x: from.pos.x, y: floorY });
    }
    pts.push({ x: to.pos.x, y: floorY });
    if (Math.abs(to.pos.y - floorY) > 0.004) {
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

  // `tower` (tower_blue): right stairs connect Floor 2 <-> 1, left stairs connect Floor 1 <-> 0
  const pts: NormPoint[] = [];
  let curFloor = from.floor;
  const stair2Top = { x: 0.582, y: 0.398 };
  const stair2Turn = { x: 0.650, y: 0.482 };
  const stair1Right = { x: 0.562, y: 0.630 };

  const stair1Left = { x: 0.354, y: 0.638 };
  const stair0Left = { x: 0.452, y: 0.858 };

  while (curFloor !== to.floor) {
    if (curFloor === 2 && to.floor < 2) {
      pts.push(stair2Top, stair2Turn, stair1Right);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 0) {
      pts.push(stair1Left, stair0Left);
      curFloor = 0;
    } else if (curFloor === 0 && to.floor > 0) {
      pts.push(stair0Left, stair1Left);
      curFloor = 1;
    } else if (curFloor === 1 && to.floor === 2) {
      pts.push(stair1Right, stair2Turn, stair2Top);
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
    const dy = Math.abs(normY - (agent.y - 0.05));
    if (dx <= 0.045 && dy <= 0.08) {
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
    if ((dx <= 0.05 && dy <= 0.065) || (mdx <= 0.05 && mdy <= 0.055)) {
      const occ = occupiedSlots.get(seat.slot);
      if (occ) return { type: 'agent', agentId: occ };
      return { type: 'empty_desk', deskSlot: seat.slot };
    }
  }

  return null;
}
