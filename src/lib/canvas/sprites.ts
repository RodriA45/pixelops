import type { AgentStatus, AvatarId } from '@/lib/types';
import { MAP_COLS, MAP_ROWS, TILE_SIZE, type DeskSlotLayout } from '@/lib/canvas/office-map';

export type Facing = 'down' | 'up' | 'left' | 'right';

/** Backing-store multiplier: world is drawn in 384x256 logical pixels, rendered at 3x for crisp text. */
export const CANVAS_SCALE = 3;
export const WORLD_WIDTH = MAP_COLS * TILE_SIZE;
export const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE;

const OUT = '#2A211B';
const EYE = '#1E1814';
const ACCENT = '#E0532F';
const PAPER = '#FBF6EA';

const fonts = {
  mono: 'ui-monospace, Menlo, Consolas, monospace',
  pixel: 'ui-monospace, Menlo, Consolas, monospace',
};

export function setCanvasFonts(mono?: string, pixel?: string): void {
  if (mono && mono.trim()) fonts.mono = `${mono.trim()}, ui-monospace, monospace`;
  if (pixel && pixel.trim()) fonts.pixel = `${pixel.trim()}, ui-monospace, monospace`;
}

type HairStyle = 'short' | 'long' | 'bun' | 'spiky';

interface AvatarPalette {
  hair: string;
  skin: string;
  shirt: string;
  shirtShade: string;
  pants: string;
  accent: string;
  hairStyle: HairStyle;
  glasses: boolean;
}

