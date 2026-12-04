import type { AgentStatus, AvatarId } from '@/lib/types';
import { DESK_SLOTS, MAP_COLS, MAP_ROWS, TILE_SIZE, type DeskSlotLayout } from '@/lib/canvas/office-map';

export type Facing = 'down' | 'up' | 'left' | 'right';

interface AvatarPalette {
  hair: string;
  skin: string;
  shirt: string;
  shirtShade: string;
  pants: string;
  accent: string;
}

export const AVATAR_PALETTES: Record<AvatarId, AvatarPalette> = {
  cobalt: {
    hair: '#1e293b',
    skin: '#f6c7a5',
    shirt: '#3b82f6',
    shirtShade: '#1d4ed8',
    pants: '#1e293b',
    accent: '#93c5fd',
  },
  emerald: {
    hair: '#3f2a1d',
    skin: '#e8b08a',
    shirt: '#10b981',
    shirtShade: '#047857',
    pants: '#1f2937',
    accent: '#6ee7b7',
  },
  amber: {
    hair: '#5c2d16',
    skin: '#f8d2b4',
    shirt: '#f59e0b',
    shirtShade: '#b45309',
    pants: '#334155',
    accent: '#fde68a',
  },
  violet: {
    hair: '#18181b',
    skin: '#d99b72',
    shirt: '#8b5cf6',
    shirtShade: '#6d28d9',
    pants: '#1e1b4b',
    accent: '#c4b5fd',
  },
  rose: {
    hair: '#4a2117',
    skin: '#f4c2a1',
    shirt: '#f43f5e',
    shirtShade: '#be123c',
    pants: '#1f2937',
    accent: '#fda4af',
  },
  slate: {
    hair: '#334155',
    skin: '#eab696',
    shirt: '#06b6d4',
    shirtShade: '#0e7490',
    pants: '#0f172a',
    accent: '#67e8f9',
  },
};

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawOfficeBackground(
  ctx: CanvasRenderingContext2D,
  missionTitle: string,
  coffeeLabel: string,
  time: number
): void {
  const W = MAP_COLS * TILE_SIZE;
  const H = MAP_ROWS * TILE_SIZE;

  // Base warm indie hardwood floor
  for (let r = 2; r < MAP_ROWS - 1; r++) {
    for (let c = 1; c < MAP_COLS - 1; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const alt = (c + r) % 2 === 0;
      px(ctx, x, y, TILE_SIZE, TILE_SIZE, alt ? '#d6b48c' : '#cfa97e');
      // Subtle wood plank seams
      px(ctx, x, y + 7, TILE_SIZE, 1, 'rgba(110, 74, 42, 0.14)');
      px(ctx, x + (r % 2 === 0 ? 6 : 11), y, 1, 7, 'rgba(110, 74, 42, 0.12)');
    }
  }

  // Lounge rug (top-left)
  px(ctx, 1 * TILE_SIZE + 4, 3 * TILE_SIZE + 2, 5 * TILE_SIZE - 4, 2 * TILE_SIZE + 4, '#2d5a6b');
  px(ctx, 1 * TILE_SIZE + 6, 3 * TILE_SIZE + 4, 5 * TILE_SIZE - 8, 2 * TILE_SIZE, '#397387');
  px(ctx, 1 * TILE_SIZE + 8, 3 * TILE_SIZE + 6, 5 * TILE_SIZE - 12, 2 * TILE_SIZE - 4, '#46879c');

  // Subtle workspace carpet zone under desks
  px(ctx, 2 * TILE_SIZE + 4, 5 * TILE_SIZE + 10, 20 * TILE_SIZE - 8, 8 * TILE_SIZE + 12, 'rgba(30, 41, 59, 0.12)');
  px(ctx, 2 * TILE_SIZE + 6, 5 * TILE_SIZE + 12, 20 * TILE_SIZE - 12, 8 * TILE_SIZE + 8, 'rgba(255, 247, 237, 0.08)');

  // Outer walls
  px(ctx, 0, 0, W, 2 * TILE_SIZE, '#2b3446');
  px(ctx, 0, 2 * TILE_SIZE - 3, W, 3, '#1e2433'); // baseboard
  px(ctx, 0, 0, TILE_SIZE, H, '#232b3a');
  px(ctx, W - TILE_SIZE, 0, TILE_SIZE, H, '#232b3a');
  px(ctx, 0, H - TILE_SIZE, W, TILE_SIZE, '#1e2433');
  px(ctx, TILE_SIZE, H - TILE_SIZE, W - 2 * TILE_SIZE, 3, '#3b475e');

  // Top-left window (sky + pixel cloud)
  drawWindow(ctx, 2 * TILE_SIZE, 5, 48, 20, time);
  // Top-right window
  drawWindow(ctx, 19 * TILE_SIZE, 5, 48, 20, time + 3);

  // Mission Whiteboard (top-center)
  const wbX = 8 * TILE_SIZE + 4;
  const wbY = 4;
  const wbW = 8 * TILE_SIZE - 8;
  const wbH = 22;
  px(ctx, wbX - 2, wbY - 1, wbW + 4, wbH + 3, '#475569');
  px(ctx, wbX, wbY, wbW, wbH, '#f8fafc');
  // Sticky notes on whiteboard
  px(ctx, wbX + 4, wbY + 3, 7, 6, '#fde047');
  px(ctx, wbX + 13, wbY + 3, 7, 6, '#6ee7b7');
  px(ctx, wbX + 22, wbY + 3, 7, 6, '#93c5fd');
  px(ctx, wbX + 31, wbY + 3, 7, 6, '#fda4af');
  // Mission text snippet on whiteboard
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 6px monospace';
  const shortMission = missionTitle.slice(0, 22).toUpperCase();
  ctx.fillText(shortMission, wbX + 4, wbY + 17);

  // Coffee bar counter (cols 2..4, row 2)
  const cfX = 2 * TILE_SIZE;
  const cfY = 2 * TILE_SIZE;
  px(ctx, cfX, cfY + 2, 3 * TILE_SIZE, TILE_SIZE - 2, '#6b4226');
  px(ctx, cfX, cfY + 1, 3 * TILE_SIZE, 4, '#a47148');
  // Espresso machine
  px(ctx, cfX + 5, cfY - 4, 12, 10, '#334155');
  px(ctx, cfX + 7, cfY - 2, 8, 4, '#94a3b8');
  px(ctx, cfX + 9, cfY + 3, 4, 3, '#f8fafc'); // mug
  // Animated coffee steam
  const steamOffset = Math.floor(time * 3) % 3;
  px(ctx, cfX + 10, cfY - 6 - steamOffset, 1, 2, 'rgba(255,255,255,0.65)');
  px(ctx, cfX + 12, cfY - 8 - ((steamOffset + 1) % 3), 1, 2, 'rgba(255,255,255,0.5)');
  // Coffee cups & pastry plate
  px(ctx, cfX + 24, cfY + 2, 5, 4, '#fef3c7');
  px(ctx, cfX + 34, cfY + 2, 6, 4, '#fde68a');
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.font = 'bold 5px monospace';
  ctx.fillText(coffeeLabel, cfX + 4, cfY + 23);

  // Bookshelf (top-right, cols 18..20, row 2)
  const bsX = 18 * TILE_SIZE;
  const bsY = 2 * TILE_SIZE - 2;
  px(ctx, bsX, bsY, 3 * TILE_SIZE, TILE_SIZE + 2, '#5c3a21');
  px(ctx, bsX + 2, bsY + 2, 3 * TILE_SIZE - 4, 5, '#3b2414');
  px(ctx, bsX + 2, bsY + 9, 3 * TILE_SIZE - 4, 5, '#3b2414');
  const bookColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#06b6d4'];
  for (let i = 0; i < 10; i++) {
    px(ctx, bsX + 3 + i * 4, bsY + 2, 3, 5, bookColors[i % bookColors.length]);
    px(ctx, bsX + 3 + i * 4, bsY + 9, 3, 5, bookColors[(i + 3) % bookColors.length]);
  }

  // Potted plants in all 4 corners
  drawPlant(ctx, 1 * TILE_SIZE, 2 * TILE_SIZE);
  drawPlant(ctx, 22 * TILE_SIZE, 2 * TILE_SIZE);
  drawPlant(ctx, 1 * TILE_SIZE, 14 * TILE_SIZE);
  drawPlant(ctx, 22 * TILE_SIZE, 14 * TILE_SIZE);
}

function drawWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number
) {
  px(ctx, x - 1, y - 1, w + 2, h + 2, '#1e293b');
  px(ctx, x, y, w, h, '#38bdf8');
  px(ctx, x, y + h - 7, w, 7, '#7dd3fc');
  // Drifting pixel cloud
  const cloudX = x + ((Math.floor(time * 4) % (w - 10)));
  px(ctx, cloudX, y + 4, 10, 3, 'rgba(255,255,255,0.85)');
  px(ctx, cloudX + 2, y + 2, 6, 2, 'rgba(255,255,255,0.85)');
  // Window mullions
  px(ctx, x + Math.floor(w / 2), y, 2, h, '#1e293b');
  px(ctx, x, y + Math.floor(h / 2), w, 2, '#1e293b');
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Terracotta pot
  px(ctx, x + 4, y + 9, 8, 6, '#c25e38');
  px(ctx, x + 3, y + 8, 10, 2, '#d97748');
  // Pixel leaves
  px(ctx, x + 5, y + 3, 6, 5, '#15803d');
  px(ctx, x + 3, y + 4, 4, 4, '#22c55e');
  px(ctx, x + 9, y + 4, 4, 4, '#16a34a');
  px(ctx, x + 6, y + 1, 4, 3, '#4ade80');
}

