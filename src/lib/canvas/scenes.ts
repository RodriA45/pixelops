import type { DeskSlot, SceneId } from '@/lib/types';
import type { CanvasHitTarget, RectLike } from '@/lib/canvas/office-map';
import {
  ISO_SCENE_DESKS,
  getDeskAnchors,
  isoToNorm,
} from '@/lib/canvas/iso-diorama';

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

function buildSeatsFromIso(sceneId: SceneId): SceneSeat[] {
  return ISO_SCENE_DESKS[sceneId].map((desk) => {
    const a = getDeskAnchors(desk);
    return {
      slot: desk.slot,
      seatPos: isoToNorm(a.seat.gx, a.seat.gy, a.seat.gz, SCENE_WIDTH, SCENE_HEIGHT),
      handoffPos: isoToNorm(a.handoff.gx, a.handoff.gy, a.handoff.gz, SCENE_WIDTH, SCENE_HEIGHT),
      monitorPos: isoToNorm(a.monitor.gx, a.monitor.gy, a.monitor.gz, SCENE_WIDTH, SCENE_HEIGHT),
      facing: a.facing,
      floor: desk.floor,
    };
  });
}

export const SCENE_DEFINITIONS: Record<SceneId, SceneDefinition> = {
  // TORRE: Faithful 2-level isometric mezzanine tech HQ (matching approved mockup)
  tower: {
    id: 'tower',
    imageUrl: '',
    standHeightPx: 102,
    seatedHeightPx: 86,
    monitorGlowColor: 'rgba(56, 189, 248, 0.45)',
    seats: buildSeatsFromIso('tower'),
    loungeSpots: [
      // Right in front of wooden door (where Mateo stands in mockup!)
      { pos: isoToNorm(6.5, 6.2, 0), facing: 'right', floor: 0, activity: 'relax' },
      // Near whiteboard & desk 3 (where Valen stands/works!)
      { pos: isoToNorm(8.8, 5.2, 0), facing: 'left', floor: 0, activity: 'board' },
      // Mezzanine corridor overlook
      { pos: isoToNorm(6.2, 4.1, 4.2), facing: 'left', floor: 1, activity: 'relax' },
      // Conference lounge front
      { pos: isoToNorm(3.6, 9.5, 0), facing: 'right', floor: 0, activity: 'coffee' },
      // Right whiteboard spot
      { pos: isoToNorm(10.4, 5.4, 0), facing: 'left', floor: 0, activity: 'board' },
      // Mezzanine left overlook
      { pos: isoToNorm(3.8, 4.4, 4.2), facing: 'right', floor: 1, activity: 'relax' },
    ],
  },

  // ESTUDIO: Cohesive single-floor isometric creative studio
  studio: {
    id: 'studio',
    imageUrl: '',
    standHeightPx: 106,
    seatedHeightPx: 90,
    monitorGlowColor: 'rgba(14, 165, 233, 0.42)',
    seats: buildSeatsFromIso('studio'),
    loungeSpots: [
      { pos: isoToNorm(1.75, 8.6, 0), facing: 'right', floor: 0, activity: 'coffee' },
      { pos: isoToNorm(7.4, 4.7, 0), facing: 'left', floor: 0, activity: 'board' },
      { pos: isoToNorm(9.9, 4.3, 0), facing: 'left', floor: 0, activity: 'relax' },
      { pos: isoToNorm(4.2, 4.7, 0), facing: 'right', floor: 0, activity: 'relax' },
      { pos: isoToNorm(6.4, 9.6, 0), facing: 'left', floor: 0, activity: 'relax' },
      { pos: isoToNorm(9.5, 9.2, 0), facing: 'left', floor: 0, activity: 'board' },
    ],
  },

  // LOFT: Cohesive modern industrial isometric loft with mezzanine balcony
  loft: {
    id: 'loft',
    imageUrl: '',
    standHeightPx: 104,
    seatedHeightPx: 88,
    monitorGlowColor: 'rgba(251, 191, 36, 0.40)',
    seats: buildSeatsFromIso('loft'),
    loungeSpots: [
      { pos: isoToNorm(6.6, 4.8, 0), facing: 'right', floor: 0, activity: 'board' },
      { pos: isoToNorm(9.6, 2.8, 3.6), facing: 'left', floor: 1, activity: 'relax' },
      { pos: isoToNorm(3.6, 8.8, 0), facing: 'right', floor: 0, activity: 'coffee' },
      { pos: isoToNorm(7.5, 9.3, 0), facing: 'left', floor: 0, activity: 'relax' },
      { pos: isoToNorm(1.8, 9.2, 0), facing: 'right', floor: 0, activity: 'coffee' },
      { pos: isoToNorm(8.4, 3.2, 3.6), facing: 'right', floor: 1, activity: 'relax' },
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
    // Right-side staircase connects Mezzanine (floor 1, gz=4.2) <-> Ground (floor 0, gz=0)
    const stairTop = isoToNorm(8.9, 1.5, 4.2);
    const stairMid = isoToNorm(8.9, 3.0, 2.1);
    const stairBot = isoToNorm(8.9, 4.8, 0);

    if (from.floor === 1 && to.floor === 0) {
      pts.push(isoToNorm(7.8, 2.5, 4.2), stairTop, stairMid, stairBot, to.pos);
      return pts;
    }
    if (from.floor === 0 && to.floor === 1) {
      pts.push(stairBot, stairMid, stairTop, isoToNorm(7.8, 2.5, 4.2), to.pos);
      return pts;
    }
    pts.push(to.pos);
    return pts;
  }

  if (sceneId === 'loft') {
    const pts: NormPoint[] = [];
    const stairTop = isoToNorm(6.5, 1.0, 3.6);
    const stairMid = isoToNorm(6.5, 2.4, 1.8);
    const stairBot = isoToNorm(6.5, 4.2, 0);

    if (from.floor === 1 && to.floor === 0) {
      pts.push(stairTop, stairMid, stairBot, to.pos);
      return pts;
    }
    if (from.floor === 0 && to.floor === 1) {
      pts.push(stairBot, stairMid, stairTop, to.pos);
      return pts;
    }
    // Walk via central studio walkway
    const walkway = isoToNorm(6.3, 4.8, 0);
    if (dist > 0.25) {
      pts.push(walkway);
    }
    pts.push(to.pos);
    return pts;
  }

  // `studio`: walk via central open aisle between desk rows
  const aisleMid = isoToNorm(5.8, 4.8, 0);
  const pts: NormPoint[] = [];
  if (dist > 0.24) {
    pts.push(aisleMid);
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
    if ((dx <= 0.05 && dy <= 0.06) || (mdx <= 0.05 && mdy <= 0.055)) {
      const occ = occupiedSlots.get(seat.slot);
      if (occ) return { type: 'agent', agentId: occ };
      return { type: 'empty_desk', deskSlot: seat.slot };
    }
  }

  return null;
}
