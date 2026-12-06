import * as THREE from 'three';
import type { AgentStatus, AvatarId, SceneId } from '@/lib/types';

export interface LiveKpiAgent {
  name: string;
  role: string;
  status: AgentStatus;
}

export type FloorZoneKind =
  | 'slate_grid'
  | 'walnut_herringbone'
  | 'oak_planks'
  | 'lego_baseplate'
  | 'turf_green';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createFloorZoneTexture(
  kind: FloorZoneKind,
  repeatX = 4,
  repeatY = 3
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);

  if (kind === 'slate_grid') {
    // Corsenta dark slate architectural tiles with subtle metallic specular seams
    ctx.fillStyle = '#1b2333';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 128) {
      for (let x = 0; x < 1024; x += 128) {
        const alt = ((x + y) / 128) % 2 === 0;
        ctx.fillStyle = alt ? '#1f2839' : '#18202f';
        ctx.fillRect(x + 2, y + 2, 124, 124);
      }
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }
  } else if (kind === 'walnut_herringbone') {
    // Rich executive walnut planks
    ctx.fillStyle = '#5f432c';
    ctx.fillRect(0, 0, 1024, 1024);
    const tones = ['#6e4d33', '#5a3e28', '#785539', '#64462e'];
    for (let row = 0; row < 24; row++) {
      const y = (row * 1024) / 24;
      const h = 1024 / 24;
      ctx.fillStyle = tones[row % tones.length];
      ctx.fillRect(0, y, 1024, h - 2);
      ctx.fillStyle = 'rgba(30, 18, 10, 0.28)';
      ctx.fillRect(0, y + h - 2, 1024, 2);
      const seam = ((row * 271) % 780) + 90;
      ctx.fillRect(seam, y, 2, h);
    }
  } else if (kind === 'oak_planks') {
    // Warm Scandinavian honey oak planks (Kien Tran / Xindelabs studio)
    ctx.fillStyle = '#d7bf9b';
    ctx.fillRect(0, 0, 1024, 1024);
    const tones = ['#dcc4a1', '#d1b58e', '#e3cca9', '#d5ba95'];
    for (let row = 0; row < 24; row++) {
      const y = (row * 1024) / 24;
      const h = 1024 / 24;
      ctx.fillStyle = tones[row % tones.length];
      ctx.fillRect(0, y, 1024, h - 2);
      // Subtle grain streaks
      ctx.fillStyle = 'rgba(130, 95, 55, 0.08)';
      ctx.fillRect((row * 97) % 500, y + 10, 420, 3);
      ctx.fillStyle = 'rgba(115, 82, 48, 0.22)';
      ctx.fillRect(0, y + h - 2, 1024, 2);
      const seam = ((row * 193) % 820) + 80;
      ctx.fillRect(seam, y, 2, h);
    }
  } else if (kind === 'lego_baseplate') {
    // Tactile LEGO studded baseplate (#dfe3ea with 3D-lit beveled studs!)
    ctx.fillStyle = '#cfd7e3';
    ctx.fillRect(0, 0, 1024, 1024);
    const step = 64; // 16x16 studs per tile
    for (let y = 0; y < 1024; y += step) {
      for (let x = 0; x < 1024; x += step) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, step, step);
        const cx = x + step / 2;
        const cy = y + step / 2;
        // Shadow crescent bottom-right
        ctx.fillStyle = 'rgba(71, 85, 105, 0.28)';
        ctx.beginPath();
        ctx.arc(cx + 2.5, cy + 3, 14, 0, Math.PI * 2);
        ctx.fill();
        // Raised stud disc
        ctx.fillStyle = '#e0e6ef';
        ctx.beginPath();
        ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
        ctx.fill();
        // Top-left specular highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 12.2, Math.PI * 0.85, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  } else {
    // Soft green turf carpet for ping-pong / recreation
    ctx.fillStyle = '#25794d';
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    for (let y = 0; y < 1024; y += 64) {
      if ((y / 64) % 2 === 0) ctx.fillRect(0, y, 1024, 64);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createFloorTexture(sceneId: SceneId): THREE.CanvasTexture {
  if (sceneId === 'tower') return createFloorZoneTexture('slate_grid', 6, 4.5);
  if (sceneId === 'studio') return createFloorZoneTexture('oak_planks', 5, 4);
  return createFloorZoneTexture('lego_baseplate', 4, 3);
}

export function createBrickWallSeamTexture(baseHex = '#e6e4de'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rh = 256 / rows;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = (r % 2) * 32;
    for (let x = offset; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rh);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCampusGrassTexture(isDark: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = isDark ? '#182c28' : '#6da85b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle manicured lawn stripes
  ctx.fillStyle = isDark ? '#1d3530' : '#78b465';
  for (let x = 0; x < 512; x += 64) {
    if ((x / 64) % 2 === 0) ctx.fillRect(x, 0, 64, 512);
  }
  // Micro organic speckles
  ctx.fillStyle = isDark ? 'rgba(110, 231, 183, 0.05)' : 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 650; i++) {
    const sx = (i * 197) % 512;
    const sy = (i * 313) % 512;
    ctx.fillRect(sx, sy, 3, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCuttingMatTexture(isDark: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 768);
  ctx.fillStyle = isDark ? '#0f292e' : '#134e4a';
  ctx.fillRect(0, 0, 1024, 768);

  const margin = 36;
  const gw = 1024 - margin * 2;
  const gh = 768 - margin * 2;
  const step = 32;

  // Fine technical grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = margin; x <= 1024 - margin; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, 768 - margin);
    ctx.stroke();
  }
  for (let y = margin; y <= 768 - margin; y += step) {
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(1024 - margin, y);
    ctx.stroke();
  }

  // Bold major 4-unit grid lines + outer frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, margin, gw, gh);
  for (let x = margin; x <= 1024 - margin; x += step * 4) {
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, 768 - margin);
    ctx.stroke();
  }
  for (let y = margin; y <= 768 - margin; y += step * 4) {
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(1024 - margin, y);
    ctx.stroke();
  }

  // Outer measurement ruler ticks & angle guides
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 1.5;
  for (let x = margin; x <= 1024 - margin; x += 16) {
    const major = (x - margin) % 64 === 0;
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, margin - (major ? 14 : 7));
    ctx.moveTo(x, 768 - margin);
    ctx.lineTo(x, 768 - margin + (major ? 14 : 7));
    ctx.stroke();
  }
  for (let y = margin; y <= 768 - margin; y += 16) {
    const major = (y - margin) % 64 === 0;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(margin - (major ? 14 : 7), y);
    ctx.moveTo(1024 - margin, y);
    ctx.lineTo(1024 - margin + (major ? 14 : 7), y);
    ctx.stroke();
  }

  // Corner 45-degree diagonal guide lines & scale watermark
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(margin, margin + 128);
  ctx.lineTo(margin + 128, margin);
  ctx.moveTo(1024 - margin - 128, 768 - margin);
  ctx.lineTo(1024 - margin, 768 - margin - 128);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('PIXELOPS · SCALE 1:48 · SELF-HEALING MAT', 1024 - margin - 12, 768 - margin - 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(2, 6, 23, 0.52)');
  g.addColorStop(0.55, 'rgba(2, 6, 23, 0.22)');
  g.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickKeyboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  ctx.fillStyle = '#0f172a';
  const rows = 5;
  const cols = 14;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (r === rows - 1 && col >= 4 && col <= 9) {
        if (col === 4) ctx.fillRect(14 + col * 16.5, 16 + r * 20, 96, 14);
        continue;
      }
      ctx.fillRect(14 + col * 16.5, 16 + r * 20, 13, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCharacterFaceTexture(
  skinHex: string,
  avatarId: AvatarId,
  isBrick: boolean,
  hasGlasses = false
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Warm cheek blush
  ctx.fillStyle = isBrick ? 'rgba(239, 68, 68, 0.14)' : 'rgba(244, 114, 182, 0.16)';
  ctx.beginPath();
  ctx.arc(64, 152, 16, 0, Math.PI * 2);
  ctx.arc(192, 152, 16, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows (cleanly centered below hairline)
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = isBrick ? 10 : 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.quadraticCurveTo(84, 86, 102, 94);
  ctx.moveTo(154, 94);
  ctx.quadraticCurveTo(172, 86, 192, 96);
  ctx.stroke();

  // Expressive Eyes with bright white catchlights
  const eyeY = 128;
  const eyeRadius = isBrick ? 14 : 15;
  for (const ex of [84, 172]) {
    if (!isBrick) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 18, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 4.5, eyeY - 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Printed sleek glasses frame on LEGO minifigure faces for extra crispness
  if (hasGlasses) {
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.strokeRect(56, 104, 56, 46);
    ctx.strokeRect(144, 104, 56, 46);
    ctx.beginPath();
    ctx.moveTo(112, 125);
    ctx.lineTo(144, 125);
    ctx.stroke();
  }

  // Expression / Smile
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (avatarId === 'violet' || avatarId === 'emerald') {
    ctx.moveTo(100, 180);
    ctx.quadraticCurveTo(132, 192, 158, 174);
  } else {
    ctx.moveTo(98, 174);
    ctx.quadraticCurveTo(128, 200, 158, 174);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCharacterTorsoTexture(
  avatarId: AvatarId,
  shirtHex: string,
  accentHex: string,
  isBrick: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = shirtHex;
  ctx.fillRect(0, 0, 256, 256);

  if (avatarId === 'cobalt' || avatarId === 'amber') {
    // Crisp blazer + white shirt V + tie/lapels (Michael / Executive look!)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(88, 0);
    ctx.lineTo(168, 0);
    ctx.lineTo(128, 128);
    ctx.closePath();
    ctx.fill();

    // Tie
    ctx.fillStyle = avatarId === 'cobalt' ? '#0f172a' : '#78350f';
    ctx.beginPath();
    ctx.moveTo(120, 12);
    ctx.lineTo(136, 12);
    ctx.lineTo(142, 150);
    ctx.lineTo(128, 172);
    ctx.lineTo(114, 150);
    ctx.closePath();
    ctx.fill();

    // Jacket lapel lines & pocket
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(82, 0);
    ctx.lineTo(128, 128);
    ctx.lineTo(174, 0);
    ctx.stroke();
    ctx.fillStyle = accentHex;
    ctx.fillRect(156, 132, 34, 10);
  } else if (avatarId === 'emerald' || avatarId === 'slate') {
    // Hoodie / Tech Sweatshirt with drawstrings & ID badge
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(128, 28, 42, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(112, 40);
    ctx.lineTo(112, 118);
    ctx.moveTo(144, 40);
    ctx.lineTo(144, 118);
    ctx.stroke();
    // Pocket
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.roundRect(62, 168, 132, 58, 12);
    ctx.fill();
  } else {
    // Cardigan + inner shirt + buttons
    ctx.fillStyle = accentHex;
    ctx.fillRect(102, 0, 52, 256);
    ctx.fillStyle = '#0f172a';
    for (let y = 78; y <= 200; y += 38) {
      ctx.beginPath();
      ctx.arc(128, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle ID badge on right chest for studio/penthouse
  if (!isBrick) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(158, 86, 36, 46, 6);
    ctx.fill();
    ctx.fillStyle = '#0a84ff';
    ctx.fillRect(164, 94, 24, 14);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWallBannerTexture(
  title: string,
  subtitle: string,
  style: 'brick_dunder' | 'studio_header' | 'corsenta_logo'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 180);

  if (style === 'brick_dunder') {
    // Classic bold white serif/slab on sleek dark plaque (Dunder Mifflin tribute)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 640, 180);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 624, 164);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 320, 74);

    ctx.fillStyle = '#d4d4d8';
    ctx.font = '700 24px monospace';
    ctx.fillText(subtitle, 320, 136);
  } else if (style === 'studio_header') {
    // Kien Tran rounded cobalt-blue frosted header sign
    ctx.clearRect(0, 0, 640, 180);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(12, 16, 616, 148, 22);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(12, 16, 616, 78, [22, 22, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 44, 56);

    ctx.fillStyle = '#1e293b';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(subtitle, 44, 126);
  } else {
    // Sleek glowing Corsenta / MAGMA architectural sign
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 0, 640, 180);
    ctx.fillStyle = '#0a84ff';
    ctx.beginPath();
    ctx.roundRect(64, 44, 88, 88, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PO', 108, 90);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 72px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 180, 78);

    ctx.fillStyle = '#34d399';
    ctx.font = '700 20px monospace';
    ctx.fillText(subtitle, 184, 132);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 30; row++) {
    for (let col = 0; col < 10; col++) {
      const seed = (row * 31 + col * 17) % 14;
      const lit = seed < 5;
      ctx.fillStyle = lit
        ? seed === 0
          ? '#fde68a'
          : seed === 1
            ? '#7dd3fc'
            : '#f5d08a'
        : '#1e293b';
      ctx.fillRect(8 + col * 24, 6 + row * 17, 17, 10);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFacadeSignTexture(label = 'PIXELOPS'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#0a84ff';
  ctx.beginPath();
  ctx.roundRect(42, 30, 68, 68, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PO', 76, 66);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 58px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, 128, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDiplomaTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 180);
  ctx.fillStyle = '#f8f4e8';
  ctx.fillRect(0, 0, 256, 180);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 164);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('DIPLOMA', 128, 56);
  ctx.fillStyle = '#64748b';
  ctx.font = '600 13px sans-serif';
  ctx.fillText('PIXELOPS AI HQ', 128, 92);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(48, 114, 160, 4);
  ctx.fillRect(68, 126, 120, 4);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(204, 134, 16, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloorStencilTexture(label: string, accent: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.clearRect(0, 0, 512, 96);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(8, 14, 496, 68, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(28, 41, 42, 14, 7);
  ctx.fill();
  ctx.font = '800 34px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 86, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface LiveKpiCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export function createLiveKpiCanvas(): LiveKpiCanvas {
  const [canvas, ctx] = makeCanvas(640, 320);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function paintLiveKpiCanvas(
  kpi: LiveKpiCanvas,
  mission: string,
  agents: LiveKpiAgent[],
  elapsed: number,
  isLight: boolean
): void {
  const { ctx } = kpi;
  ctx.fillStyle = isLight ? '#0f172a' : '#080e1c';
  ctx.fillRect(0, 0, 640, 320);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 640; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 320);
    ctx.stroke();
  }

  ctx.fillStyle = '#0a84ff';
  ctx.fillRect(24, 22, 10, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px -apple-system, sans-serif';
  ctx.fillText('PIXELOPS · SALA DE DATOS', 46, 46);

  const activeCount = agents.filter(
    (a) => a.status === 'working' || a.status === 'walking_to_desk' || a.status === 'handoff'
  ).length;
  ctx.fillStyle = activeCount > 0 ? '#30d158' : '#38bdf8';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${activeCount}/${agents.length} ACTIVOS`, 616, 44);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px -apple-system, sans-serif';
  ctx.fillText((mission || 'Esperando nueva misión...').slice(0, 56), 24, 82);

  const list = agents.slice(0, 5);
  list.forEach((a, i) => {
    const ry = 114 + i * 38;
    let col = '#64748b';
    if (a.status === 'working') col = '#38bdf8';
    else if (a.status === 'waiting_approval') col = '#fbbf24';
    else if (a.status === 'completed') col = '#30d158';
    else if (a.status === 'error') col = '#f87171';

    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.beginPath();
    ctx.roundRect(24, ry - 14, 310, 30, 8);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(40, ry + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 14px -apple-system, sans-serif';
    ctx.fillText(`${a.name} · ${a.role}`.slice(0, 26), 54, ry + 6);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(256, ry - 4, 66, 10);
    const w =
      a.status === 'completed'
        ? 66
        : a.status === 'working'
          ? 24 + (Math.sin(elapsed * 5 + i) + 1) * 20
          : a.status === 'waiting_approval'
            ? 50
            : 10;
    ctx.fillStyle = col;
    ctx.fillRect(256, ry - 4, w, 10);
  });

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(356, 100, 260, 194, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#30d158';
  ctx.font = '700 28px monospace';
  const pct = Math.min(
    100,
    Math.round(
      ((agents.filter((a) => a.status === 'completed').length +
        agents.filter((a) => a.status === 'working').length * 0.5) /
        Math.max(1, agents.length)) *
        100
    )
  );
  ctx.fillText(`${pct}% SYNC`, 376, 140);

  ctx.strokeStyle = '#30d158';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const px = 376 + i * 22;
    const py = 266 - i * 9 - Math.sin(elapsed * 2 + i * 0.8) * 8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  kpi.texture.needsUpdate = true;
}

export function createMonitorLiveCanvas(): LiveKpiCanvas {
  const [canvas, ctx] = makeCanvas(256, 160);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function paintMonitorCanvas(
  mon: LiveKpiCanvas,
  status: AgentStatus,
  elapsed: number
): void {
  const { ctx } = mon;
  ctx.fillStyle =
    status === 'working'
      ? '#082032'
      : status === 'waiting_approval'
        ? '#2e1d06'
        : status === 'completed'
          ? '#072a18'
          : '#0f172a';
  ctx.fillRect(0, 0, 256, 160);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(16, 14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(30, 14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(44, 14, 4, 0, Math.PI * 2);
  ctx.fill();

  const colors = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fbbf24'];
  const idleColors = ['#38bdf8', '#60a5fa', '#818cf8', '#34d399', '#475569'];
  const lines = status === 'working' ? 8 : 6;
  const scroll = status === 'working' ? Math.floor(elapsed * 6) : 0;

  for (let i = 0; i < lines; i++) {
    const y = 34 + i * 14;
    const indent = ((i + scroll) % 3) * 14;
    const len = 45 + ((i * 37 + scroll * 19) % 120);
    ctx.fillStyle =
      status === 'waiting_approval'
        ? '#fbbf24'
        : status === 'completed'
          ? '#30d158'
          : status === 'working'
            ? colors[(i + scroll) % colors.length]
            : idleColors[i % idleColors.length];
    ctx.fillRect(16 + indent, y, Math.min(220 - indent, len), 6);
  }

  mon.texture.needsUpdate = true;
}

export function paintLoungeTvCanvas(tv: LiveKpiCanvas, elapsed: number): void {
  const { ctx } = tv;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 256, 72);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 72, 256, 88);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(108, 72);
  ctx.lineTo(148, 72);
  ctx.lineTo(220, 160);
  ctx.lineTo(36, 160);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde047';
  const offset = (elapsed * 45) % 24;
  for (let y = 74 + offset * 0.4; y < 158; y += 22) {
    ctx.fillRect(125, y, 6, 10);
  }

  const carX = 112 + Math.sin(elapsed * 2.2) * 32;
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.roundRect(carX, 126, 32, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(carX + 6, 129, 20, 6);

  tv.texture.needsUpdate = true;
}
