// Tiny WebAudio synth: footsteps, pebble clink, alarm sting, relic chime.
// Everything is generated, no audio files, no network.
let ctx = null;
export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  step: (sneak) => tone(sneak ? 90 : 130, 0.07, 'triangle', sneak ? 0.015 : 0.04, -40),
  pebble: () => { tone(1900, 0.09, 'sine', 0.06); setTimeout(() => tone(1500, 0.12, 'sine', 0.05), 70); },
  suspicious: () => tone(660, 0.16, 'square', 0.03, 220),
  alarm: () => { tone(880, 0.35, 'sawtooth', 0.07); setTimeout(() => tone(880, 0.35, 'sawtooth', 0.07), 380); },
  relic: () => [880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.07), i * 110)),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.08), i * 140)),
  caught: () => tone(220, 0.6, 'sawtooth', 0.08, -140),
};