export const AVATAR_PALETTES: Record<AvatarId, AvatarPalette> = {
  cobalt: {
    hair: '#3B2A20',
    skin: '#F2C6A0',
    shirt: '#3E6FB0',
    shirtShade: '#2D5288',
    pants: '#2F3440',
    accent: '#F4EFE6',
    hairStyle: 'long',
    glasses: false,
  },
  emerald: {
    hair: '#5A3A22',
    skin: '#E3AE86',
    shirt: '#3F8F62',
    shirtShade: '#2D6B48',
    pants: '#3A3530',
    accent: '#F4EFE6',
    hairStyle: 'short',
    glasses: false,
  },
  amber: {
    hair: '#7A3E1E',
    skin: '#F5D0B0',
    shirt: '#D9962B',
    shirtShade: '#A8711C',
    pants: '#3B4252',
    accent: '#FFF3D6',
    hairStyle: 'bun',
    glasses: true,
  },
  violet: {
    hair: '#1F1A1C',
    skin: '#C98E66',
    shirt: '#7A5BA6',
    shirtShade: '#5A4280',
    pants: '#2B2A33',
    accent: '#EDE4F7',
    hairStyle: 'short',
    glasses: true,
  },
  rose: {
    hair: '#4A2318',
    skin: '#F0C2A2',
    shirt: '#C8526A',
    shirtShade: '#9C3C51',
    pants: '#33303A',
    accent: '#FCE6EA',
    hairStyle: 'long',
    glasses: false,
  },
  slate: {
    hair: '#2C2F33',
    skin: '#E6B492',
    shirt: '#3E8C99',
    shirtShade: '#2C6A75',
    pants: '#26282C',
    accent: '#E3F2F4',
    hairStyle: 'spiky',
    glasses: false,
  },
};

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash2(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/* Static layer (drawn once, cached by the engine)                      */
/* ------------------------------------------------------------------ */

const WINDOWS = [
  { x: 36, w: 44 },
  { x: 300, w: 44 },
];

export function drawStaticOffice(ctx: CanvasRenderingContext2D): void {
  const W = WORLD_WIDTH;
  const H = WORLD_HEIGHT;
  const T = TILE_SIZE;
  const fx0 = T;
  const fx1 = W - T;
  const fy0 = 2 * T;
  const fy1 = H - T;

  // Wooden plank floor
  const tones = ['#C9A27A', '#C39B72', '#CEA881', '#BE956B'];
  const plankH = 4;
  for (let y = fy0, row = 0; y < fy1; y += plankH, row++) {
    let x = fx0 - Math.floor(hash2(row, 7) * 30);
    let seg = 0;
    while (x < fx1) {
      const len = 26 + Math.floor(hash2(row, seg) * 24);
      const sx = Math.max(x, fx0);
      const ex = Math.min(x + len, fx1);
      if (ex > sx) {
        px(ctx, sx, y, ex - sx, plankH, tones[Math.floor(hash2(seg, row + 31) * tones.length)]);
        if (x >= fx0) px(ctx, sx, y, 1, plankH - 1, '#A98258');
      }
      x += len;
      seg++;
    }
    px(ctx, fx0, y + plankH - 1, fx1 - fx0, 1, 'rgba(120, 82, 50, 0.32)');
  }

  // Daylight falling through the windows
  for (const win of WINDOWS) {
    for (let i = 0; i < 26; i++) {
      px(ctx, win.x + 2 + i * 0.7, fy0 + i, win.w - 4, 1, 'rgba(255, 246, 220, 0.14)');
    }
  }

  // Shadow cast by the back wall
  px(ctx, fx0, fy0, fx1 - fx0, 3, 'rgba(60, 40, 20, 0.2)');
  px(ctx, fx0, fy0 + 3, fx1 - fx0, 2, 'rgba(60, 40, 20, 0.08)');

  // Lounge rug
  drawRug(ctx, 22, 54, 76, 36);

  // Runners under each desk row
  drawRunner(ctx, 40, 92, 288, 36);
  drawRunner(ctx, 40, 172, 288, 36);

  // Back wall
  px(ctx, 0, 0, W, 2 * T, '#EADFC8');
  for (let x = T; x < W - T; x += 8) px(ctx, x, 3, 3, 19, '#E2D5BA');
  px(ctx, 0, 0, W, 3, '#3A2E25');
  px(ctx, T, 22, W - 2 * T, 2, '#7A5A40');
  px(ctx, T, 24, W - 2 * T, 7, '#A27A55');
  for (let x = T + 8; x < W - T; x += 16) px(ctx, x, 25, 1, 5, '#8E6A49');
  px(ctx, T, 31, W - 2 * T, 1, '#5C4331');

  // Side and bottom wall caps
  px(ctx, 0, 0, T, H, '#4A3C31');
  px(ctx, W - T, 0, T, H, '#4A3C31');
  px(ctx, T - 2, 3, 2, H - T - 3, '#6E5747');
  px(ctx, W - T, 3, 2, H - T - 3, '#6E5747');
  px(ctx, 0, H - T, W, T, '#4A3C31');
  px(ctx, T, H - T, W - 2 * T, 2, '#6E5747');
  px(ctx, 0, 0, W, 1, OUT);

  // Windows
  for (const win of WINDOWS) drawWindowFrame(ctx, win.x, win.w);

  // Framed poster
  px(ctx, 92, 6, 18, 14, OUT);
  px(ctx, 93, 7, 16, 12, '#F4EFE6');
  px(ctx, 94, 8, 14, 10, '#DCE8E2');
  px(ctx, 95, 14, 12, 4, '#4F7A6A');
  px(ctx, 97, 12, 4, 2, '#4F7A6A');
  px(ctx, 101, 11, 4, 3, '#3E6457');
  px(ctx, 104, 9, 2, 2, ACCENT);

  // Whiteboard frame (text is drawn dynamically)
  px(ctx, 124, 4, 112, 18, '#5F666D');
  px(ctx, 125, 5, 110, 16, '#C2C8CD');
  px(ctx, 127, 7, 106, 12, '#FDFDF9');
  px(ctx, 132, 21, 96, 2, '#8A9097');
  px(ctx, 140, 20, 4, 1, '#C0392B');
  px(ctx, 146, 20, 4, 1, '#2C5FA8');
  px(ctx, 152, 20, 4, 1, '#2E7D4F');
  px(ctx, 214, 8, 7, 5, '#F7D774');
  px(ctx, 222, 9, 7, 5, '#9ED3B4');
  px(ctx, 218, 13, 7, 5, '#F4A7A0');

  // Wall clock body
  px(ctx, 245, 7, 10, 12, OUT);
  px(ctx, 244, 8, 12, 10, OUT);
  px(ctx, 246, 8, 8, 10, '#FBF8F0');
  px(ctx, 245, 9, 10, 8, '#FBF8F0');
  px(ctx, 249, 9, 2, 1, '#B5AA98');
  px(ctx, 249, 16, 2, 1, '#B5AA98');
  px(ctx, 246, 12, 1, 2, '#B5AA98');
  px(ctx, 253, 12, 1, 2, '#B5AA98');

  // Coffee counter
  px(ctx, 32, 26, 48, 8, OUT);
  px(ctx, 33, 27, 46, 6, '#EFE7D8');
  px(ctx, 33, 27, 46, 1, '#FFFFFF');
  px(ctx, 32, 34, 48, 14, OUT);
  px(ctx, 33, 34, 46, 13, '#8A6546');
  px(ctx, 34, 35, 21, 11, '#966F4E');
  px(ctx, 57, 35, 21, 11, '#966F4E');
  px(ctx, 53, 39, 1, 3, '#E8D9C0');
  px(ctx, 58, 39, 1, 3, '#E8D9C0');
  px(ctx, 33, 48, 46, 2, 'rgba(60, 40, 20, 0.25)');
  // Espresso machine
  px(ctx, 36, 15, 14, 13, OUT);
  px(ctx, 37, 16, 12, 11, '#3A3F45');
  px(ctx, 37, 16, 12, 2, '#B9C0C6');
  px(ctx, 41, 22, 4, 2, '#8B9298');
  px(ctx, 39, 26, 8, 1, '#8B9298');
  // Mug, cups and fruit bowl
  px(ctx, 41, 24, 5, 4, OUT);
  px(ctx, 42, 25, 3, 2, '#FFFFFF');
  px(ctx, 56, 23, 6, 5, OUT);
  px(ctx, 57, 24, 4, 3, '#E9E3D7');
  px(ctx, 57, 22, 4, 1, '#E9E3D7');
  px(ctx, 66, 26, 10, 3, OUT);
  px(ctx, 67, 26, 8, 2, '#C9A27A');
  px(ctx, 67, 24, 3, 2, '#D9572B');
  px(ctx, 70, 23, 3, 3, '#E6B33A');
  px(ctx, 73, 24, 2, 2, '#6E9C4A');

  // Printer cabinet
  px(ctx, 208, 30, 32, 18, OUT);
  px(ctx, 209, 31, 30, 16, '#D9D3C7');
  px(ctx, 209, 31, 30, 3, '#EEE9DF');
  px(ctx, 210, 38, 28, 1, '#B8B1A4');
  px(ctx, 210, 43, 28, 1, '#B8B1A4');
  px(ctx, 222, 35, 4, 1, '#8E877A');
  px(ctx, 222, 40, 4, 1, '#8E877A');
  px(ctx, 214, 22, 20, 9, OUT);
  px(ctx, 215, 23, 18, 7, '#A7AEB5');
  px(ctx, 215, 23, 18, 2, '#C7CDD2');
  px(ctx, 219, 20, 10, 3, '#FFFFFF');
  px(ctx, 229, 27, 2, 1, '#5BC17A');
  px(ctx, 209, 48, 30, 2, 'rgba(60, 40, 20, 0.22)');

  // Water cooler
  px(ctx, 260, 13, 8, 10, OUT);
  px(ctx, 261, 14, 6, 8, '#9FD0EE');
  px(ctx, 262, 15, 1, 5, '#D6EEFA');
  px(ctx, 259, 23, 10, 24, OUT);
  px(ctx, 260, 24, 8, 22, '#E8EAEC');
  px(ctx, 260, 24, 8, 2, '#F7F8F9');
  px(ctx, 262, 30, 4, 2, '#2C5FA8');
  px(ctx, 261, 36, 6, 1, '#C9CDD1');
  px(ctx, 260, 47, 8, 2, 'rgba(60, 40, 20, 0.22)');

  // Bookshelf
  px(ctx, 288, 22, 48, 26, OUT);
  px(ctx, 289, 23, 46, 24, '#7A5638');
  px(ctx, 291, 25, 42, 9, '#4E3624');
  px(ctx, 291, 36, 42, 9, '#4E3624');
  const bookColors = ['#B44A3A', '#3E6E8E', '#D9A441', '#4F7A4A', '#7A5A8C', '#2F4858', '#C97B4A', '#E8DCC4'];
  for (const shelfY of [25, 36]) {
    let bx = 292;
    let i = 0;
    while (bx < 331) {
      const bw = 2 + Math.floor(hash2(bx, shelfY) * 3);
      const bh = 6 + Math.floor(hash2(shelfY, bx) * 3);
      if (hash2(bx, i) > 0.88) {
        bx += 3;
        i++;
        continue;
      }
      px(ctx, bx, shelfY + 9 - bh, bw, bh, bookColors[Math.floor(hash2(i, shelfY) * bookColors.length)]);
      px(ctx, bx, shelfY + 9 - bh, bw, 1, 'rgba(255,255,255,0.25)');
      bx += bw + 1;
      i++;
    }
  }
  px(ctx, 289, 48, 46, 2, 'rgba(60, 40, 20, 0.25)');

  // Plants in every corner
  drawPlant(ctx, 16, 32);
  drawPlant(ctx, 352, 32);
  drawPlant(ctx, 16, 224);
  drawPlant(ctx, 352, 224);
}

function drawRug(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  px(ctx, x, y, w, h, '#6E3226');
  px(ctx, x + 1, y + 1, w - 2, h - 2, '#9C4A38');
  px(ctx, x + 3, y + 3, w - 6, 1, '#D7925E');
  px(ctx, x + 3, y + h - 4, w - 6, 1, '#D7925E');
  px(ctx, x + 3, y + 3, 1, h - 6, '#D7925E');
  px(ctx, x + w - 4, y + 3, 1, h - 6, '#D7925E');
  for (let iy = y + 8; iy < y + h - 6; iy += 6) {
    for (let ix = x + 8 + ((iy / 6) % 2) * 3; ix < x + w - 6; ix += 6) {
      px(ctx, ix, iy, 2, 2, '#E9C9A0');
    }
  }
  // Fringe
  for (let ix = x + 2; ix < x + w - 2; ix += 3) {
    px(ctx, ix, y - 1, 1, 1, '#E9C9A0');
    px(ctx, ix, y + h, 1, 1, '#E9C9A0');
  }
}

function drawRunner(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  px(ctx, x, y, w, h, 'rgba(78, 92, 66, 0.28)');
  px(ctx, x, y, w, 1, 'rgba(60, 72, 50, 0.35)');
  px(ctx, x, y + h - 1, w, 1, 'rgba(60, 72, 50, 0.35)');
  px(ctx, x + 2, y + 3, w - 4, 1, 'rgba(240, 232, 210, 0.22)');
  px(ctx, x + 2, y + h - 4, w - 4, 1, 'rgba(240, 232, 210, 0.22)');
}

function drawWindowFrame(ctx: CanvasRenderingContext2D, x: number, w: number): void {
  px(ctx, x - 2, 4, w + 4, 18, '#7A5A40');
  px(ctx, x - 1, 5, w + 2, 16, '#F6F1E7');
  px(ctx, x + 1, 6, w - 2, 14, '#A9D9F2');
  px(ctx, x + 1, 13, w - 2, 7, '#C8E8F6');
  // Distant skyline
  px(ctx, x + 3, 15, 6, 5, '#9CC5DA');
  px(ctx, x + 10, 13, 5, 7, '#93BED4');
  px(ctx, x + w - 14, 14, 7, 6, '#9CC5DA');
  px(ctx, x + w - 6, 16, 4, 4, '#93BED4');
  // Mullions
  px(ctx, x + Math.floor(w / 2) - 1, 6, 2, 14, '#F6F1E7');
  px(ctx, x + 1, 12, w - 2, 1, '#F6F1E7');
  // Sill
  px(ctx, x - 3, 21, w + 6, 2, '#8A6545');
  px(ctx, x - 3, 21, w + 6, 1, '#B08660');
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x + 3, y + 14, 10, 2, 'rgba(60, 40, 20, 0.25)');
  px(ctx, x + 5, y - 6, 6, 14, OUT);
  px(ctx, x + 2, y - 1, 12, 8, OUT);
  px(ctx, x + 6, y - 5, 4, 12, '#3F7A3F');
  px(ctx, x + 3, y, 10, 6, '#4E8F48');
  px(ctx, x + 4, y + 1, 3, 3, '#6DAE5E');
  px(ctx, x + 9, y - 3, 2, 4, '#6DAE5E');
  px(ctx, x + 3, y + 8, 10, 3, OUT);
  px(ctx, x + 4, y + 9, 8, 1, '#C97A4E');
  px(ctx, x + 4, y + 10, 8, 5, OUT);
  px(ctx, x + 5, y + 10, 6, 4, '#B5643C');
  px(ctx, x + 5, y + 10, 1, 4, '#C97A4E');
}