export function drawDesk(
  ctx: CanvasRenderingContext2D,
  desk: DeskSlotLayout,
  options: {
    occupied: boolean;
    monitorActive: boolean;
    hovered: boolean;
    roleLabel?: string;
    time: number;
  }
): void {
  const x = desk.deskTile.col * TILE_SIZE;
  const y = desk.deskTile.row * TILE_SIZE;
  const w = desk.deskWidth * TILE_SIZE;
  const h = TILE_SIZE;

  // Chair behind/below desk
  const cx = desk.chairTile.col * TILE_SIZE + 3;
  const cy = desk.chairTile.row * TILE_SIZE + 3;
  px(ctx, cx, cy + 4, 10, 7, '#334155');
  px(ctx, cx + 1, cy + 5, 8, 5, '#475569');
  px(ctx, cx + 2, cy + 10, 6, 2, '#1e293b');

  // Desk shadow
  px(ctx, x + 1, y + h, w - 2, 2, 'rgba(15, 23, 42, 0.22)');

  // Desk top & front panel
  px(ctx, x, y + 1, w, h - 1, options.occupied ? '#7c5333' : '#645244');
  px(ctx, x, y, w, 9, options.occupied ? '#e6c59c' : '#bda68e');
  px(ctx, x + 1, y + 1, w - 2, 7, options.occupied ? '#f2d6b3' : '#cbb69e');

  // Hover highlight outline
  if (options.hovered) {
    ctx.strokeStyle = options.occupied ? '#38bdf8' : '#fbbf24';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  }

  if (options.occupied) {
    // Monitor
    const mx = x + 6;
    const my = y - 5;
    px(ctx, mx, my, 12, 9, '#1e293b');
    px(ctx, mx + 4, my + 9, 4, 2, '#334155'); // stand
    if (options.monitorActive) {
      px(ctx, mx + 1, my + 1, 10, 7, '#0f2942');
      // Animated glowing code lines
      const tick = Math.floor(options.time * 6) % 4;
      px(ctx, mx + 2, my + 2, 5 + (tick % 3), 1, '#34d399');
      px(ctx, mx + 2, my + 4, 7 - (tick % 2), 1, '#38bdf8');
      px(ctx, mx + 2, my + 6, 4 + ((tick + 1) % 4), 1, '#fbbf24');
      // Subtle screen glow on desk
      px(ctx, mx, my + 10, 12, 3, 'rgba(56, 189, 248, 0.22)');
    } else {
      px(ctx, mx + 1, my + 1, 10, 7, '#0f172a');
      px(ctx, mx + 2, my + 2, 3, 1, '#334155');
    }

    // Keyboard & mug
    px(ctx, x + 7, y + 6, 9, 2, '#475569');
    px(ctx, x + 23, y + 3, 4, 4, '#f8fafc');
    px(ctx, x + 24, y + 4, 2, 2, '#78350f');
  } else {
    // Empty desk pulsing '+' badge
    const pulse = 0.65 + 0.35 * Math.sin(options.time * 4);
    ctx.fillStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
    ctx.fillRect(x + 12, y + 2, 8, 8);
    px(ctx, x + 15, y + 3, 2, 6, '#1e293b');
    px(ctx, x + 13, y + 5, 6, 2, '#1e293b');
  }

  // Desk slot tag
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(x + 1, y + h - 5, 13, 5);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 4.5px monospace';
  ctx.fillText(`PC${desk.slot + 1}`, x + 2.5, y + h - 1);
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
    time: number;
  }
): void {
  const pal = AVATAR_PALETTES[options.avatarId] ?? AVATAR_PALETTES.cobalt;
  const isWalking = options.status === 'walking_to_desk' || options.status === 'handoff';
  const isWorking = options.status === 'working';

  const bobY = isWalking
    ? Math.abs(Math.sin(options.time * 12)) * -1.8
    : isWorking
      ? Math.sin(options.time * 16) * 0.4
      : Math.sin(options.time * 2.5) * 0.6;

  const x = Math.round(centerX - 6);
  const y = Math.round(centerY - 12 + bobY);

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.fillRect(Math.round(centerX - 5), Math.round(centerY + 4), 10, 3);

  // Selection or hover halo ring
  if (options.selected || options.hovered) {
    ctx.strokeStyle = options.selected ? '#fbbf24' : '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(centerX - 7) + 0.5, Math.round(centerY - 13) + 0.5, 14, 19);
  }

  // Legs (animated step cycle when walking)
  const stride = isWalking ? Math.round(Math.sin(options.time * 12)) : 0;
  px(ctx, x + 3, y + 12 + (stride > 0 ? -1 : 0), 2, 4, pal.pants);
  px(ctx, x + 7, y + 12 + (stride < 0 ? -1 : 0), 2, 4, pal.pants);

  // Torso / shirt
  px(ctx, x + 2, y + 7, 8, 6, pal.shirt);
  px(ctx, x + 2, y + 11, 8, 2, pal.shirtShade);
  px(ctx, x + 5, y + 7, 2, 3, pal.accent); // collar / badge

  // Arms (typing wiggle when working)
  const typeOffset = isWorking ? (Math.floor(options.time * 10) % 2) : 0;
  px(ctx, x + 1, y + 7 + typeOffset, 1, 4, pal.shirtShade);
  px(ctx, x + 10, y + 7 + (1 - typeOffset), 1, 4, pal.shirtShade);

  // Head
  px(ctx, x + 3, y + 1, 6, 6, pal.skin);
  // Hair cap
  px(ctx, x + 2, y, 8, 3, pal.hair);
  px(ctx, x + 2, y + 2, 1, 2, pal.hair);
  px(ctx, x + 9, y + 2, 1, 2, pal.hair);

  // Eyes (hidden if facing up)
  if (options.facing !== 'up') {
    const eyeShift = options.facing === 'left' ? -1 : options.facing === 'right' ? 1 : 0;
    px(ctx, x + 4 + eyeShift, y + 4, 1, 1, '#0f172a');
    px(ctx, x + 7 + eyeShift, y + 4, 1, 1, '#0f172a');
  }

  // Carrying handoff envelope when delivering work
  if (options.status === 'handoff') {
    px(ctx, x + 9, y + 7, 5, 4, '#fef3c7');
    px(ctx, x + 10, y + 8, 3, 1, '#f59e0b');
  }

  // Crisp nameplate below character
  const label = options.name.slice(0, 10);
  ctx.font = 'bold 5px monospace';
  const textW = Math.max(18, ctx.measureText(label).width + 4);
  const pillX = Math.round(centerX - textW / 2);
  const pillY = Math.round(centerY + 8);
  px(ctx, pillX, pillY, textW, 7, options.selected ? '#f59e0b' : 'rgba(15, 23, 42, 0.82)');
  ctx.fillStyle = options.selected ? '#0f172a' : '#f8fafc';
  ctx.fillText(label, pillX + 2, pillY + 5.2);

  // Status bubble above head
  drawStatusBubble(ctx, centerX, y - 3, options.status, options.time);
}

