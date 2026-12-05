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
  // TORRE: User-approved 3-story isometric cutaway tech HQ (public/scenes/tower.png)
  tower: {
    id: 'tower',
    imageUrl: '/scenes/tower.png',
    standHeightPx: 74,
    seatedHeightPx: 62,
    monitorGlowColor: 'rgba(56, 189, 248, 0.50)',
    seats: [
      // Floor 2 (Top Deck)
      {
        slot: 0,
        seatPos: { x: 0.362, y: 0.376 },
        handoffPos: { x: 0.425, y: 0.365 },
        monitorPos: { x: 0.378, y: 0.324 },
        facing: 'right',
        floor: 2,
      },
      {
        slot: 1,
        seatPos: { x: 0.514, y: 0.282 },
        handoffPos: { x: 0.555, y: 0.285 },
        monitorPos: { x: 0.486, y: 0.232 },
        facing: 'left',
        floor: 2,
      },
      // Floor 1 (Middle Deck)
      {
        slot: 2,
        seatPos: { x: 0.600, y: 0.488 },
        handoffPos: { x: 0.578, y: 0.455 },
        monitorPos: { x: 0.618, y: 0.435 },
        facing: 'right',
        floor: 1,
      },
      {
        slot: 3,
        seatPos: { x: 0.492, y: 0.580 },
        handoffPos: { x: 0.545, y: 0.560 },
        monitorPos: { x: 0.516, y: 0.525 },
        facing: 'right',
        floor: 1,
      },
      // Floor 0 (Ground Deck)
      {
        slot: 4,
        seatPos: { x: 0.618, y: 0.785 },
        handoffPos: { x: 0.585, y: 0.785 },
        monitorPos: { x: 0.640, y: 0.730 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.506, y: 0.884 },
        handoffPos: { x: 0.555, y: 0.855 },
        monitorPos: { x: 0.528, y: 0.822 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.565, y: 0.438 }, facing: 'right', floor: 1, activity: 'relax' },
      { pos: { x: 0.665, y: 0.415 }, facing: 'left', floor: 1, activity: 'board' },
      { pos: { x: 0.452, y: 0.342 }, facing: 'right', floor: 2, activity: 'relax' },
      { pos: { x: 0.565, y: 0.715 }, facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.440, y: 0.785 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.365, y: 0.515 }, facing: 'right', floor: 1, activity: 'relax' },
    ],
  },

  // ESTUDIO: User-approved sunlit warm-wood isometric studio (public/scenes/studio.png)
  studio: {
    id: 'studio',
    imageUrl: '/scenes/studio.png',
    standHeightPx: 102,
    seatedHeightPx: 86,
    monitorGlowColor: 'rgba(14, 165, 233, 0.46)',
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.640, y: 0.555 },
        handoffPos: { x: 0.595, y: 0.595 },
        monitorPos: { x: 0.602, y: 0.438 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.708, y: 0.502 },
        handoffPos: { x: 0.718, y: 0.560 },
        monitorPos: { x: 0.668, y: 0.392 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.538, y: 0.422 },
        handoffPos: { x: 0.495, y: 0.485 },
        monitorPos: { x: 0.578, y: 0.418 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.512, y: 0.862 },
        handoffPos: { x: 0.555, y: 0.850 },
        monitorPos: { x: 0.468, y: 0.742 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.575, y: 0.822 },
        handoffPos: { x: 0.645, y: 0.790 },
        monitorPos: { x: 0.605, y: 0.708 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.492, y: 0.658 },
        handoffPos: { x: 0.525, y: 0.605 },
        monitorPos: { x: 0.530, y: 0.652 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.425, y: 0.665 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.695, y: 0.620 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.490, y: 0.545 }, facing: 'left', floor: 0, activity: 'board' },
      { pos: { x: 0.805, y: 0.605 }, facing: 'left', floor: 0, activity: 'relax' },
      { pos: { x: 0.515, y: 0.375 }, facing: 'right', floor: 0, activity: 'board' },
      { pos: { x: 0.265, y: 0.540 }, facing: 'right', floor: 0, activity: 'board' },
    ],
  },

  // LOFT: User-approved industrial brick loft with mezzanine lounge & arcade (public/scenes/loft.png)
  loft: {
    id: 'loft',
    imageUrl: '/scenes/loft.png',
    standHeightPx: 92,
    seatedHeightPx: 78,
    monitorGlowColor: 'rgba(251, 191, 36, 0.46)',
    seats: [
      {
        slot: 0,
        seatPos: { x: 0.312, y: 0.598 },
        handoffPos: { x: 0.365, y: 0.610 },
        monitorPos: { x: 0.342, y: 0.518 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 1,
        seatPos: { x: 0.368, y: 0.768 },
        handoffPos: { x: 0.415, y: 0.765 },
        monitorPos: { x: 0.335, y: 0.680 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 2,
        seatPos: { x: 0.428, y: 0.720 },
        handoffPos: { x: 0.468, y: 0.710 },
        monitorPos: { x: 0.398, y: 0.630 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 3,
        seatPos: { x: 0.520, y: 0.875 },
        handoffPos: { x: 0.568, y: 0.855 },
        monitorPos: { x: 0.488, y: 0.788 },
        facing: 'left',
        floor: 0,
      },
      {
        slot: 4,
        seatPos: { x: 0.580, y: 0.735 },
        handoffPos: { x: 0.555, y: 0.670 },
        monitorPos: { x: 0.615, y: 0.648 },
        facing: 'right',
        floor: 0,
      },
      {
        slot: 5,
        seatPos: { x: 0.640, y: 0.782 },
        handoffPos: { x: 0.695, y: 0.775 },
        monitorPos: { x: 0.675, y: 0.692 },
        facing: 'right',
        floor: 0,
      },
    ],
    loungeSpots: [
      { pos: { x: 0.535, y: 0.645 }, facing: 'right', floor: 0, activity: 'relax' },
      { pos: { x: 0.525, y: 0.362 }, facing: 'left', floor: 1, activity: 'relax' },
      { pos: { x: 0.768, y: 0.665 }, facing: 'right', floor: 0, activity: 'coffee' },
      { pos: { x: 0.265, y: 0.635 }, facing: 'left', floor: 0, activity: 'board' },
      { pos: { x: 0.445, y: 0.345 }, facing: 'right', floor: 1, activity: 'relax' },
      { pos: { x: 0.695, y: 0.835 }, facing: 'left', floor: 0, activity: 'relax' },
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

  if (sceneId === 'tower') {
    const pts: NormPoint[] = [];
    let curFloor = from.floor;
    // Right open stairs (Floor 2 <-> Floor 1)
    const stair2Top = { x: 0.602, y: 0.258 };
    const stair2Mid = { x: 0.630, y: 0.312 };
    const stair1Right = { x: 0.656, y: 0.362 };
    // Center stairs behind glass lounge (Floor 1 <-> Floor 0)
    const stair1Center = { x: 0.516, y: 0.665 };
    const stair0Center = { x: 0.546, y: 0.745 };

    while (curFloor !== to.floor) {
      if (curFloor === 2 && to.floor < 2) {
        pts.push(stair2Top, stair2Mid, stair1Right);
        curFloor = 1;
      } else if (curFloor === 1 && to.floor === 0) {
        pts.push(stair1Center, stair0Center);
        curFloor = 0;
      } else if (curFloor === 0 && to.floor > 0) {
        pts.push(stair0Center, stair1Center);
        curFloor = 1;
      } else if (curFloor === 1 && to.floor === 2) {
        pts.push(stair1Right, stair2Mid, stair2Top);
        curFloor = 2;
      }
    }
    pts.push(to.pos);
    return pts;
  }

  if (sceneId === 'loft') {
    const pts: NormPoint[] = [];
    const stairTop = { x: 0.608, y: 0.365 };
    const stairMid = { x: 0.658, y: 0.475 };
    const stairBot = { x: 0.708, y: 0.585 };

    if (from.floor === 1 && to.floor === 0) {
      pts.push(stairTop, stairMid, stairBot, to.pos);
      return pts;
    }
    if (from.floor === 0 && to.floor === 1) {
      pts.push(stairBot, stairMid, stairTop, to.pos);
      return pts;
    }
    if (dist > 0.26) {
      pts.push({ x: 0.535, y: 0.655 });
    }
    pts.push(to.pos);
    return pts;
  }

  // `studio`: route through central sunlit walkway between desk islands
  const pts: NormPoint[] = [];
  if (dist > 0.25) {
    pts.push({ x: 0.545, y: 0.585 });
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
