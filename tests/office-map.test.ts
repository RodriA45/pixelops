import { describe, it, expect } from 'vitest';
import {
  DESK_SLOTS,
  LOUNGE_SPOTS,
  MAP_COLS,
  MAP_ROWS,
  findPathBFS,
  isWalkable,
  hitTestGrid,
  mapClientPointToGrid,
} from '@/lib/canvas/office-map';
import { createSeededOffices } from '@/lib/templates';

describe('office-map & BFS pathfinding', () => {
  it('defines 6 distinct desks with walkable chair and handoff tiles', () => {
    expect(DESK_SLOTS).toHaveLength(6);
    expect(LOUNGE_SPOTS.length).toBeGreaterThanOrEqual(6);
    for (const d of DESK_SLOTS) {
      expect(isWalkable(d.deskTile.col, d.deskTile.row)).toBe(false);
      expect(isWalkable(d.chairTile.col, d.chairTile.row)).toBe(true);
      expect(isWalkable(d.handoffTile.col, d.handoffTile.row)).toBe(true);
    }
    for (const spot of LOUNGE_SPOTS) {
      expect(isWalkable(spot.col, spot.row)).toBe(true);
    }
  });

  it('finds a valid walkable path from lounge to every desk chair without crossing solid tiles', () => {
    for (const d of DESK_SLOTS) {
      const path = findPathBFS(LOUNGE_SPOTS[0], d.chairTile);
      expect(path.length).toBeGreaterThan(0);
      expect(path[path.length - 1]).toEqual(d.chairTile);
      for (const step of path) {
        expect(step.col).toBeGreaterThanOrEqual(0);
        expect(step.col).toBeLessThan(MAP_COLS);
        expect(step.row).toBeGreaterThanOrEqual(0);
        expect(step.row).toBeLessThan(MAP_ROWS);
        expect(isWalkable(step.col, step.row)).toBe(true);
      }
    }
  });

  it('handles identical start/goal and solid goal tile by targeting nearest walkable neighbor', () => {
    const p = LOUNGE_SPOTS[0];
    expect(findPathBFS(p, p)).toEqual([]);

    const solidDesk = DESK_SLOTS[0].deskTile;
    const toDesk = findPathBFS(LOUNGE_SPOTS[0], solidDesk);
    expect(toDesk.length).toBeGreaterThan(0);
    expect(isWalkable(toDesk[toDesk.length - 1].col, toDesk[toDesk.length - 1].row)).toBe(true);
  });

  it('hit-tests occupied agents and empty desk slots accurately', () => {
    const [dev] = createSeededOffices('es');
    const agentPositions = dev.agents.map((a) => ({
      agentId: a.id,
      deskSlot: a.deskSlot,
      col: DESK_SLOTS[a.deskSlot].chairTile.col,
      row: DESK_SLOTS[a.deskSlot].chairTile.row,
    }));

    const hitAgent = hitTestGrid(
      DESK_SLOTS[0].chairTile.col,
      DESK_SLOTS[0].chairTile.row,
      agentPositions
    );
    expect(hitAgent).toEqual({ type: 'agent', agentId: dev.agents[0].id });

    const hitEmptyDesk = hitTestGrid(
      DESK_SLOTS[3].deskTile.col,
      DESK_SLOTS[3].deskTile.row,
      agentPositions
    );
    expect(hitEmptyDesk).toEqual({ type: 'empty_desk', deskSlot: 3 });
  });

  it('maps client coordinates accurately under object-contain horizontal letterboxing', () => {
    // 900x400 box holding a 3:2 canvas -> content is 600x400 centered at x=[150..750]
    const rect = { left: 0, top: 0, width: 900, height: 400 };
    // Inside left letterbox margin -> null
    expect(mapClientPointToGrid(50, 200, rect)).toBeNull();
    // Inside right letterbox margin -> null
    expect(mapClientPointToGrid(850, 200, rect)).toBeNull();
    // Exact center of content (450, 200) -> center of 24x16 grid (12, 8)
    const center = mapClientPointToGrid(450, 200, rect);
    expect(center?.col).toBeCloseTo(12, 5);
    expect(center?.row).toBeCloseTo(8, 5);
    // Left edge of content (150, 0) -> (0, 0)
    const topLeft = mapClientPointToGrid(150, 0, rect);
    expect(topLeft?.col).toBeCloseTo(0, 5);
    expect(topLeft?.row).toBeCloseTo(0, 5);
  });
});
