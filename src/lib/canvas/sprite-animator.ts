export interface AnimatedSpriteSet {
  /** 4-frame walk cycle: [strideA, passingA, strideB, passingB] */
  walkFrames: HTMLCanvasElement[];
  /** Idle standing frame */
  standIdle: HTMLCanvasElement;
  /** Idle seated frame */
  seatedIdle: HTMLCanvasElement;
  /** 2-frame active typing cycle for seated desk work */
  typingFrames: HTMLCanvasElement[];
}

/**
 * Generates clean, art-faithful 4-frame walk cycles and 2-frame typing cycles
 * directly from the high-resolution transparent 32-bit character sprites.
 */
export function buildAnimatedSpriteSet(
  standImg: HTMLImageElement,
  seatedImg: HTMLImageElement
): AnimatedSpriteSet {
  const sw = standImg.naturalWidth;
  const sh = standImg.naturalHeight;

  // Pad horizontal width so swinging feet never clip canvas bounds
  const padX = Math.ceil(sw * 0.34);
  const padTop = Math.ceil(sh * 0.06);
  const fw = sw + padX * 2;
  const fh = sh + padTop;

  const makeBlank = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return [c, ctx];
  };

  // Standing idle frame
  const [standIdle, standIdleCtx] = makeBlank(fw, fh);
  standIdleCtx.drawImage(standImg, padX, padTop);

  // Helper to synthesize a single walk stride frame by pivoting left/right legs from the hip
  // while keeping the jacket/torso overlapping cleanly above the seam.
  const buildWalkFrame = (
    leftLegDeg: number,
    rightLegDeg: number,
    torsoDropPx: number,
    torsoLeanDeg: number,
    armSwingPx: number
  ): HTMLCanvasElement => {
    const [canvas, ctx] = makeBlank(fw, fh);
    const hipY = Math.round(sh * 0.56);
    const legTop = Math.round(sh * 0.54);
    const legH = sh - legTop;
    const midX = Math.round(sw * 0.50);

    // 1. Back / Left leg half
    ctx.save();
    const leftPivotX = padX + sw * 0.36;
    const leftPivotY = padTop + hipY + torsoDropPx;
    ctx.translate(leftPivotX, leftPivotY);
    ctx.rotate((leftLegDeg * Math.PI) / 180);
    ctx.drawImage(
      standImg,
      0,
      legTop,
      midX + 3,
      legH,
      -sw * 0.36,
      legTop - hipY,
      midX + 3,
      legH
    );
    ctx.restore();

    // 2. Front / Right leg half
    ctx.save();
    const rightPivotX = padX + sw * 0.62;
    const rightPivotY = padTop + hipY + torsoDropPx;
    ctx.translate(rightPivotX, rightPivotY);
    ctx.rotate((rightLegDeg * Math.PI) / 180);
    ctx.drawImage(
      standImg,
      midX - 3,
      legTop,
      sw - (midX - 3),
      legH,
      midX - 3 - sw * 0.62,
      legTop - hipY,
      sw - (midX - 3),
      legH
    );
    ctx.restore();

    // 3. Upper body (head + torso + hips) overlapping cleanly over hip pivots
    const upperH = Math.round(sh * 0.59);
    ctx.save();
    ctx.translate(padX + sw * 0.5, padTop + hipY + torsoDropPx);
    ctx.rotate((torsoLeanDeg * Math.PI) / 180);
    ctx.drawImage(
      standImg,
      0,
      0,
      sw,
      upperH,
      -sw * 0.5 + armSwingPx * 0.25,
      -hipY,
      sw,
      upperH
    );
    ctx.restore();

    return canvas;
  };

  // 4-frame isometric walk cycle:
  // 0: right leg forward / left back, 1: passing neutral, 2: left leg forward / right back, 3: passing neutral
  const walkFrames = [
    buildWalkFrame(14, -15, 5, 1.8, 3),
    buildWalkFrame(3, -3, -2, 0.6, 0),
    buildWalkFrame(-15, 14, 5, -0.8, -3),
    buildWalkFrame(-3, 3, -2, 0.6, 0),
  ];

  // Seated idle + 2-frame active typing cycle
  const qw = seatedImg.naturalWidth;
  const qh = seatedImg.naturalHeight;
  const qPad = Math.ceil(qw * 0.08);
  const [seatedIdle, seatedIdleCtx] = makeBlank(qw + qPad * 2, qh + qPad);
  seatedIdleCtx.drawImage(seatedImg, qPad, qPad);

  const buildTypingFrame = (handShiftY: number, handShiftX: number, headNodDeg: number): HTMLCanvasElement => {
    const [canvas, ctx] = makeBlank(qw + qPad * 2, qh + qPad);
    // Base torso + legs (excluding outstretched forearm/hands area on right side)
    ctx.drawImage(seatedImg, qPad, qPad);

    // Clear the outstretched hands region cleanly and redraw shifted for crisp typing motion
    const hx = Math.round(qw * 0.62);
    const hy = Math.round(qh * 0.34);
    const hw = qw - hx;
    const hh = Math.round(qh * 0.20);

    ctx.clearRect(qPad + hx, qPad + hy, hw + qPad, hh);
    ctx.drawImage(
      seatedImg,
      hx,
      hy,
      hw,
      hh,
      qPad + hx + handShiftX,
      qPad + hy + handShiftY,
      hw,
      hh
    );

    // Subtle head nod toward monitor
    if (headNodDeg !== 0) {
      const headH = Math.round(qh * 0.31);
      ctx.clearRect(qPad, qPad, qw, headH);
      ctx.save();
      ctx.translate(qPad + qw * 0.42, qPad + headH);
      ctx.rotate((headNodDeg * Math.PI) / 180);
      ctx.drawImage(seatedImg, 0, 0, qw, headH, -qw * 0.42, -headH, qw, headH);
      ctx.restore();
    }

    return canvas;
  };

  const typingFrames = [
    buildTypingFrame(-6, 4, 1.4),
    buildTypingFrame(4, -2, -0.4),
  ];

  return {
    walkFrames,
    standIdle,
    seatedIdle,
    typingFrames,
  };
}
