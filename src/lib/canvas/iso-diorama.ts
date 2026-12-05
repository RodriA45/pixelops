import type { AgentStatus, DeskSlot, SceneId } from '@/lib/types';

export interface IsoProjector {
  originX: number;
  originY: number;
  tileW: number;
  tileH: number;
  unitZ: number;
}

export interface ScreenPt {
  x: number;
  y: number;
}

export interface LiveBoardAgent {
  name: string;
  role: string;
  status: AgentStatus;
}

export interface LiveDeskState {
  occupied: boolean;
  status: AgentStatus;
  hovered: boolean;
}

export interface IsoRenderContext {
  sceneId: SceneId;
  elapsed: number;
  missionTitle: string;
  agents: LiveBoardAgent[];
  desks: Map<DeskSlot, LiveDeskState>;
}

export interface IsoDeskSpec {
  slot: DeskSlot;
  gx: number;
  gy: number;
  gz: number;
  floor: number;
  /** 'nw' = chair on +gy facing -gy; 'ne' = chair on +gx facing -gx; 'se' = chair on -gy facing +gy; 'sw' = chair on -gx facing +gx */
  orientation: 'nw' | 'ne' | 'se' | 'sw';
  dualMonitor?: boolean;
}

export const ISO_PROJ: IsoProjector = {
  originX: 604,
  originY: 238,
  tileW: 48,
  tileH: 24,
  unitZ: 25.5,
};

export function isoToScreen(gx: number, gy: number, gz = 0, p: IsoProjector = ISO_PROJ): ScreenPt {
  return {
    x: p.originX + (gx - gy) * p.tileW,
    y: p.originY + (gx + gy) * p.tileH - gz * p.unitZ,
  };
}

export function isoToNorm(gx: number, gy: number, gz = 0, w = 1264, h = 848): { x: number; y: number } {
  const s = isoToScreen(gx, gy, gz);
  return { x: s.x / w, y: s.y / h };
}

// ============================================================================
// Scene Isometric Desk & Lounge Definitions (Exact Match Across All 3 Scenes)
// ============================================================================