/* ------------------------------------------------------------------ */
/* Dynamic office details (every frame)                                 */
/* ------------------------------------------------------------------ */

export function drawOfficeDynamic(
  ctx: CanvasRenderingContext2D,
  opts: { missionText: string; boardTitle: string; time: number; now: Date }
): void {
  const { time } = opts;

  // Drifting clouds, clipped to each window
  WINDOWS.forEach((win, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(win.x + 1, 6, win.w - 2, 6);
    ctx.clip();
    const span = win.w + 16;
    const cx = win.x + 1 + ((Math.floor(time * 2.5) + i * 23) % span) - 12;
    px(ctx, cx, 8, 10, 2, 'rgba(255,255,255,0.9)');
    px(ctx, cx + 2, 7, 5, 1, 'rgba(255,255,255,0.9)');
    ctx.restore();
  });

  // Espresso steam and status light
  const s = Math.floor(time * 3) % 3;
  px(ctx, 43, 21 - s, 1, 2, 'rgba(255,255,255,0.7)');
  px(ctx, 44, 19 - ((s + 1) % 3), 1, 2, 'rgba(255,255,255,0.5)');
  px(ctx, 46, 19, 1, 1, Math.floor(time * 1.5) % 2 === 0 ? '#E0532F' : '#7A2E1E');

  // Whiteboard text
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9A8F7E';
  ctx.font = `4px ${fonts.pixel}`;
  ctx.fillText(opts.boardTitle, 130, 11.5);
  ctx.fillStyle = OUT;
  ctx.font = `600 5px ${fonts.mono}`;
  ctx.fillText(fitText(ctx, opts.missionText, 80), 130, 17.5);

  // Clock hands from real time
  const minutes = opts.now.getMinutes();
  const hours = opts.now.getHours() % 12;
  drawHand(ctx, 250, 13, (minutes / 60) * Math.PI * 2, 4);
  drawHand(ctx, 250, 13, ((hours + minutes / 60) / 12) * Math.PI * 2, 2.5);
  px(ctx, 250, 13, 1, 1, ACCENT);
}