export function drawStatusBubble(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  status: AgentStatus,
  time: number
): void {
  if (status === 'idle' || status === 'walking_to_desk') return;

  const floatY = Math.round(Math.sin(time * 5) * 1.2);
  const bx = Math.round(centerX - 6);
  const by = Math.round(topY - 9 + floatY);

  if (status === 'working') {
    px(ctx, bx, by, 12, 8, '#0f172a');
    px(ctx, bx + 1, by + 1, 10, 6, '#e0f2fe');
    const dot = Math.floor(time * 4) % 3;
    px(ctx, bx + 3, by + 3, 1, 2, dot === 0 ? '#0284c7' : '#94a3b8');
    px(ctx, bx + 5, by + 3, 1, 2, dot === 1 ? '#0284c7' : '#94a3b8');
    px(ctx, bx + 7, by + 3, 1, 2, dot === 2 ? '#0284c7' : '#94a3b8');
    return;
  }

  if (status === 'waiting_approval') {
    const flash = Math.floor(time * 3) % 2 === 0;
    px(ctx, bx, by, 12, 9, '#78350f');
    px(ctx, bx + 1, by + 1, 10, 7, flash ? '#fbbf24' : '#fde047');
    px(ctx, bx + 5, by + 2, 2, 3, '#0f172a');
    px(ctx, bx + 5, by + 6, 2, 1, '#0f172a');
    return;
  }

  if (status === 'completed') {
    px(ctx, bx, by, 12, 8, '#064e3b');
    px(ctx, bx + 1, by + 1, 10, 6, '#34d399');
    px(ctx, bx + 3, by + 4, 2, 1, '#064e3b');
    px(ctx, bx + 5, by + 5, 1, 1, '#064e3b');
    px(ctx, bx + 6, by + 3, 2, 1, '#064e3b');
    px(ctx, bx + 8, by + 2, 1, 1, '#064e3b');
    return;
  }

  if (status === 'error') {
    px(ctx, bx, by, 12, 8, '#7f1d1d');
    px(ctx, bx + 1, by + 1, 10, 6, '#f87171');
    px(ctx, bx + 4, by + 2, 1, 1, '#ffffff');
    px(ctx, bx + 7, by + 2, 1, 1, '#ffffff');
    px(ctx, bx + 5, by + 3, 2, 2, '#ffffff');
    px(ctx, bx + 4, by + 5, 1, 1, '#ffffff');
    px(ctx, bx + 7, by + 5, 1, 1, '#ffffff');
  }
}

export function getDeskLayout(slot: number): DeskSlotLayout {
  return DESK_SLOTS[slot] ?? DESK_SLOTS[0];
}