export const ISO_SCENE_DESKS: Record<SceneId, IsoDeskSpec[]> = {
  // TORRE: Faithful 2-level mezzanine tech HQ matching approved mockup
  tower: [
    // Mezzanine (Floor 1, gz = 4.2) — 3 workstations
    { slot: 0, gx: 2.3, gy: 3.1, gz: 4.2, floor: 1, orientation: 'ne', dualMonitor: true },
    { slot: 1, gx: 4.9, gy: 2.2, gz: 4.2, floor: 1, orientation: 'ne', dualMonitor: true },
    { slot: 2, gx: 6.9, gy: 1.5, gz: 4.2, floor: 1, orientation: 'nw', dualMonitor: false },
    // Ground floor (Floor 0, gz = 0) — 3 workstations
    { slot: 3, gx: 10.1, gy: 3.2, gz: 0, floor: 0, orientation: 'nw', dualMonitor: false },
    { slot: 4, gx: 8.6, gy: 7.1, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 5, gx: 5.5, gy: 8.5, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
  ],
  // ESTUDIO: Cohesive single-floor open creative studio (6 oak workstations in 2 neat clusters)
  studio: [
    { slot: 0, gx: 2.6, gy: 2.4, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 1, gx: 5.4, gy: 2.4, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 2, gx: 8.2, gy: 2.4, gz: 0, floor: 0, orientation: 'nw', dualMonitor: true },
    { slot: 3, gx: 2.6, gy: 6.8, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 4, gx: 5.4, gy: 6.8, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 5, gx: 8.2, gy: 6.8, gz: 0, floor: 0, orientation: 'nw', dualMonitor: true },
  ],
  // LOFT: Cohesive industrial architectural loft with brick accent wall, pendant lamps & corner lounge deck
  loft: [
    { slot: 0, gx: 2.2, gy: 3.0, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 1, gx: 4.7, gy: 3.0, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 2, gx: 2.2, gy: 6.4, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 3, gx: 4.7, gy: 6.4, gz: 0, floor: 0, orientation: 'ne', dualMonitor: true },
    { slot: 4, gx: 7.9, gy: 6.8, gz: 0, floor: 0, orientation: 'nw', dualMonitor: true },
    { slot: 5, gx: 9.8, gy: 8.2, gz: 0, floor: 0, orientation: 'nw', dualMonitor: false },
  ],
};

/** Computes exact seat anchor (feet/chair center) and handoff stand spot in iso grid coords */
export function getDeskAnchors(desk: IsoDeskSpec): {
  seat: { gx: number; gy: number; gz: number };
  handoff: { gx: number; gy: number; gz: number };
  monitor: { gx: number; gy: number; gz: number };
  facing: 'left' | 'right';
} {
  if (desk.orientation === 'ne') {
    // Desk runs along gy, monitor on -gx side, agent sits on +gx facing left-up
    return {
      seat: { gx: desk.gx + 0.65, gy: desk.gy + 0.2, gz: desk.gz },
      handoff: { gx: desk.gx + 1.45, gy: desk.gy + 0.45, gz: desk.gz },
      monitor: { gx: desk.gx - 0.1, gy: desk.gy, gz: desk.gz + 1.35 },
      facing: 'left',
    };
  }
  // 'nw': Desk runs along gx, monitor on -gy side, agent sits on +gy facing right-up
  return {
    seat: { gx: desk.gx + 0.2, gy: desk.gy + 0.68, gz: desk.gz },
    handoff: { gx: desk.gx + 0.45, gy: desk.gy + 1.5, gz: desk.gz },
    monitor: { gx: desk.gx, gy: desk.gy - 0.1, gz: desk.gz + 1.35 },
    facing: 'right',
  };
}

// ============================================================================
// Crisp Isometric Drawing Primitives
// ============================================================================

const INK = '#1a202c';

function poly(
  ctx: CanvasRenderingContext2D,
  pts: ScreenPt[],
  fill: string,
  stroke?: string,
  lineWidth = 1.4
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  stroke: string | undefined = INK,
  lw = 1.3
): void {
  const p000 = isoToScreen(x, y, z);
  const p100 = isoToScreen(x + dx, y, z);
  const p110 = isoToScreen(x + dx, y + dy, z);
  const p010 = isoToScreen(x, y + dy, z);

  const p001 = isoToScreen(x, y, z + dz);
  const p101 = isoToScreen(x + dx, y, z + dz);
  const p111 = isoToScreen(x + dx, y + dy, z + dz);
  const p011 = isoToScreen(x, y + dy, z + dz);

  // Left visible face (+y side: p010, p110, p111, p011)
  poly(ctx, [p010, p110, p111, p011], leftCol, stroke, lw);
  // Right visible face (+x side: p100, p110, p111, p101)
  poly(ctx, [p100, p110, p111, p101], rightCol, stroke, lw);
  // Top face
  poly(ctx, [p001, p101, p111, p011], topCol, stroke, lw);
}

function drawFloorSlab(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  thickness: number,
  floorCol: string,
  gridCol: string,
  edgeLeft: string,
  edgeRight: string
): void {
  // Base slab
  drawIsoBox(ctx, x0, y0, z - thickness, x1 - x0, y1 - y0, thickness, floorCol, edgeLeft, edgeRight, INK, 1.6);

  // Subtle isometric tile lines
  ctx.save();
  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 1;
  for (let gx = Math.ceil(x0); gx < x1; gx++) {
    const a = isoToScreen(gx, y0, z);
    const b = isoToScreen(gx, y1, z);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let gy = Math.ceil(y0); gy < y1; gy++) {
    const a = isoToScreen(x0, gy, z);
    const b = isoToScreen(x1, gy, z);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWindowOnLeftWall(
  ctx: CanvasRenderingContext2D,
  gx: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  panesY = 3
): void {
  const tl = isoToScreen(gx + 0.02, y1, z1);
  const tr = isoToScreen(gx + 0.02, y0, z1);
  const br = isoToScreen(gx + 0.02, y0, z0);
  const bl = isoToScreen(gx + 0.02, y1, z0);

  // Sky gradient glass
  const grad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
  grad.addColorStop(0, '#bae6fd');
  grad.addColorStop(0.55, '#7dd3fc');
  grad.addColorStop(1, '#38bdf8');
  poly(ctx, [tl, tr, br, bl], grad as unknown as string, '#2c3648', 2);

  // Diagonal light sheen
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.beginPath();
  ctx.moveTo(tl.x + 12, tl.y);
  ctx.lineTo(tl.x + 30, tl.y);
  ctx.lineTo(bl.x - 10, bl.y);
  ctx.lineTo(bl.x - 28, bl.y);
  ctx.closePath();
  ctx.fill();

  // Horizontal sill bar & vertical mullions
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  const zm = (z0 + z1) * 0.52;
  const ml = isoToScreen(gx + 0.02, y1, zm);
  const mr = isoToScreen(gx + 0.02, y0, zm);
  ctx.beginPath();
  ctx.moveTo(ml.x, ml.y);
  ctx.lineTo(mr.x, mr.y);
  ctx.stroke();

  for (let i = 1; i < panesY; i++) {
    const yy = y0 + ((y1 - y0) * i) / panesY;
    const t = isoToScreen(gx + 0.02, yy, z1);
    const b = isoToScreen(gx + 0.02, yy, z0);
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDoorOnFrontEdge(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  gy: number,
  z0: number,
  z1: number
): void {
  // Door frame
  const f1 = isoToScreen(x0 - 0.08, gy + 0.04, z0);
  const f2 = isoToScreen(x1 + 0.08, gy + 0.04, z0);
  const f3 = isoToScreen(x1 + 0.08, gy + 0.04, z1 + 0.14);
  const f4 = isoToScreen(x0 - 0.08, gy + 0.04, z1 + 0.14);
  poly(ctx, [f1, f2, f3, f4], '#785337', INK, 1.3);

  // Door leaf
  const d1 = isoToScreen(x0, gy + 0.05, z0);
  const d2 = isoToScreen(x1, gy + 0.05, z0);
  const d3 = isoToScreen(x1, gy + 0.05, z1);
  const d4 = isoToScreen(x0, gy + 0.05, z1);
  poly(ctx, [d1, d2, d3, d4], '#b68158', INK, 1.3);

  // Brass doorknob
  const knob = isoToScreen(x1 - 0.18, gy + 0.06, z0 + (z1 - z0) * 0.48);
  ctx.beginPath();
  ctx.arc(knob.x, knob.y, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBookshelf(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number
): void {
  drawIsoBox(ctx, gx, gy, gz, 0.55, 1.15, 2.15, '#9ca6b6', '#6b7585', '#7e8898', INK, 1.3);

  // 3 recessed shelves with colorful book spines on +gx face
  const bookColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
  for (let row = 0; row < 3; row++) {
    const sz = gz + 0.32 + row * 0.62;
    const p1 = isoToScreen(gx + 0.56, gy + 0.1, sz);
    const p2 = isoToScreen(gx + 0.56, gy + 1.05, sz);
    const p3 = isoToScreen(gx + 0.56, gy + 1.05, sz + 0.45);
    const p4 = isoToScreen(gx + 0.56, gy + 0.1, sz + 0.45);
    poly(ctx, [p1, p2, p3, p4], '#39414f', INK, 1);

    for (let b = 0; b < 5; b++) {
      const by0 = gy + 0.14 + b * 0.17;
      const by1 = by0 + 0.13;
      const bh = 0.3 + ((row + b) % 3) * 0.04;
      const b1 = isoToScreen(gx + 0.57, by0, sz + 0.02);
      const b2 = isoToScreen(gx + 0.57, by1, sz + 0.02);
      const b3 = isoToScreen(gx + 0.57, by1, sz + bh);
      const b4 = isoToScreen(gx + 0.57, by0, sz + bh);
      poly(ctx, [b1, b2, b3, b4], bookColors[(row * 3 + b) % bookColors.length], INK, 0.8);
    }
  }
}

function drawPottedPlant(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number,
  scale = 1
): void {
  const base = isoToScreen(gx, gy, gz);
  // Soft shadow
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 28, 0.28)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 3, 14 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ceramic pot
  drawIsoBox(
    ctx,
    gx - 0.24 * scale,
    gy - 0.24 * scale,
    gz,
    0.48 * scale,
    0.48 * scale,
    0.65 * scale,
    '#7c5e48',
    '#b5845d',
    '#946847',
    INK,
    1.2
  );

  // Layered lush ficus leaves
  const top = isoToScreen(gx, gy, gz + 0.82 * scale);
  const leaves: Array<[number, number, number, string]> = [
    [-9, -6, 8, '#15803d'],
    [9, -5, 8, '#166534'],
    [-6, -15, 8.5, '#16a34a'],
    [6, -14, 8.5, '#22c55e'],
    [0, -22, 8, '#4ade80'],
    [0, -10, 7.5, '#16a34a'],
  ];
  for (const [ox, oy, r, col] of leaves) {
    ctx.beginPath();
    ctx.arc(top.x + ox * scale, top.y + oy * scale, r * scale, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }
  ctx.restore();
}

function drawWallClock(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number
): void {
  const c = isoToScreen(gx, gy + 0.04, gz);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(0.86, 1);
  // Outer bezel
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Face
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Live clock hands
  const now = new Date();
  const minAngle = ((now.getMinutes() + now.getSeconds() / 60) / 60) * Math.PI * 2 - Math.PI / 2;
  const hrAngle = (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2 - Math.PI / 2;

  ctx.strokeStyle = '#0f172a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hrAngle) * 5.8, Math.sin(hrAngle) * 5.8);
  ctx.stroke();

  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(minAngle) * 8.2, Math.sin(minAngle) * 8.2);
  ctx.stroke();
  ctx.restore();
}

/** Productive LIVE Mission Whiteboard rendered in true isometric perspective on the back-right wall (gy = 0) */
function drawLiveWhiteboard(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  gy: number,
  z0: number,
  z1: number,
  renderCtx: IsoRenderContext
): void {
  const tl = isoToScreen(x0, gy + 0.04, z1);
  const tr = isoToScreen(x1, gy + 0.04, z1);
  const br = isoToScreen(x1, gy + 0.04, z0);
  const bl = isoToScreen(x0, gy + 0.04, z0);

  // Frame + crisp board
  poly(ctx, [tl, tr, br, bl], '#f1f5f9', '#334155', 2.4);

  // Transform canvas into exact isometric wall plane for live mission text & step status
  const ux = tr.x - tl.x;
  const uy = tr.y - tl.y;
  const vx = bl.x - tl.x;
  const vy = bl.y - tl.y;

  ctx.save();
  ctx.transform(ux / 160, uy / 160, vx / 76, vy / 76, tl.x, tl.y);

  // Header accent strip
  ctx.fillStyle = '#0a84ff';
  ctx.fillRect(8, 8, 144, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 8px -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  const title = (renderCtx.missionTitle || 'PIXELOPS SPRINT').slice(0, 26).toUpperCase();
  ctx.fillText(title, 12, 15.5);

  // Live agent step checklist
  const list = renderCtx.agents.slice(0, 4);
  list.forEach((ag, i) => {
    const ry = 30 + i * 11;
    let dotCol = '#94a3b8';
    if (ag.status === 'working') dotCol = '#0a84ff';
    else if (ag.status === 'waiting_approval') dotCol = '#f59e0b';
    else if (ag.status === 'completed') dotCol = '#10b981';
    else if (ag.status === 'error') dotCol = '#ef4444';

    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(14, ry, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.font = '600 7.5px -apple-system, sans-serif';
    ctx.fillText(`${ag.name} · ${ag.role}`.slice(0, 24), 21, ry + 0.5);

    // Mini progress bar on right
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(118, ry - 2.5, 32, 5);
    const fillW =
      ag.status === 'completed'
        ? 32
        : ag.status === 'working'
          ? 12 + ((Math.sin(renderCtx.elapsed * 4 + i) + 1) * 8)
          : ag.status === 'waiting_approval'
            ? 24
            : 4;
    ctx.fillStyle = dotCol;
    ctx.fillRect(118, ry - 2.5, fillW, 5);
  });

  ctx.restore();
}

function drawChartBoard(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  gy: number,
  z0: number,
  z1: number,
  elapsed: number
): void {
  const tl = isoToScreen(x0, gy + 0.04, z1);
  const tr = isoToScreen(x1, gy + 0.04, z1);
  const br = isoToScreen(x1, gy + 0.04, z0);
  const bl = isoToScreen(x0, gy + 0.04, z0);

  poly(ctx, [tl, tr, br, bl], '#f8fafc', '#334155', 2);

  const ux = tr.x - tl.x;
  const uy = tr.y - tl.y;
  const vx = bl.x - tl.x;
  const vy = bl.y - tl.y;

  ctx.save();
  ctx.transform(ux / 120, uy / 120, vx / 56, vy / 56, tl.x, tl.y);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let y = 14; y <= 46; y += 10) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(110, y);
    ctx.stroke();
  }
  // Rising metrics polyline
  ctx.strokeStyle = '#0a84ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(12, 44);
  ctx.lineTo(35, 36);
  ctx.lineTo(58, 39);
  ctx.lineTo(82, 22);
  ctx.lineTo(106, 15 + Math.sin(elapsed * 1.5) * 2);
  ctx.stroke();

  ctx.strokeStyle = '#30d158';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 48);
  ctx.lineTo(42, 40);
  ctx.lineTo(74, 30);
  ctx.lineTo(106, 24);
  ctx.stroke();
  ctx.restore();
}

function drawIsoStairs(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gyStart: number,
  gyEnd: number,
  widthX: number,
  zStart: number,
  zEnd: number,
  steps = 8
): void {
  const stepDy = (gyEnd - gyStart) / steps;
  const stepDz = (zEnd - zStart) / steps;

  // Draw from back to front
  for (let i = 0; i < steps; i++) {
    const sy = gyStart + i * stepDy;
    const sz = zStart + i * stepDz;
    const topZ = Math.max(sz, sz + stepDz);
    const stepH = Math.max(0.32, Math.abs(stepDz) + 0.16);
    drawIsoBox(
      ctx,
      gx,
      Math.min(sy, sy + stepDy),
      topZ - stepH,
      widthX,
      Math.abs(stepDy) + 0.04,
      stepH,
      '#647084',
      '#475163',
      '#394252',
      INK,
      1.15
    );
  }

  // Handrails on both sides
  const railHeight = 0.95;
  for (const rx of [gx + 0.04, gx + widthX - 0.04]) {
    const a = isoToScreen(rx, gyStart, zStart + railHeight);
    const b = isoToScreen(rx, gyEnd, zEnd + railHeight);
    const aBase = isoToScreen(rx, gyStart, zStart);
    const bBase = isoToScreen(rx, gyEnd, zEnd);
    ctx.save();
    ctx.strokeStyle = '#2d3748';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(aBase.x, aBase.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(bBase.x, bBase.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSofaAndTable(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number
): void {
  // Plush blue sofa facing +gy
  drawIsoBox(ctx, gx, gy, gz, 1.8, 0.78, 0.55, '#4c83d6', '#3263ad', '#264d8a', INK, 1.3);
  // Backrest
  drawIsoBox(ctx, gx, gy, gz + 0.55, 1.8, 0.24, 0.58, '#5f96e8', '#3c71c2', '#2d5aa0', INK, 1.25);
  // Armrests
  drawIsoBox(ctx, gx, gy, gz + 0.5, 0.22, 0.78, 0.34, '#5f96e8', '#3c71c2', '#2d5aa0', INK, 1.15);
  drawIsoBox(ctx, gx + 1.58, gy, gz + 0.5, 0.22, 0.78, 0.34, '#5f96e8', '#3c71c2', '#2d5aa0', INK, 1.15);

  // Low glass coffee table in front
  const t1 = isoToScreen(gx + 0.25, gy + 1.15, gz + 0.36);
  const t2 = isoToScreen(gx + 1.55, gy + 1.15, gz + 0.36);
  const t3 = isoToScreen(gx + 1.55, gy + 1.95, gz + 0.36);
  const t4 = isoToScreen(gx + 0.25, gy + 1.95, gz + 0.36);
  // Legs
  for (const [lx, ly] of [
    [gx + 0.32, gy + 1.22],
    [gx + 1.48, gy + 1.22],
    [gx + 1.48, gy + 1.88],
    [gx + 0.32, gy + 1.88],
  ]) {
    const a = isoToScreen(lx, ly, gz);
    const b = isoToScreen(lx, ly, gz + 0.36);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  poly(ctx, [t1, t2, t3, t4], 'rgba(224, 242, 254, 0.56)', '#64748b', 1.35);
}

function drawCoffeeBar(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number
): void {
  // Warm oak espresso counter
  drawIsoBox(ctx, gx, gy, gz, 0.82, 2.3, 1.05, '#d6a477', '#a6754d', '#875c3a', INK, 1.4);
  // Espresso machine
  drawIsoBox(ctx, gx + 0.14, gy + 0.3, gz + 1.05, 0.45, 0.55, 0.55, '#cbd5e1', '#64748b', '#475569', INK, 1.2);
  // Ceramic mugs
  drawIsoBox(ctx, gx + 0.3, gy + 1.25, gz + 1.05, 0.16, 0.16, 0.18, '#f8fafc', '#e2e8f0', '#cbd5e1', INK, 0.9);
  drawIsoBox(ctx, gx + 0.3, gy + 1.55, gz + 1.05, 0.16, 0.16, 0.18, '#fde68a', '#f59e0b', '#d97706', INK, 0.9);
}

/** Draw the desk structure (oak table, legs, live monitors, keyboard, mug) */
export function drawIsoWorkstationDesk(
  ctx: CanvasRenderingContext2D,
  desk: IsoDeskSpec,
  state: LiveDeskState,
  elapsed: number
): void {
  const { gx, gy, gz, orientation } = desk;
  const isNE = orientation === 'ne';

  // Desk footprint
  const w = isNE ? 0.95 : 1.75;
  const d = isNE ? 1.75 : 0.95;
  const x0 = gx - w * 0.5;
  const y0 = gy - d * 0.5;

  // Soft floor shadow
  const sh1 = isoToScreen(x0 - 0.08, y0 - 0.08, gz);
  const sh2 = isoToScreen(x0 + w + 0.12, y0 - 0.08, gz);
  const sh3 = isoToScreen(x0 + w + 0.12, y0 + d + 0.12, gz);
  const sh4 = isoToScreen(x0 - 0.08, y0 + d + 0.12, gz);
  poly(ctx, [sh1, sh2, sh3, sh4], 'rgba(10, 15, 28, 0.26)');

  // 4 slender dark metal legs
  const legPts: Array<[number, number]> = [
    [x0 + 0.08, y0 + 0.08],
    [x0 + w - 0.08, y0 + 0.08],
    [x0 + w - 0.08, y0 + d - 0.08],
    [x0 + 0.08, y0 + d - 0.08],
  ];
  ctx.save();
  ctx.strokeStyle = '#252e3d';
  ctx.lineWidth = 2.6;
  for (const [lx, ly] of legPts) {
    const bot = isoToScreen(lx, ly, gz);
    const top = isoToScreen(lx, ly, gz + 0.88);
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  ctx.restore();

  // Warm oak tabletop (highlighted softly when empty & hovered)
  const topCol = state.hovered && !state.occupied ? '#e5b889' : '#d29c6e';
  const leftCol = '#aa764c';
  const rightCol = '#8c5e3a';
  drawIsoBox(ctx, x0, y0, gz + 0.86, w, d, 0.14, topCol, leftCol, rightCol, INK, 1.35);

  // Subtle privacy partition behind desk on back side
  if (isNE) {
    drawIsoBox(ctx, x0, y0 + 0.06, gz + 1.0, 0.07, d - 0.12, 0.56, '#94a3b8', '#64748b', '#475569', INK, 1.1);
  } else {
    drawIsoBox(ctx, x0 + 0.06, y0, gz + 1.0, w - 0.12, 0.07, 0.56, '#94a3b8', '#64748b', '#475569', INK, 1.1);
  }

  // Live Monitor(s) with productive screen glow
  const screenColor =
    state.status === 'working'
      ? '#0284c7'
      : state.status === 'waiting_approval'
        ? '#d97706'
        : state.status === 'completed'
          ? '#16a34a'
          : state.status === 'error'
            ? '#dc2626'
            : '#1e293b';

  const drawMonitor = (mx: number, my: number) => {
    const mw = isNE ? 0.1 : 0.62;
    const md = isNE ? 0.62 : 0.1;
    // Stand
    drawIsoBox(ctx, mx - 0.06, my - 0.06, gz + 1.0, 0.14, 0.14, 0.24, '#475569', '#334155', '#1e293b', INK, 0.9);
    // Bezel
    drawIsoBox(ctx, mx - mw / 2, my - md / 2, gz + 1.22, mw, md, 0.52, '#334155', '#1e293b', '#0f172a', INK, 1.1);

    // Active screen face (on +gx for NE, +gy for NW)
    const p1 = isNE
      ? isoToScreen(mx + mw / 2 + 0.01, my - md * 0.42, gz + 1.27)
      : isoToScreen(mx - mw * 0.42, my + md / 2 + 0.01, gz + 1.27);
    const p2 = isNE
      ? isoToScreen(mx + mw / 2 + 0.01, my + md * 0.42, gz + 1.27)
      : isoToScreen(mx + mw * 0.42, my + md / 2 + 0.01, gz + 1.27);
    const p3 = isNE
      ? isoToScreen(mx + mw / 2 + 0.01, my + md * 0.42, gz + 1.69)
      : isoToScreen(mx + mw * 0.42, my + md / 2 + 0.01, gz + 1.69);
    const p4 = isNE
      ? isoToScreen(mx + mw / 2 + 0.01, my - md * 0.42, gz + 1.69)
      : isoToScreen(mx - mw * 0.42, my + md / 2 + 0.01, gz + 1.69);

    poly(ctx, [p1, p2, p3, p4], screenColor);

    // Scrolling code/data lines when working!
    if (state.status === 'working') {
      const pulse = 0.65 + 0.35 * Math.sin(elapsed * 6);
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${pulse})`;
      ctx.lineWidth = 1.3;
      for (let ln = 0; ln < 3; ln++) {
        const t = 0.25 + ln * 0.25;
        const lx1 = p4.x + (p1.x - p4.x) * t;
        const ly1 = p4.y + (p1.y - p4.y) * t;
        const frac = 0.35 + ((Math.sin(elapsed * 5 + ln * 2.1) + 1) * 0.28);
        const lx2 = lx1 + (p3.x - p4.x) * frac;
        const ly2 = ly1 + (p3.y - p4.y) * frac;
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  if (desk.dualMonitor) {
    if (isNE) {
      drawMonitor(x0 + 0.24, y0 + 0.48);
      drawMonitor(x0 + 0.24, y0 + 1.24);
    } else {
      drawMonitor(x0 + 0.48, y0 + 0.24);
      drawMonitor(x0 + 1.24, y0 + 0.24);
    }
  } else {
    drawMonitor(x0 + (isNE ? 0.26 : w * 0.5), y0 + (isNE ? d * 0.5 : 0.26));
  }

  // Keyboard & coffee cup on desk
  if (isNE) {
    drawIsoBox(ctx, x0 + 0.56, y0 + 0.6, gz + 1.0, 0.22, 0.56, 0.04, '#334155', '#1e293b', '#0f172a', INK, 0.7);
    drawIsoBox(ctx, x0 + 0.58, y0 + 1.38, gz + 1.0, 0.14, 0.14, 0.16, '#f8fafc', '#e2e8f0', '#cbd5e1', INK, 0.75);
  } else {
    drawIsoBox(ctx, x0 + 0.6, y0 + 0.56, gz + 1.0, 0.56, 0.22, 0.04, '#334155', '#1e293b', '#0f172a', INK, 0.7);
    drawIsoBox(ctx, x0 + 1.38, y0 + 0.58, gz + 1.0, 0.14, 0.14, 0.16, '#f8fafc', '#e2e8f0', '#cbd5e1', INK, 0.75);
  }
}

/** Draw the ergonomic swivel chair at the workstation seat */
export function drawIsoSwivelChair(
  ctx: CanvasRenderingContext2D,
  desk: IsoDeskSpec
): void {
  const { seat } = getDeskAnchors(desk);
  const base = isoToScreen(seat.gx, seat.gy, seat.gz);

  ctx.save();
  // Star caster base
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.2;
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x + Math.cos(ang) * 11, base.y + Math.sin(ang) * 5.5);
    ctx.stroke();
  }
  // Pneumatic stem
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(base.x, base.y - 10);
  ctx.stroke();
  ctx.restore();

  // Seat cushion
  drawIsoBox(
    ctx,
    seat.gx - 0.28,
    seat.gy - 0.28,
    seat.gz + 0.42,
    0.56,
    0.56,
    0.14,
    '#3b4659',
    '#273040',
    '#1f2735',
    INK,
    1.1
  );

  // Backrest behind occupant
  if (desk.orientation === 'ne') {
    drawIsoBox(
      ctx,
      seat.gx + 0.2,
      seat.gy - 0.26,
      seat.gz + 0.54,
      0.12,
      0.52,
      0.72,
      '#475569',
      '#2c3648',
      '#1e2636',
      INK,
      1.1
    );
  } else {
    drawIsoBox(
      ctx,
      seat.gx - 0.26,
      seat.gy + 0.2,
      seat.gz + 0.54,
      0.52,
      0.12,
      0.72,
      '#475569',
      '#2c3648',
      '#1e2636',
      INK,
      1.1
    );
  }
}

// ============================================================================
// Scene-Specific Static + Live Layer Renderers
// ============================================================================

export function renderIsoBackdrop(
  ctx: CanvasRenderingContext2D,
  renderCtx: IsoRenderContext
): void {
  const { sceneId, elapsed } = renderCtx;

  // Soft elliptical ambient drop shadow beneath the entire floating architectural diorama
  ctx.save();
  const shadowCenter = isoToScreen(6, 5.8, -0.5);
  const grad = ctx.createRadialGradient(
    shadowCenter.x,
    shadowCenter.y + 18,
    60,
    shadowCenter.x,
    shadowCenter.y + 18,
    490
  );
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.42)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(shadowCenter.x, shadowCenter.y + 18, 495, 240, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (sceneId === 'tower') {
    renderTowerBaseArchitecture(ctx, renderCtx);
  } else if (sceneId === 'studio') {
    renderStudioBaseArchitecture(ctx, renderCtx);
  } else {
    renderLoftBaseArchitecture(ctx, renderCtx, elapsed);
  }
}

/** TORRE — Exact 2-level mezzanine tech HQ matching media_1796448418136_9c6facaa.jpg */
function renderTowerBaseArchitecture(
  ctx: CanvasRenderingContext2D,
  renderCtx: IsoRenderContext
): void {
  const wallH = 8.4;

  // Back-left wall (gx = 0, gy = 0..11) — crisp architectural light cool-gray
  drawIsoBox(ctx, -0.32, -0.32, 0, 0.32, 11.32, wallH, '#eef2f7', '#dce2ec', '#cdd5e3', INK, 1.6);
  // Back-right wall (gy = 0, gx = 0..12)
  drawIsoBox(ctx, 0, -0.32, 0, 12.0, 0.32, wallH, '#eef2f7', '#dce2ec', '#c3ccdc', INK, 1.6);

  // Ground floor dark slate slab (gx = 0..12, gy = 0..11, z = 0)
  drawFloorSlab(ctx, 0, 0, 12, 11, 0, 0.42, '#444d5c', 'rgba(255,255,255,0.045)', '#2f3644', '#232935');

  // Back-left wall windows (upper mezzanine + lower left)
  drawWindowOnLeftWall(ctx, 0, 0.55, 2.05, 5.2, 7.6, 2);
  drawWindowOnLeftWall(ctx, 0, 2.35, 3.85, 5.2, 7.6, 2);
  drawWindowOnLeftWall(ctx, 0, 9.5, 10.75, 0.9, 3.4, 2);

  // Lower-left bookshelf & potted ficus
  drawBookshelf(ctx, 0.08, 8.2, 0);
  drawPottedPlant(ctx, 1.15, 10.25, 0, 1.0);

  // Glass-walled conference room under mezzanine (gx = 0.2..4.4, gy = 5.2..9.0)
  // Blue sofa + glass table inside conference room
  drawSofaAndTable(ctx, 1.35, 5.6, 0);

  // Interior partition wall under mezzanine front edge (gy = 5.2, gx = 4.6..8.4) + oak wooden door
  drawIsoBox(ctx, 4.6, 5.02, 0, 3.8, 0.24, 4.18, '#dce2ec', '#d0d8e5', '#b9c3d4', INK, 1.5);
  drawDoorOnFrontEdge(ctx, 6.05, 7.15, 5.24, 0, 3.15);

  // Transparent glass partition walls enclosing the conference room
  const drawGlassPanel = (a: ScreenPt, b: ScreenPt, c: ScreenPt, d: ScreenPt) => {
    poly(ctx, [a, b, c, d], 'rgba(148, 210, 245, 0.18)', '#475569', 1.6);
    // Diagonal reflection glint
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo((a.x + b.x) * 0.45, (a.y + b.y) * 0.45);
    ctx.lineTo((c.x + d.x) * 0.35, (c.y + d.y) * 0.35);
    ctx.stroke();
    ctx.restore();
  };
  // Right glass side of conference room (gx = 4.4, gy = 5.2..8.6)
  drawGlassPanel(
    isoToScreen(4.4, 5.2, 0),
    isoToScreen(4.4, 8.6, 0),
    isoToScreen(4.4, 8.6, 4.1),
    isoToScreen(4.4, 5.2, 4.1)
  );
  // Front glass wall of conference room (gy = 8.6, gx = 0.2..4.4)
  drawGlassPanel(
    isoToScreen(0.2, 8.6, 0),
    isoToScreen(4.4, 8.6, 0),
    isoToScreen(4.4, 8.6, 4.1),
    isoToScreen(0.2, 8.6, 4.1)
  );

  // Back-right wall upper analytics board + credenza + lower live mission whiteboard + real-time clock!
  drawChartBoard(ctx, 2.0, 4.4, 0, 5.4, 7.4, renderCtx.elapsed);
  drawIsoBox(ctx, 2.0, 0.08, 4.2, 2.2, 0.62, 0.85, '#c79568', '#9e7048', '#835a38', INK, 1.3);
  drawWallClock(ctx, 10.15, 0, 5.05);
  drawLiveWhiteboard(ctx, 8.7, 11.55, 0, 1.55, 3.85, renderCtx);
  drawPottedPlant(ctx, 11.55, 0.6, 0, 1.05);

  // Right-side staircase descending from mezzanine (gx = 8.4..9.4, gy = 1.2..4.6)
  drawIsoStairs(ctx, 8.45, 1.3, 4.7, 1.15, 4.2, 0, 8);
}

/** Render Mezzanine deck & front railing OVER ground-floor elements in Torre */
export function renderTowerMezzanineSlab(ctx: CanvasRenderingContext2D): void {
  // Mezzanine floor slab (gx = 0..8.45, gy = 0..5.2, z = 4.2)
  drawFloorSlab(ctx, 0, 0, 8.45, 5.2, 4.2, 0.34, '#4c5666', 'rgba(255,255,255,0.05)', '#313948', '#252c38');

  // Mezzanine bookshelf & plants
  drawBookshelf(ctx, 0.08, 3.9, 4.2);
  drawPottedPlant(ctx, 0.55, 2.15, 4.2, 0.85);
  drawPottedPlant(ctx, 0.6, 0.55, 4.2, 0.85);

  // Front safety railing along gy = 5.12, gx = 0.2..8.35
  const rTopA = isoToScreen(0.2, 5.12, 5.25);
  const rTopB = isoToScreen(8.35, 5.12, 5.25);
  const rMidA = isoToScreen(0.2, 5.12, 4.75);
  const rMidB = isoToScreen(8.35, 5.12, 4.75);

  ctx.save();
  ctx.strokeStyle = '#2b3444';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rTopA.x, rTopA.y);
  ctx.lineTo(rTopB.x, rTopB.y);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#3d485c';
  ctx.beginPath();
  ctx.moveTo(rMidA.x, rMidA.y);
  ctx.lineTo(rMidB.x, rMidB.y);
  ctx.stroke();

  // Vertical posts
  for (let gx = 0.3; gx <= 8.35; gx += 1.0) {
    const b = isoToScreen(gx, 5.12, 4.2);
    const t = isoToScreen(gx, 5.12, 5.25);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** ESTUDIO — Cohesive single-floor open creative studio in the exact same architectural style */
function renderStudioBaseArchitecture(
  ctx: CanvasRenderingContext2D,
  renderCtx: IsoRenderContext
): void {
  const wallH = 5.4;

  // Warm-neutral studio walls
  drawIsoBox(ctx, -0.32, -0.32, 0, 0.32, 11.32, wallH, '#f4f1ea', '#e8e4da', '#d8d2c6', INK, 1.6);
  drawIsoBox(ctx, 0, -0.32, 0, 12.0, 0.32, wallH, '#f4f1ea', '#e6e1d7', '#d2cbc0', INK, 1.6);

  // Light warm oak/slate studio floor with central woven work-zone mat
  drawFloorSlab(ctx, 0, 0, 12, 11, 0, 0.42, '#505969', 'rgba(255,255,255,0.05)', '#384150', '#2b323f');

  // Subtle central light wood rug beneath the 6 studio desks
  const r1 = isoToScreen(1.4, 1.2, 0.01);
  const r2 = isoToScreen(9.8, 1.2, 0.01);
  const r3 = isoToScreen(9.8, 8.8, 0.01);
  const r4 = isoToScreen(1.4, 8.8, 0.01);
  poly(ctx, [r1, r2, r3, r4], 'rgba(218, 188, 148, 0.14)', 'rgba(218, 188, 148, 0.25)', 1.2);

  // 3 wide sunlit windows on back-left wall
  drawWindowOnLeftWall(ctx, 0, 0.9, 3.0, 1.4, 4.4, 3);
  drawWindowOnLeftWall(ctx, 0, 3.6, 5.7, 1.4, 4.4, 3);
  drawWindowOnLeftWall(ctx, 0, 6.4, 8.5, 1.4, 4.4, 3);

  // Espresso coffee bar + bookshelf along left side
  drawCoffeeBar(ctx, 0.12, 8.2, 0);
  drawBookshelf(ctx, 0.08, 0.35, 0);

  // Back-right wall: Analytics chart + Clock + LIVE Mission Whiteboard
  drawChartBoard(ctx, 1.4, 4.2, 0, 1.8, 4.0, renderCtx.elapsed);
  drawWallClock(ctx, 5.3, 0, 3.7);
  drawLiveWhiteboard(ctx, 6.4, 10.6, 0, 1.5, 4.1, renderCtx);

  // Corner lush plants
  drawPottedPlant(ctx, 11.35, 0.65, 0, 1.15);
  drawPottedPlant(ctx, 11.2, 9.8, 0, 1.0);
  drawPottedPlant(ctx, 0.75, 10.55, 0, 0.95);

  // Cozy brainstorm sofa in front-left lounge
  drawSofaAndTable(ctx, 9.5, 1.4, 0);
}

/** LOFT — Modern industrial architectural loft with brick wall, steel mezzanine lounge & warm pendant lamps */
function renderLoftBaseArchitecture(
  ctx: CanvasRenderingContext2D,
  renderCtx: IsoRenderContext,
  elapsed: number
): void {
  const wallH = 7.4;

  // Exposed warm architectural brick/terracotta-slate left wall + concrete right wall
  drawIsoBox(ctx, -0.32, -0.32, 0, 0.32, 11.32, wallH, '#cbbab0', '#967668', '#7d6054', INK, 1.6);
  drawIsoBox(ctx, 0, -0.32, 0, 12.0, 0.32, wallH, '#d8dde6', '#c1c9d6', '#adb7c7', INK, 1.6);

  // Dark polished concrete floor
  drawFloorSlab(ctx, 0, 0, 12, 11, 0, 0.42, '#3a414d', 'rgba(255,255,255,0.035)', '#282d37', '#1e222b');

  // Tall industrial loft factory windows on brick wall
  drawWindowOnLeftWall(ctx, 0, 1.0, 3.3, 0.9, 6.2, 3);
  drawWindowOnLeftWall(ctx, 0, 4.2, 6.5, 0.9, 6.2, 3);
  drawWindowOnLeftWall(ctx, 0, 7.4, 9.7, 0.9, 6.2, 3);

  // Back-right wall: LIVE Mission Whiteboard + Wall Clock + Analytics screen
  drawLiveWhiteboard(ctx, 1.2, 5.2, 0, 1.6, 4.2, renderCtx);
  drawWallClock(ctx, 6.1, 0, 4.3);
  drawChartBoard(ctx, 7.2, 10.4, 0, 4.5, 6.5, elapsed);

  // Steel-and-oak corner mezzanine lounge balcony (gx = 7.2..11.9, gy = 0..4.2, z = 3.6)
  drawIsoStairs(ctx, 6.0, 0.8, 3.8, 1.1, 3.6, 0, 7);
  drawFloorSlab(ctx, 7.2, 0, 11.9, 4.2, 3.6, 0.28, '#535e70', 'rgba(255,255,255,0.05)', '#313947', '#262d38');
  drawSofaAndTable(ctx, 8.8, 0.65, 3.6);
  drawPottedPlant(ctx, 11.3, 3.5, 3.6, 0.85);

  // Industrial steel railing on balcony front
  const rA = isoToScreen(7.3, 4.14, 4.55);
  const rB = isoToScreen(11.8, 4.14, 4.55);
  ctx.save();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(rA.x, rA.y);
  ctx.lineTo(rB.x, rB.y);
  ctx.stroke();
  for (let gx = 7.4; gx <= 11.8; gx += 1.1) {
    const b = isoToScreen(gx, 4.14, 3.6);
    const t = isoToScreen(gx, 4.14, 4.55);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }
  ctx.restore();

  // Warm hanging pendant lamps casting subtle pools of light over the studio floor
  for (const [lx, ly] of [
    [3.4, 4.8],
    [7.8, 7.6],
  ]) {
    const ceil = isoToScreen(lx, ly, 7.2);
    const lamp = isoToScreen(lx, ly, 5.2);
    const floorPt = isoToScreen(lx, ly, 0);
    ctx.save();
    // Soft warm floor light pool
    const pool = ctx.createRadialGradient(floorPt.x, floorPt.y, 10, floorPt.x, floorPt.y, 120);
    pool.addColorStop(0, 'rgba(253, 224, 71, 0.13)');
    pool.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(floorPt.x, floorPt.y, 120, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cord + dark matte shade
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ceil.x, ceil.y);
    ctx.lineTo(lamp.x, lamp.y);
    ctx.stroke();

    poly(
      ctx,
      [
        { x: lamp.x, y: lamp.y - 4 },
        { x: lamp.x - 13, y: lamp.y + 9 },
        { x: lamp.x + 13, y: lamp.y + 9 },
      ],
      '#27303f',
      INK,
      1.2
    );
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.y + 9, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Plants & Bookshelf on Loft main floor
  drawBookshelf(ctx, 0.1, 9.7, 0);
  drawPottedPlant(ctx, 1.3, 10.35, 0, 1.05);
  drawPottedPlant(ctx, 11.4, 9.8, 0, 1.05);
}
