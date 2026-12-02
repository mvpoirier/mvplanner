// Timer sounds made with Web Audio (no files to load). The audio context must be created from a
// click, so the Timer's Start button calls unlockAudio() first.

let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, dur: number, gain = 0.25) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Two soft notes: a warning. */
export function playChime(): void {
  unlockAudio();
  tone(880, 0, 0.6);
  tone(1175, 0.25, 0.8);
}

/** Three rising notes: a new stage starts. */
export function playStageChime(): void {
  unlockAudio();
  tone(660, 0, 0.4);
  tone(880, 0.2, 0.4);
  tone(1320, 0.4, 0.7);
}

/** About three seconds of beeps: time's up. */
export function playAlarm(): void {
  unlockAudio();
  for (let i = 0; i < 6; i++) {
    tone(988, i * 0.5, 0.2, 0.35);
    tone(988, i * 0.5 + 0.25, 0.2, 0.35);
  }
}
