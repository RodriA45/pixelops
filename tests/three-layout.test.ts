import { describe, it, expect } from 'vitest';
import {
  CAMERA_PRESETS,
  DESKS_3D,
  LOUNGE_SPOTS_3D,
  findPath3D,
  getConduitPathForDesk,
} from '@/lib/three/layout';

describe('3D Office World Layout & Corridor Pathfinding', () => {
  it('defines 6 desks, 6 lounge spots, and 4 camera presets', () => {
    expect(DESKS_3D).toHaveLength(6);
    expect(LOUNGE_SPOTS_3D).toHaveLength(6);
    expect(Object.keys(CAMERA_PRESETS)).toEqual([
      'overview',
      'engineering',
      'executive',
      'lounge',
    ]);
  });

  it('finds obstacle-free corridor paths from lounge to every desk', () => {
    const start = LOUNGE_SPOTS_3D[1].pos; // coffee bar
    for (const desk of DESKS_3D) {
      const path = findPath3D(start, desk.seatPos);
      expect(path.length).toBeGreaterThanOrEqual(2);
      const last = path[path.length - 1];
      expect(last.x).toBeCloseTo(desk.seatPos.x, 4);
      expect(last.z).toBeCloseTo(desk.seatPos.z, 4);
    }
  });

  it('builds floor data conduits from command hub to every desk slot', () => {
    for (const desk of DESKS_3D) {
      const pts = getConduitPathForDesk(desk.slot);
      expect(pts.length).toBe(4);
      expect(pts[pts.length - 1].x).toBeCloseTo(desk.deskPos.x, 4);
      expect(pts[pts.length - 1].z).toBeCloseTo(desk.deskPos.z, 4);
    }
  });
});
