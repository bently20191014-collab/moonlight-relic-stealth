// Tiny WebAudio synth: pinball dings, flipper thocks, spring launch, alarms.
// Everything is generated, no audio files, no network. A master gain +
// compressor keeps stacked bumper dings from clipping, most table sounds are
// stereo-panned to where they happen, and M mutes the whole cabinet.
let ctx = null, master = null, muted = false;
export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 6;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(comp).connect(ctx.destination);
    } catch { ctx = null; master = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function toggleMute() {
  muted = !muted;
  unlockAudio();
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
  return muted;
}
export function isMuted() { return muted; }
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, pan = 0) {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    g.connect(p); out = p;
  }
  o.connect(g); out.connect(master);
  o.start(t); o.stop(t + dur);
}
export const sfx = {
  step: (sneak) => tone(sneak ? 90 : 130, 0.07, 'triangle', sneak ? 0.015 : 0.04, -40),
  pebble: (pan = 0) => { tone(1900, 0.09, 'sine', 0.06, 0, pan); setTimeout(() => tone(1500, 0.12, 'sine', 0.05, 0, pan), 70); },
  suspicious: () => tone(660, 0.16, 'square', 0.03, 220),
  alarm: () => { tone(880, 0.35, 'sawtooth', 0.07); setTimeout(() => tone(880, 0.35, 'sawtooth', 0.07), 380); },
  relic: () => [880, 1174, 1568, 2093].forEach((f, i) => setTimeout(() => tone(f, 0.42, 'sine', 0.07), i * 110)),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.08), i * 140)),
  caught: () => tone(220, 0.6, 'sawtooth', 0.08, -140),
  bumper: (n = 0, pan = 0) => { tone(1320 + n * 90, 0.16, 'square', 0.045, 0, pan); tone(2640 + n * 120, 0.1, 'sine', 0.05, 0, pan); },
  sling: () => tone(740, 0.09, 'square', 0.05, -260),
  target: (pan = 0) => { tone(1568, 0.14, 'triangle', 0.07, 0, pan); setTimeout(() => tone(2093, 0.18, 'triangle', 0.06, 0, pan), 60); },
  rollover: (n = 0, pan = 0) => tone(1046 + n * 174, 0.2, 'sine', 0.07, 0, pan),
  flipper: () => tone(180, 0.07, 'triangle', 0.09, -90),
  launch: (power = 0.5) => tone(240 + power * 300, 0.32, 'sawtooth', 0.045, 900 + power * 900),
  drain: () => [880, 660, 440, 294].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 120)),
  knock: () => { tone(140, 0.16, 'triangle', 0.12, -60); setTimeout(() => tone(1174, 0.25, 'sine', 0.06), 90); },
  thock: () => tone(320, 0.05, 'triangle', 0.035, -140),
  blip: () => tone(990, 0.08, 'square', 0.035),
  perfect: () => [1318, 1760].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.07), i * 80)),
  closeCall: () => { tone(740, 0.14, 'sine', 0.06, -300); setTimeout(() => tone(1180, 0.24, 'triangle', 0.07), 130); },
  gem: (pan = 0) => [1568, 2093, 2637].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.06, 0, pan), i * 70)),
  chain: (n = 3) => tone(880 + n * 110, 0.2, 'triangle', 0.07, 220),
  tension: (level = 0.6) => tone(64 + level * 30, 0.16, 'sine', 0.1, -18),
};