function drawHand(ctx: CanvasRenderingContext2D, cx: number, cy: number, angle: number, len: number): void {
  for (let i = 1; i <= len; i++) {
    const x = cx + Math.sin(angle) * i;
    const y = cy - Math.cos(angle) * i;
    px(ctx, Math.round(x), Math.round(y), 1, 1, OUT);
  }
}

/* ------------------------------------------------------------------ */
/* Desks and chairs                                                     */
/* ------------------------------------------------------------------ */

export function drawDesk(
  ctx: CanvasRenderingContext2D,
  desk: DeskSlotLayout,
  opts: { occupied: boolean; monitorActive: boolean; hovered: boolean; time: number }
): void {
  const dx = desk.deskTile.col * TILE_SIZE;
  const dy = desk.deskTile.row * TILE_SIZE;
  const w = desk.deskWidth * TILE_SIZE;

  // Shadow, outline, top surface, front panel, legs
  px(ctx, dx + 1, dy + 16, w - 2, 2, 'rgba(40, 25, 10, 0.25)');
  px(ctx, dx, dy + 1, w, 15, OUT);
  px(ctx, dx + 1, dy + 2, w - 2, 8, '#E2BE92');
  px(ctx, dx + 1, dy + 2, w - 2, 1, '#EDD0A8');
  px(ctx, dx + 1, dy + 10, w - 2, 5, '#A57B54');
  px(ctx, dx + 12, dy + 12, 8, 1, '#7E5B3D');
  px(ctx, dx + 1, dy + 15, 2, 2, OUT);
  px(ctx, dx + w - 3, dy + 15, 2, 2, OUT);

  if (opts.occupied) {
    // Monitor
    const mx = dx + 8;
    const my = dy - 6;
    px(ctx, mx, my, 16, 11, OUT);
    px(ctx, mx + 1, my + 1, 14, 9, '#2E3238');
    if (opts.monitorActive) {
      px(ctx, mx + 2, my + 2, 12, 7, '#1F4A6E');
      const scroll = Math.floor(opts.time * 5);
      const lineColors = ['#7FD1A8', '#8EC5F0', '#F2C14E', '#E8E4DC'];
      for (let i = 0; i < 3; i++) {
        const seed = scroll + i;
        const lw = 3 + Math.floor(hash2(seed, desk.slot) * 8);
        const indent = Math.floor(hash2(desk.slot, seed) * 3);
        px(ctx, mx + 3 + indent, my + 3 + i * 2, lw, 1, lineColors[seed % lineColors.length]);
      }
      // Screen glow on desk
      px(ctx, mx - 1, dy + 3, 18, 3, 'rgba(142, 197, 240, 0.25)');
    } else {
      px(ctx, mx + 2, my + 2, 12, 7, '#3A4048');
      px(ctx, mx + 3, my + 3, 3, 1, '#525A64');
      px(ctx, mx + 3, my + 4, 1, 2, '#525A64');
    }
    px(ctx, mx + 6, my + 11, 4, 1, '#2E3238');
    px(ctx, mx + 4, my + 12, 8, 1, OUT);
    // Keyboard and mouse
    px(ctx, dx + 9, dy + 7, 13, 3, OUT);
    px(ctx, dx + 10, dy + 7, 11, 2, '#F1ECE2');
    px(ctx, dx + 24, dy + 7, 2, 3, OUT);
    // Personal items vary by desk
    const variant = desk.slot % 3;
    if (variant === 0) {
      px(ctx, dx + 26, dy + 2, 4, 4, OUT);
      px(ctx, dx + 27, dy + 3, 2, 2, '#FFFFFF');
      px(ctx, dx + 2, dy + 3, 5, 4, '#FFFFFF');
      px(ctx, dx + 3, dy + 4, 3, 1, '#B5AA98');
    } else if (variant === 1) {
      px(ctx, dx + 26, dy - 2, 4, 6, OUT);
      px(ctx, dx + 27, dy - 1, 2, 3, '#5E9C50');
      px(ctx, dx + 27, dy + 2, 2, 2, '#B5643C');
      px(ctx, dx + 2, dy + 3, 4, 5, '#F7D774');
    } else {
      px(ctx, dx + 2, dy - 4, 4, 2, OUT);
      px(ctx, dx + 3, dy - 3, 2, 1, '#F2C14E');
      px(ctx, dx + 4, dy - 2, 1, 5, OUT);
      px(ctx, dx + 3, dy + 3, 3, 1, OUT);
      px(ctx, dx + 26, dy + 3, 4, 3, '#E8E4DC');
    }
  } else {
    // Open seat: "hiring" note pinned on the desk
    px(ctx, dx + 10, dy + 2, 12, 8, OUT);
    px(ctx, dx + 11, dy + 3, 10, 6, '#FFF6D8');
    px(ctx, dx + 15, dy + 4, 2, 4, ACCENT);
    px(ctx, dx + 14, dy + 5, 4, 2, ACCENT);
  }

  if (opts.hovered && !opts.occupied) {
    ctx.save();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.lineDashOffset = -Math.floor(opts.time * 6);
    ctx.strokeRect(dx - 2.5, dy - 3.5, w + 5, 35);
    ctx.restore();
  }

  // Desk number plate
  ctx.font = `600 4px ${fonts.mono}`;
  ctx.textBaseline = 'alphabetic';
  px(ctx, dx + w - 12, dy + 11, 10, 4, 'rgba(42, 33, 27, 0.75)');
  ctx.fillStyle = PAPER;
  ctx.fillText(`PC${desk.slot + 1}`, dx + w - 11.3, dy + 14.3);
}

