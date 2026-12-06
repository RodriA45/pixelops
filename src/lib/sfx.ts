export type SfxCue = 'start' | 'approval' | 'handoff' | 'complete' | 'chat';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.045
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.min(0.06, peakGain), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/** Play subtle, zero-asset Web Audio UI feedback tones when SFX toggle is enabled. */
export function playSfx(cue: SfxCue, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (cue) {
      case 'start':
        scheduleTone(ctx, 523.25, 0, 0.11, 'sine', 0.04);
        scheduleTone(ctx, 659.25, 0.07, 0.14, 'sine', 0.04);
        break;
      case 'handoff':
        scheduleTone(ctx, 440, 0, 0.08, 'triangle', 0.035);
        scheduleTone(ctx, 587.33, 0.06, 0.1, 'triangle', 0.035);
        break;
      case 'approval':
        scheduleTone(ctx, 587.33, 0, 0.13, 'sine', 0.045);
        scheduleTone(ctx, 783.99, 0.11, 0.18, 'sine', 0.045);
        break;
      case 'complete':
        scheduleTone(ctx, 523.25, 0, 0.12, 'sine', 0.045);
        scheduleTone(ctx, 659.25, 0.09, 0.12, 'sine', 0.045);
        scheduleTone(ctx, 783.99, 0.18, 0.22, 'sine', 0.05);
        break;
      case 'chat':
        scheduleTone(ctx, 698.46, 0, 0.09, 'sine', 0.035);
        break;
    }
  } catch {
    // Ignore browser autoplay / audio hardware errors cleanly
  }
}
