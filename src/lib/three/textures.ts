import * as THREE from 'three';
import type { AgentStatus, SceneId } from '@/lib/types';

export interface LiveKpiAgent {
  name: string;
  role: string;
  status: AgentStatus;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createFloorTexture(sceneId: SceneId): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  if (sceneId === 'tower') {
    // Architectural dark slate tiles with subtle micro-speckle
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        if (((x + y) / 64) % 2 === 0) ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
  } else if (sceneId === 'studio') {
    // Warm Scandinavian light oak planks
    ctx.fillStyle = '#dfd1bc';
    ctx.fillRect(0, 0, 512, 512);
    const tones = ['#d7c5ab', '#e5d8c4', '#d2be9f', '#e1d2bc'];
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      ctx.fillStyle = tones[row % tones.length];
      ctx.fillRect(0, y, 512, 30);
      ctx.fillStyle = 'rgba(120, 90, 55, 0.14)';
      ctx.fillRect(0, y + 30, 512, 2);
      const seamX = ((row * 137) % 420) + 40;
      ctx.fillRect(seamX, y, 2, 32);
    }
  } else {
    // Tactile toy-brick light warm gray studio floorplate with subtle studs
    ctx.fillStyle = '#d8dde6';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        ctx.strokeRect(x, y, 64, 64);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.12)';
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#131b2b';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 28; row++) {
    for (let col = 0; col < 10; col++) {
      const seed = (row * 31 + col * 17) % 13;
      const lit = seed < 5;
      ctx.fillStyle = lit
        ? seed === 0
          ? '#fde68a'
          : seed === 1
            ? '#7dd3fc'
            : '#f5d08a'
        : '#1e293b';
      ctx.fillRect(10 + col * 24, 8 + row * 18, 16, 10);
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
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle blue icon badge on left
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
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 164);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('DIPLOMA', 128, 56);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px sans-serif';
  ctx.fillText('PIXELOPS AI HQ', 128, 92);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(48, 114, 160, 4);
  ctx.fillRect(68, 126, 120, 4);
  // Gold seal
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
  ctx.fillStyle = accent;
  ctx.fillRect(16, 42, 40, 12);
  ctx.font = '800 40px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 72, 48);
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
  ctx.fillStyle = isLight ? '#0f172a' : '#090e1a';
  ctx.fillRect(0, 0, 640, 320);

  // Subtle grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 640; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 320);
    ctx.stroke();
  }

  // Header
  ctx.fillStyle = '#0a84ff';
  ctx.fillRect(24, 22, 10, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px -apple-system, sans-serif';
  ctx.fillText('PIXELOPS · CENTRO DE MANDO', 46, 46);

  const activeCount = agents.filter(
    (a) => a.status === 'working' || a.status === 'walking_to_desk' || a.status === 'handoff'
  ).length;
  ctx.fillStyle = activeCount > 0 ? '#30d158' : '#38bdf8';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${activeCount}/${agents.length} ACTIVOS`, 616, 44);
  ctx.textAlign = 'left';

  // Mission title
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px -apple-system, sans-serif';
  ctx.fillText((mission || 'Esperando nueva misión...').slice(0, 56), 24, 82);

  // Left: live agent rows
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

    // Animated activity bar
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

  // Right: rising glowing telemetry curve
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

  // Top macOS traffic lights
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
    const len = 45 + (((i * 37 + scroll * 19) % 120));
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
  // Mini retro sunset road racer game like IA no Seu Tempo!
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 256, 72);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 72, 256, 88);
  // Perspective road
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(108, 72);
  ctx.lineTo(148, 72);
  ctx.lineTo(220, 160);
  ctx.lineTo(36, 160);
  ctx.closePath();
  ctx.fill();

  // Animated center road stripes
  ctx.fillStyle = '#fde047';
  const offset = (elapsed * 45) % 24;
  for (let y = 74 + offset * 0.4; y < 158; y += 22) {
    ctx.fillRect(125, y, 6, 10);
  }

  // Little blue racing car swaying left & right
  const carX = 112 + Math.sin(elapsed * 2.2) * 32;
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.roundRect(carX, 126, 32, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(carX + 6, 129, 20, 6);

  tv.texture.needsUpdate = true;
}