export function drawChair(
  ctx: CanvasRenderingContext2D,
  desk: DeskSlotLayout,
  part: 'base' | 'back'
): void {
  const x = desk.chairTile.col * TILE_SIZE;
  const y = desk.chairTile.row * TILE_SIZE;
  if (part === 'base') {
    px(ctx, x + 3, y + 13, 10, 2, 'rgba(40, 25, 10, 0.2)');
    px(ctx, x + 4, y + 13, 8, 1, OUT);
    px(ctx, x + 7, y + 10, 2, 3, OUT);
    px(ctx, x + 3, y + 2, 10, 8, OUT);
    px(ctx, x + 4, y + 3, 8, 6, '#4A5361');
    px(ctx, x + 4, y + 3, 8, 1, '#5D6878');
  }
  px(ctx, x + 2, y + 8, 12, 6, OUT);
  px(ctx, x + 3, y + 9, 10, 4, '#363E4A');
  px(ctx, x + 3, y + 9, 10, 1, '#4A5361');
}

/* ------------------------------------------------------------------ */
/* Characters                                                           */
/* ------------------------------------------------------------------ */

interface Pose {
  walkPhase: -1 | 0 | 1;
  seated: boolean;
  typing: 0 | 1;
  carrying: boolean;
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  pal: AvatarPalette,
  facing: Facing,
  pose: Pose
): void {
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    px(ctx, x0 + x, y0 + y, w, h, c);

  // Legs
  if (!pose.seated) {
    const lY = pose.walkPhase > 0 ? -1 : 0;
    const rY = pose.walkPhase < 0 ? -1 : 0;
    r(4, 17, 8, 5, OUT);
    r(5, 17, 2, 3 + lY, pal.pants);
    r(9, 17, 2, 3 + rY, pal.pants);
    r(5, 20 + lY, 2, 1, '#3A2E27');
    r(9, 20 + rY, 2, 1, '#3A2E27');
  }

  // Torso
  r(2, 10, 12, 8, OUT);
  r(3, 10, 10, 7, pal.shirt);
  r(3, 15, 10, 2, pal.shirtShade);
  if (facing === 'down') {
    r(6, 10, 4, 1, pal.accent);
    r(7, 11, 2, 1, pal.accent);
  }

  // Arms
  if (facing === 'left' || facing === 'right') {
    const ax = facing === 'left' ? 6 : 8;
    const swing = pose.walkPhase !== 0 ? pose.walkPhase : 0;
    r(ax, 11, 2, 5, pal.shirtShade);
    r(ax + swing, 16, 2, 1, pal.skin);
  } else {
    r(3, 11, 1, 5, pal.shirtShade);
    r(12, 11, 1, 5, pal.shirtShade);
    const lift = facing === 'up' && pose.seated;
    r(3, lift ? 15 - pose.typing : 16, 1, 1, pal.skin);
    r(12, lift ? 14 + pose.typing : 16, 1, 1, pal.skin);
  }

  if (pose.carrying) {
    r(10, 12, 6, 5, OUT);
    r(11, 13, 4, 3, '#FFF3D6');
    r(11, 13, 4, 1, '#E0B85A');
  }

  // Head
  r(3, 0, 10, 10, OUT);
  if (facing === 'up') {
    r(4, 1, 8, 8, pal.hair);
    r(5, 2, 2, 1, 'rgba(255,255,255,0.12)');
    if (pal.hairStyle === 'long') {
      r(3, 9, 10, 4, OUT);
      r(4, 9, 8, 3, pal.hair);
    }
  } else if (facing === 'down') {
    r(4, 1, 8, 3, pal.hair);
    r(4, 4, 8, 5, pal.skin);
    r(4, 4, 1, 2, pal.hair);
    r(11, 4, 1, 2, pal.hair);
    r(6, 6, 1, 2, EYE);
    r(9, 6, 1, 2, EYE);
    r(5, 8, 1, 1, 'rgba(214, 104, 84, 0.45)');
    r(10, 8, 1, 1, 'rgba(214, 104, 84, 0.45)');
    if (pal.hairStyle === 'long') {
      r(4, 4, 1, 5, pal.hair);
      r(11, 4, 1, 5, pal.hair);
      r(3, 9, 1, 3, OUT);
      r(12, 9, 1, 3, OUT);
      r(4, 9, 1, 2, pal.hair);
      r(11, 9, 1, 2, pal.hair);
    }
    if (pal.glasses) {
      r(5, 6, 2, 2, '#D9ECF5');
      r(9, 6, 2, 2, '#D9ECF5');
      r(7, 6, 2, 1, OUT);
      r(6, 7, 1, 1, EYE);
      r(9, 7, 1, 1, EYE);
    }
  } else {
    const left = facing === 'left';
    r(4, 1, 8, 3, pal.hair);
    if (left) {
      r(4, 4, 5, 5, pal.skin);
      r(9, 4, 3, 5, pal.hair);
      r(5, 6, 1, 2, EYE);
      if (pal.glasses) r(4, 6, 3, 1, OUT);
    } else {
      r(7, 4, 5, 5, pal.skin);
      r(4, 4, 3, 5, pal.hair);
      r(10, 6, 1, 2, EYE);
      if (pal.glasses) r(9, 6, 3, 1, OUT);
    }
    if (pal.hairStyle === 'long') {
      const hx = left ? 9 : 4;
      r(hx - 1, 9, 5, 4, OUT);
      r(hx, 9, 3, 3, pal.hair);
    }
  }

  if (pal.hairStyle === 'bun') {
    r(5, -3, 6, 4, OUT);
    r(6, -2, 4, 2, pal.hair);
  } else if (pal.hairStyle === 'spiky') {
    for (const sx of [5, 8, 10]) {
      r(sx, -1, 1, 1, OUT);
      r(sx, 0, 1, 1, pal.hair);
    }
  }
}

