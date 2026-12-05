import { describe, it, expect } from 'vitest';
import {
  SCENE_DEFINITIONS,
  SCENE_LIST,
  buildSceneNavPath,
  buildScenePath,
  hitTestScene,
  mapClientPointToSceneNorm,
} from '@/lib/canvas/scenes';

describe('Multi-scene office geometry & routing', () => {
  it('defines 3 distinct scenes (tower, studio, loft) each with 6 seats and 6 lounge spots', () => {
    expect(SCENE_LIST).toEqual(['tower', 'studio', 'loft']);
    for (const id of SCENE_LIST) {
      const def = SCENE_DEFINITIONS[id];
      expect(def.seats).toHaveLength(6);
      expect(def.loungeSpots).toHaveLength(6);
      for (const s of def.seats) {
        expect(s.seatPos.x).toBeGreaterThan(0);
        expect(s.seatPos.x).toBeLessThan(1);
        expect(s.seatPos.y).toBeGreaterThan(0);
        expect(s.seatPos.y).toBeLessThan(1);
      }
    }
  });

  it('routes tower agents via staircases across floors 2 -> 1 -> 0', () => {
    const topSeat = SCENE_DEFINITIONS.tower.seats[0];
    const groundSeat = SCENE_DEFINITIONS.tower.seats[4];
    expect(topSeat.floor).toBe(2);
    expect(groundSeat.floor).toBe(0);
    const path = buildScenePath(
      'tower',
      { pos: topSeat.seatPos, floor: topSeat.floor },
      { pos: groundSeat.seatPos, floor: groundSeat.floor }
    );
    expect(path.length).toBeGreaterThanOrEqual(4);
    expect(path[path.length - 1]).toEqual(groundSeat.seatPos);
  });

  it('routes loft agents cleanly across the isometric floor and balcony stairs', () => {
    const leftSeat = SCENE_DEFINITIONS.loft.seats[0];
    const rightSeat = SCENE_DEFINITIONS.loft.seats[5];
    const path = buildScenePath(
      'loft',
      { pos: leftSeat.seatPos, floor: 0 },
      { pos: rightSeat.seatPos, floor: 0 }
    );
    expect(path.length).toBeGreaterThanOrEqual(1);
    expect(path[path.length - 1]).toEqual(rightSeat.seatPos);

    const balconySpot = SCENE_DEFINITIONS.loft.loungeSpots[1];
    expect(balconySpot.floor).toBe(1);
    const upstairsPath = buildScenePath(
      'loft',
      { pos: leftSeat.seatPos, floor: 0 },
      { pos: balconySpot.pos, floor: 1 }
    );
    expect(upstairsPath.length).toBeGreaterThanOrEqual(4);
  });

  it('routes every office via corridor graph with stair metadata and zero disconnected nodes', () => {
    for (const id of SCENE_LIST) {
      const def = SCENE_DEFINITIONS[id];
      const nav = buildSceneNavPath(
        id,
        { pos: def.seats[0].seatPos, floor: def.seats[0].floor },
        { pos: def.seats[5].seatPos, floor: def.seats[5].floor }
      );
      expect(nav.length).toBeGreaterThanOrEqual(2);
      expect(nav[nav.length - 1].x).toBeCloseTo(def.seats[5].seatPos.x, 4);
      expect(nav[nav.length - 1].y).toBeCloseTo(def.seats[5].seatPos.y, 4);
      if (id === 'tower') {
        expect(nav.some((w) => w.isStair)).toBe(true);
      }
    }
  });

  it('hit-tests occupied agents and empty seats cleanly in every scene', () => {
    for (const id of SCENE_LIST) {
      const seats = SCENE_DEFINITIONS[id].seats;
      const agents = [
        { agentId: 'a0', deskSlot: 0 as const, x: seats[0].seatPos.x, y: seats[0].seatPos.y },
      ];
      expect(hitTestScene(seats[0].seatPos.x, seats[0].seatPos.y, id, agents)).toEqual({
        type: 'agent',
        agentId: 'a0',
      });
      expect(hitTestScene(seats[3].seatPos.x, seats[3].seatPos.y, id, agents)).toEqual({
        type: 'empty_desk',
        deskSlot: 3,
      });
    }
  });

  it('maps letterboxed client coordinates accurately to normalized 0..1 space', () => {
    const rect = { left: 0, top: 0, width: 1000, height: 500 };
    const center = mapClientPointToSceneNorm(500, 250, rect);
    expect(center?.x).toBeCloseTo(0.5, 4);
    expect(center?.y).toBeCloseTo(0.5, 4);
    // Far left outside letterbox margin -> null
    expect(mapClientPointToSceneNorm(5, 250, rect)).toBeNull();
  });
});