function drawMarker(ctx: CanvasRenderingContext2D, cx: number, y: number): void {
  px(ctx, cx - 4, y, 8, 1, OUT);
  px(ctx, cx - 4, y + 1, 8, 1, OUT);
  px(ctx, cx - 3, y + 2, 6, 1, OUT);
  px(ctx, cx - 2, y + 3, 4, 1, OUT);
  px(ctx, cx - 1, y + 4, 2, 1, OUT);
  px(ctx, cx - 3, y + 1, 6, 1, ACCENT);
  px(ctx, cx - 2, y + 2, 4, 1, ACCENT);
  px(ctx, cx - 1, y + 3, 2, 1, ACCENT);
}

export function drawAgentSprite(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  options: {
    avatarId: AvatarId;
    name: string;
    status: AgentStatus;
    facing: Facing;
    selected: boolean;
    hovered: boolean;
    seated: boolean;
    time: number;
  }
): void {
  const pal = AVATAR_PALETTES[options.avatarId] ?? AVATAR_PALETTES.cobalt;
  const walking = options.status === 'walking_to_desk' || options.status === 'handoff';
  const step = Math.floor(options.time * 8) % 2;
  const walkPhase: -1 | 0 | 1 = walking ? (step === 0 ? 1 : -1) : 0;
  const bob = walking ? -step : 0;

  const x0 = Math.round(centerX) - 8;
  const y0 = Math.round(centerY) - 17 + bob + (options.seated ? 1 : 0);

  if (!options.seated) {
    px(ctx, x0 + 3, y0 + 21 - bob, 10, 2, 'rgba(42, 33, 27, 0.22)');
  }

  drawCharacter(ctx, x0, y0, pal, options.facing, {
    walkPhase,
    seated: options.seated,
    typing: options.status === 'working' && options.seated ? ((Math.floor(options.time * 9) % 2) as 0 | 1) : 0,
    carrying: options.status === 'handoff',
  });

  // Name tag
  ctx.font = `600 5px ${fonts.mono}`;
  ctx.textBaseline = 'alphabetic';
  const label = options.name.slice(0, 12);
  const tw = Math.ceil(ctx.measureText(label).width) + 4;
  const tx = Math.round(centerX - tw / 2);
  const ty = y0 + 23;
  px(
    ctx,
    tx,
    ty,
    tw,
    7,
    options.selected ? ACCENT : options.hovered ? '#4A3C31' : 'rgba(42, 33, 27, 0.82)'
  );
  ctx.fillStyle = PAPER;
  ctx.fillText(label, tx + 2, ty + 5.4);

  if (options.selected) {
    drawMarker(ctx, Math.round(centerX), y0 - 9 + (Math.floor(options.time * 3) % 2));
  }

  drawStatusBubble(ctx, x0 + 12, y0 - 9, options.status, options.time);
}

export function drawStatusBubble(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  status: AgentStatus,
  time: number
): void {
  if (status === 'idle' || status === 'walking_to_desk' || status === 'handoff') return;

  const fill =
    status === 'waiting_approval'
      ? '#F2C14E'
      : status === 'completed'
        ? '#8ACB8E'
        : status === 'error'
          ? '#E2685C'
          : '#FFFDF7';

  const b = (x: number, y: number, w: number, h: number, c: string) => px(ctx, bx + x, by + y, w, h, c);
  b(0, 0, 11, 8, OUT);
  b(1, 1, 9, 6, fill);
  b(1, 8, 3, 1, OUT);
  b(1, 9, 1, 1, OUT);
  b(2, 7, 1, 1, fill);

  if (status === 'working') {
    const active = Math.floor(time * 4) % 3;
    [2, 5, 8].forEach((dx, i) => b(dx, 3, 1, 2, i === active ? OUT : '#C9BFAE'));
  } else if (status === 'waiting_approval') {
    b(5, 2, 1, 2, OUT);
    b(5, 5, 1, 1, OUT);
  } else if (status === 'completed') {
    b(3, 4, 1, 1, OUT);
    b(4, 5, 1, 1, OUT);
    b(5, 4, 1, 1, OUT);
    b(6, 3, 1, 1, OUT);
    b(7, 2, 1, 1, OUT);
  } else if (status === 'error') {
    for (let i = 0; i < 5; i++) {
      b(3 + i, 2 + i * 0.8, 1, 1, PAPER);
      b(7 - i, 2 + i * 0.8, 1, 1, PAPER);
    }
  }
}

/** Head-and-shoulders portrait for UI chips (draws into a 16x16 logical area). */
export function drawAgentPortrait(ctx: CanvasRenderingContext2D, avatarId: AvatarId): void {
  const pal = AVATAR_PALETTES[avatarId] ?? AVATAR_PALETTES.cobalt;
  drawCharacter(ctx, 0, 2, pal, 'down', { walkPhase: 0, seated: true, typing: 0, carrying: false });
}
