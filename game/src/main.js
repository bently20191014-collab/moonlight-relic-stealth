// Pinball Heist '94 — a 90s pinball table you have to sneak across.
// You are the chrome ball: spring-launch from the shooter lane, roll with
// real inertia under table gravity, work the flippers (Q/E), light bumpers,
// targets and rollover lanes for score — but every ding pulls lantern
// wardens toward the noise. Brake in shadow, hide behind cover blocks,
// throw decoy balls with the mouse, steal each table's jackpot relic and
// reach the exit ramp unseen. Roll fast enough and you can knock a warden
// flat; roll slow into one and you are caught. Drain between the flippers
// and you relaunch at a score penalty.
import { LEVELS, WORLD, WARDEN_TYPES } from './levels.js';
import { unlockAudio, sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');
let DPR = 1;
const statusEl = document.getElementById('status');
let VW = 0, VH = 0, SCALE = 1, OX = 0, OY = 0;
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 1.5); // cap fill cost on retina, still crisp
  VW = canvas.width = innerWidth * DPR;
  VH = canvas.height = innerHeight * DPR;
  SCALE = Math.min(VW / WORLD.w, VH / WORLD.h);
  OX = (VW - WORLD.w * SCALE) / 2; OY = (VH - WORLD.h * SCALE) / 2;
}
addEventListener('resize', resize); resize();

const keys = new Set();
let mouse = { x: -200, y: -200, seen: false };
const REDUCED_MOTION = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!keys.has(k)) onKey(k);
  keys.add(k); unlockAudio();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '/'].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); onKeyUp(k); });
canvas.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX * DPR - OX) / SCALE;
  mouse.y = (e.clientY * DPR - OY) / SCALE;
  mouse.seen = true;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', () => { unlockAudio(); onMouseDown(); });
addEventListener('mouseup', () => onMouseUp());

// cached dot patterns: halftone print + DMD dots without per-frame arc storms
const patternCache = {};
function dotPattern(key, spacing, r, color) {
  if (patternCache[key]) return patternCache[key];
  const c = document.createElement('canvas'); c.width = c.height = spacing;
  const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(spacing / 2, spacing / 2, r, 0, 7); g.fill();
  return patternCache[key] = ctx.createPattern(c, 'repeat');
}

// ---------- geometry helpers ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function segRect(x1, y1, x2, y2, r) {
  const [rx, ry, rw, rh] = r;
  if (x1 >= rx && x1 <= rx + rw && y1 >= ry && y1 <= ry + rh) return true;
  const edges = [[rx, ry, rx + rw, ry], [rx + rw, ry, rx + rw, ry + rh], [rx + rw, ry + rh, rx, ry + rh], [rx, ry + rh, rx, ry]];
  return edges.some(([ax, ay, bx, by]) => segSeg(x1, y1, x2, y2, ax, ay, bx, by));
}
function segSeg(x1, y1, x2, y2, x3, y3, x4, y4) {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (!d) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
function losBlocked(a, b, solids) { return solids.some((r) => segRect(a.x, a.y, b.x, b.y, r)); }
// push a circle out of AABB solids (guards / positional fix)
function collide(p, rad, solids) {
  for (const [x, y, w, h] of solids) {
    const cx = clamp(p.x, x, x + w), cy = clamp(p.y, y, y + h);
    const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
    if (d2 < rad * rad) {
      if (d2 === 0) { p.y = y - rad; continue; }
      const d = Math.sqrt(d2); p.x = cx + dx / d * rad; p.y = cy + dy / d * rad;
    }
  }
  p.x = clamp(p.x, 30, WORLD.w - 30);
  p.y = clamp(p.y, 30, WORLD.h - 30);
}
// reflect velocity off a surface with unit normal (nx,ny)
function bounce(p, nx, ny, restitution) {
  const vn = p.vx * nx + p.vy * ny;
  if (vn < 0) { p.vx -= (1 + restitution) * vn * nx; p.vy -= (1 + restitution) * vn * ny; }
  return -vn; // impact speed
}

// ---------- game state ----------
let screen = 'title'; // title | play | caught | levelDone | victory
let levelIdx = 0, level = null, player = null, guards = [];
let decoys = [], ripples = [], particles = [], floaters = [], trail = [];
let bumpers = [], targets = [], rollovers = [], flippers = [], gems = [], cameras = [], camDetect = 0, peakDetect = 0, laserCool = 0;
let ghostChain = 0, noiseChain = 0, noiseChainT = 0, gemsGot = 0, dailySeed = 0;
let hasRelic = false, pebblesLeft = 0, timeInLevel = 0, totalTime = 0, alarms = 0, seenFlash = 0;
let score = 0, multiplier = 1, targetsBonusDone = false, drains = 0;
let launching = false, charge = 0, charging = false, shake = 0, thockT = 0, bumperChain = 0, chainT = 0;
let message = '', messageT = 0, ambientT = 0, relicSparkT = 0, relicFlash = 0;
let paused = false, levelAlarms0 = 0, levelDrains0 = 0, lastBonus = null;
let levelScore0 = 0, retrying = false; // retry restores the table-start score (no relic farming)
let decoyCool = 0, stillT = 0, tensionT = 0, hintFlags = {};
let bestScore = 0;
try { bestScore = Number(localStorage.getItem('pinball-heist-94-best')) || 0; } catch { bestScore = 0; }
function saveBest() {
  if (score <= bestScore) return false;
  bestScore = score;
  try { localStorage.setItem('pinball-heist-94-best', String(bestScore)); } catch { /* private mode */ }
  return true;
}
const panOf = (x) => Math.max(-0.75, Math.min(0.75, (x / WORLD.w - 0.5) * 1.5));

function loadLevel(i) {
  levelIdx = i; level = LEVELS[i];
  player = { x: level.start[0], y: level.start[1], vx: 0, vy: 0, r: 19, angle: -Math.PI / 2, spin: 0, sneak: false, moving: false };
  guards = level.guards.map((g) => ({
    type: g.type || 'lantern',
    x: g.path[0][0], y: g.path[0][1], path: g.path, wp: 1, speed: g.speed * (g.type === 'bulwark' ? 0.85 : 1),
    angle: Math.atan2(g.path[1][1] - g.path[0][1], g.path[1][0] - g.path[0][0]),
    state: 'patrol', detect: 0, peakDetect: 0, waitT: 0, lookT: 0, tx: 0, ty: 0, baseAngle: 0, stunT: 0, walkT: Math.random() * 6, alertPop: 0,
  }));
  bumpers = level.bumpers.map((b) => ({ ...b, flash: 0 }));
  targets = level.targets.map(([x, y]) => ({ x, y, lit: false, flash: 0 }));
  rollovers = level.rollovers.map(([x, y, label]) => ({ x, y, label, lit: false, cool: 0 }));
  flippers = level.flippers.map(([x, y, side]) => ({ x, y, side, len: 78, ang: 0, pressed: false }));
  gems = (level.gems || []).map(([x, y]) => ({ x, y, got: false }));
  cameras = (level.cameras || []).map((c) => ({ ...c, angle: c.base })); camDetect = 0; peakDetect = 0;
  for (const f of flippers) f.ang = flipRest(f);
  decoys = []; ripples = []; particles = []; floaters = []; trail = [];
  hasRelic = false; multiplier = 1; targetsBonusDone = false;
  levelAlarms0 = alarms; levelDrains0 = drains; paused = false; decoyCool = 0; stillT = 0; lastBonus = null;
  if (retrying) { score = levelScore0; retrying = false; } else levelScore0 = score;
  pebblesLeft = level.pebbles; timeInLevel = 0;
  launching = true; charge = 0; charging = false;
  showMessage(level.name + ' — ' + level.sub);
  statusEl.textContent = level.name;
}
function flipRest(f) { return f.side < 0 ? 0.48 : Math.PI - 0.48; }
function flipActive(f) { return f.side < 0 ? -0.55 : Math.PI + 0.55; }
function flipTip(f) { return { x: f.x + Math.cos(f.ang) * f.len, y: f.y + Math.sin(f.ang) * f.len }; }
function showMessage(m) { message = m; messageT = 4.5; }
function solids() { return [...level.walls, ...level.crates]; }
function inShadow(p) { return level.shadows.some(([x, y, w, h]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h); }
function speedOf(p) { return Math.hypot(p.vx, p.vy); }

function addScore(amount, x, y, label) {
  const gained = amount * multiplier;
  score = Math.max(0, score + gained);
  if (x !== undefined) floaters.push({ x, y, t: 0, text: (label ? label + ' ' : '') + '+' + gained.toLocaleString('en-US') });
}
function burst(x, y, color, n = 16, power = 190) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = power * (0.3 + Math.random() * 0.9);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: 0.45 + Math.random() * 0.5, color, r: 1.6 + Math.random() * 2.6, shape: Math.random() < 0.38 ? 'star' : 'spark', rot: Math.random() * 6.28 });
  }
}
function makeNoise(x, y, radius) {
  ripples.push({ x, y, t: 0, radius });
  noiseChain = noiseChainT > 0 ? noiseChain + 1 : 1; noiseChainT = 2.5;
  if (noiseChain >= 3 && screen === 'play') { addScore(noiseChain * 100, x, y - 34, 'NOISE CHAIN x' + noiseChain); sfx.chain(noiseChain); }
  for (const g of guards) {
    const hear = radius * (g.type === 'listener' ? 1.7 : g.type === 'hound' ? 1.4 : g.type === 'bulwark' || g.type === 'sentry' || g.type === 'sniper' ? 0.8 : 1);
    if (dist(g, { x, y }) < hear && g.state !== 'chase' && g.state !== 'stunned') {
      g.state = 'investigate'; g.tx = x; g.ty = y; g.waitT = 0;
    }
  }
}

function onKey(k) {
  if (k === 'm') { const m = toggleMute(); if (screen === 'play') showMessage(m ? 'Sound off (M to unmute)' : 'Sound on'); return; }
  if (screen === 'title' && k === 'd') { const d = new Date(); dailySeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); screen = 'play'; score = 0; totalTime = 0; alarms = 0; drains = 0; ghostChain = 0; gemsGot = 0; loadLevel(LEVELS.length - 1); guards.forEach((g, i) => { const w = g.path[(dailySeed + i * 7) % g.path.length]; g.x = w[0]; g.y = w[1]; }); showMessage('DAILY SEED ' + dailySeed + ' · Grand Eclipse Finale'); }
  else if (screen === 'title' && (k === ' ' || k === 'enter')) { screen = 'play'; score = 0; totalTime = 0; alarms = 0; drains = 0; ghostChain = 0; gemsGot = 0; hintFlags = {}; loadLevel(0); }
  else if (screen === 'caught' && (k === 'r' || k === ' ')) { screen = 'play'; retrying = true; loadLevel(levelIdx); }
  else if (screen === 'levelDone' && (k === ' ' || k === 'enter')) {
    if (levelIdx + 1 < LEVELS.length) { screen = 'play'; loadLevel(levelIdx + 1); } else screen = 'victory';
  } else if (screen === 'victory' && (k === ' ' || k === 'enter')) { screen = 'title'; }
  else if (screen === 'play') {
    if (k === 'p' || k === 'escape') { paused = !paused; sfx.blip(); return; }
    if (paused) return;
    if (k === 'r') { retrying = true; loadLevel(levelIdx); }
    if (k === ' ' && launching) charging = true;
    if ((k === 'q' || k === 'z' || k === 'arrowleft') && !flippers[0].pressed) { flippers[0].pressed = true; sfx.flipper(); }
    if ((k === 'e' || k === '/' || k === 'arrowright') && !flippers[1].pressed) { flippers[1].pressed = true; sfx.flipper(); }
  }
}
function onKeyUp(k) {
  if (screen !== 'play' || paused) return;
  if (k === ' ' && launching && charging) launchBall();
  if (k === 'q' || k === 'z' || k === 'arrowleft') flippers[0].pressed = false;
  if (k === 'e' || k === '/' || k === 'arrowright') flippers[1].pressed = false;
}
function onMouseDown() {
  if (screen !== 'play') { onKey(' '); return; }
  if (paused) { paused = false; return; }
  if (launching) { charging = true; return; }
  if (pebblesLeft <= 0) { showMessage('No decoy balls left — patience, thief'); return; }
  if (decoyCool > 0) return;
  decoyCool = 0.4;
  pebblesLeft--;
  if (!hintFlags.decoy) { hintFlags.decoy = true; showMessage('Decoy away — wardens chase the clatter'); }
  const dx = mouse.x - player.x, dy = mouse.y - player.y, m = Math.max(1, Math.hypot(dx, dy));
  decoys.push({ x: player.x, y: player.y, vx: dx / m * 430, vy: dy / m * 430, r: 8, t: 0, noisy: 0 });
}
function onMouseUp() { if (screen === 'play' && launching && charging) launchBall(); }
function launchBall() {
  charging = false; launching = false;
  const power = 0.35 + charge * 0.65;
  if (charge >= 0.55 && charge <= 0.88) {
    addScore(250, player.x - 70, player.y - 90, 'PERFECT PLUNGE');
    sfx.perfect();
  }
  player.vy = -(340 + charge * 760);
  player.vx = 0;
  sfx.launch(power);
  burst(player.x, player.y + 16, '#ffd23e', 12, 130);
  charge = 0;
}
function drainBall() {
  drains++; score = Math.max(0, score - 1000);
  sfx.drain(); shake = Math.max(shake, 5);
  showMessage(hasRelic ? 'DRAINED! −1,000 · relic still in hand — relaunch' : 'DRAINED! −1,000 · hold SPACE to relaunch');
  player.x = level.start[0]; player.y = level.start[1]; player.vx = 0; player.vy = 0;
  launching = true; charge = 0; charging = false; trail = [];
}

// ---------- ball physics ----------
function ballCollide(p, isPlayer) {
  // playfield bounds (wooden cabinet rails)
  if (p.x < 30 + p.r) { p.x = 30 + p.r; bounce(p, 1, 0, 0.62); }
  if (p.x > WORLD.w - 30 - p.r) { p.x = WORLD.w - 30 - p.r; bounce(p, -1, 0, 0.62); }
  if (p.y < 30 + p.r) { p.y = 30 + p.r; bounce(p, 0, 1, 0.62); }
  const inLane = p.x > 886;
  if (inLane && p.y > 532) { p.y = 532; bounce(p, 0, -1, 0.3); }
  else if (!inLane && p.y > WORLD.h - 30 - p.r) {
    const inDrain = isPlayer && p.x > 446 && p.x < 514;
    if (!inDrain) { p.y = WORLD.h - 30 - p.r; bounce(p, 0, -1, 0.55); }
  }
  // AABB walls + cover blocks
  for (const [x, y, w, h] of solids()) {
    const cx = clamp(p.x, x, x + w), cy = clamp(p.y, y, y + h);
    let dx = p.x - cx, dy = p.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= p.r * p.r) continue;
    if (d2 === 0) { // centre inside: push out the shallow side
      const left = p.x - x, right = x + w - p.x, top = p.y - y, bot = y + h - p.y;
      const m = Math.min(left, right, top, bot);
      if (m === top) { p.y = y - p.r; bounce(p, 0, -1, 0.62); }
      else if (m === bot) { p.y = y + h + p.r; bounce(p, 0, 1, 0.62); }
      else if (m === left) { p.x = x - p.r; bounce(p, -1, 0, 0.62); }
      else { p.x = x + w + p.r; bounce(p, 1, 0, 0.62); }
      continue;
    }
    const d = Math.sqrt(d2); dx /= d; dy /= d;
    p.x = cx + dx * p.r; p.y = cy + dy * p.r;
    const impact = bounce(p, dx, dy, 0.62);
    if (isPlayer && impact > 210 && thockT <= 0) { sfx.thock(); thockT = 0.12; burst(p.x, p.y, '#cfe0ff', 5, 110); }
  }
  // angled wire rails + slingshot faces (capsule segments)
  for (const [x1, y1, x2, y2, kick] of level.rails) {
    const ex = x2 - x1, ey = y2 - y1, len2 = ex * ex + ey * ey;
    const t = clamp(((p.x - x1) * ex + (p.y - y1) * ey) / len2, 0, 1);
    const cx = x1 + ex * t, cy = y1 + ey * t;
    let dx = p.x - cx, dy = p.y - cy;
    const rr2 = p.r + 5, d2 = dx * dx + dy * dy;
    if (d2 >= rr2 * rr2 || d2 === 0) continue;
    const d = Math.sqrt(d2); dx /= d; dy /= d;
    p.x = cx + dx * rr2; p.y = cy + dy * rr2;
    const impact = bounce(p, dx, dy, kick ? 0.4 : 0.72);
    if (kick && impact > 60) {
      p.vx += dx * 300; p.vy += dy * 300 - 60;
      if (isPlayer) { sfx.sling(); addScore(150, p.x, p.y - 18, 'SLING'); burst(p.x, p.y, level.theme.neon2, 10, 160); makeNoise(p.x, p.y, 190); }
    }
  }
  // pop bumpers: bounce, score, sing loud enough to draw wardens
  for (const b of bumpers) {
    let dx = p.x - b.x, dy = p.y - b.y;
    const rr2 = p.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 >= rr2 * rr2 || d2 === 0) continue;
    const d = Math.sqrt(d2); dx /= d; dy /= d;
    p.x = b.x + dx * rr2; p.y = b.y + dy * rr2;
    bounce(p, dx, dy, 0.55);
    p.vx += dx * 330; p.vy += dy * 330;
    if (isPlayer && b.flash <= 0.12) {
      b.flash = 0.45; bumperChain = chainT > 0 ? bumperChain + 1 : 0; chainT = 1.6;
      sfx.bumper(bumperChain, panOf(b.x)); shake = Math.max(shake, 3.5);
      addScore(250 + bumperChain * 150, b.x, b.y - b.r - 8, bumperChain >= 2 ? 'COMBO' : '');
      burst(b.x + dx * b.r, b.y + dy * b.r, b.color, 18, 230);
      makeNoise(b.x, b.y, 270);
      if (!hintFlags.bumper) { hintFlags.bumper = true; showMessage('That ding draws wardens — noise is a tool and a trap'); }
    }
  }
  // standup targets
  for (const tg of targets) {
    let dx = p.x - tg.x, dy = p.y - tg.y;
    const rr2 = p.r + 15, d2 = dx * dx + dy * dy;
    if (d2 >= rr2 * rr2 || d2 === 0) continue;
    const d = Math.sqrt(d2); dx /= d; dy /= d;
    p.x = tg.x + dx * rr2; p.y = tg.y + dy * rr2;
    bounce(p, dx, dy, 0.6); p.vx += dx * 140; p.vy += dy * 140;
    if (isPlayer && tg.flash <= 0) {
      tg.flash = 0.5;
      if (!tg.lit) {
        tg.lit = true; sfx.target(panOf(tg.x)); addScore(500, tg.x, tg.y - 24, 'TARGET');
        burst(tg.x, tg.y, level.theme.accent, 14, 180);
        if (targets.every((t) => t.lit) && !targetsBonusDone) {
          targetsBonusDone = true; multiplier = Math.min(5, multiplier + 1); pebblesLeft++;
          showMessage('ALL TARGETS LIT! Multiplier ×' + multiplier + ' · +1 decoy ball');
          sfx.win();
        }
      } else { sfx.thock(); addScore(25, tg.x, tg.y - 24); }
      makeNoise(tg.x, tg.y, 210);
    }
  }
  // flippers (player ball only)
  if (isPlayer) for (const f of flippers) {
    const tip = flipTip(f);
    const ex = tip.x - f.x, ey = tip.y - f.y, len2 = ex * ex + ey * ey;
    const t = clamp(((p.x - f.x) * ex + (p.y - f.y) * ey) / len2, 0, 1);
    const cx = f.x + ex * t, cy = f.y + ey * t;
    let dx = p.x - cx, dy = p.y - cy;
    const rr2 = p.r + 9, d2 = dx * dx + dy * dy;
    if (d2 >= rr2 * rr2 || d2 === 0) continue;
    const d = Math.sqrt(d2); dx /= d; dy /= d;
    p.x = cx + dx * rr2; p.y = cy + dy * rr2;
    if (f.pressed && Math.abs(angDiff(f.ang, flipActive(f))) > 0.05) {
      // bat meets ball: launch it up-table, harder toward the tip
      p.vy = Math.min(p.vy, -(480 + t * 340));
      p.vx += -f.side * (90 + t * 190);
      burst(cx, cy, '#ffffff', 8, 140);
    } else bounce(p, dx, dy, 0.45);
  }
}

function stepBall(p, dt, isPlayer) {
  const steps = Math.max(1, Math.ceil(speedOf(p) * dt / 9));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) {
    p.x += p.vx * sdt; p.y += p.vy * sdt;
    ballCollide(p, isPlayer);
  }
}

// ---------- update ----------
function guardSees(g) {
  const d = dist(g, player);
  const spd = speedOf(player);
  if (g.type === 'hound' && d < 95 && !launching && player.x < 886 && !(player.sneak && inShadow(player)))
    return losBlocked(g, player, level.walls) ? 0.35 : 0.9;
  const typeRange = g.type === 'listener' ? 0.82 : g.type === 'bulwark' ? 1.08 : g.type === 'sentry' ? 1.15
    : g.type === 'sniper' ? 1.65 : g.type === 'drone' ? 0.95 : g.type === 'hound' ? 0.8 : 1;
  const range = (level.vision || 205) * typeRange * (player.sneak ? 0.78 : 1);
  if (d > range || launching) return 0;
  const toP = Math.atan2(player.y - g.y, player.x - g.x);
  const halfCone = g.type === 'listener' || g.type === 'drone' ? 0.45 : g.type === 'sniper' ? 0.22 : g.type === 'bulwark' || g.type === 'sentry' ? 0.78 : 0.62;
  if (Math.abs(angDiff(toP, g.angle)) > halfCone && d > 34) return 0;
  const blockers = g.type === 'drone' ? level.walls : (player.sneak || spd < 90) ? solids() : level.walls;
  if (losBlocked(g, player, blockers)) return 0;
  let rate = 1.5 - d / range;
  if (player.sneak) rate *= 0.45;
  if (inShadow(player)) rate *= g.type === 'nightvision' ? 0.55 : 0.3;
  if (spd < 60) rate *= 0.55; else if (spd > 300) rate *= 1.45; // a fast chrome ball glints
  if (g.type === 'listener' && spd > 180 && !player.sneak) rate *= 1.5; // listeners track rolling noise
  if (g.type === 'bulwark') rate *= 0.85;
  if (g.type === 'sniper') rate *= 1.5;
  if (g.type !== 'commander' && guards.some((o) => o.type === 'commander' && o.state !== 'stunned' && dist(o, g) < 270)) rate *= 1.25;
  return Math.max(0.12, rate);
}

function update(dt) {
  if (messageT > 0) messageT -= dt;
  shake = REDUCED_MOTION ? 0 : Math.max(0, shake - dt * 26);
  thockT -= dt; chainT -= dt; noiseChainT -= dt; if (noiseChainT <= 0) noiseChain = 0;
  for (const b of bumpers) b.flash = Math.max(0, b.flash - dt);
  for (const tg of targets) tg.flash = Math.max(0, tg.flash - dt);
  for (const r of rollovers) r.cool = Math.max(0, r.cool - dt);
  ambientT -= dt;
  if (ambientT <= 0) { // moon-dust motes drifting through the light
    ambientT = 0.14;
    particles.push({ x: 50 + Math.random() * 820, y: 40 + Math.random() * 500, vx: 8 + Math.random() * 22, vy: 5 + Math.random() * 14, t: 0, life: 2.6 + Math.random() * 2, color: '#cfe4ff', r: 1 + Math.random() * 1.8, shape: 'dust', rot: 0 });
  }
  if (screen === 'play' && level && !hasRelic) {
    relicSparkT -= dt;
    if (relicSparkT <= 0) {
      relicSparkT = 0.16;
      const a = Math.random() * Math.PI * 2;
      particles.push({ x: level.relic[0] + Math.cos(a) * 24, y: level.relic[1] + Math.sin(a) * 18, vx: Math.cos(a) * 26, vy: -34 - Math.random() * 30, t: 0, life: 0.9, color: '#ffe9a8', r: 1.8 + Math.random() * 2, shape: 'star', rot: Math.random() * 6.28 });
    }
  }
  for (const pt of particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.shape !== 'dust') pt.vy += 320 * dt; pt.vx *= Math.exp(-1.6 * dt); pt.rot = (pt.rot || 0) + dt * 5; }
  particles = particles.filter((pt) => pt.t < pt.life);
  for (const fl of floaters) { fl.t += dt; fl.y -= 42 * dt; }
  floaters = floaters.filter((fl) => fl.t < 1.45);
  for (const r of ripples) r.t += dt;
  ripples = ripples.filter((r) => r.t < 1.2);
  if (screen !== 'play' || paused) return;
  timeInLevel += dt; totalTime += dt;
  decoyCool = Math.max(0, decoyCool - dt);
  if (seenFlash > 0) seenFlash -= dt;
  if (relicFlash > 0) relicFlash = Math.max(0, relicFlash - dt * 1.4);

  // flippers swing fast
  for (const f of flippers) {
    const target = f.pressed ? flipActive(f) : flipRest(f);
    const step = 22 * dt;
    f.ang += clamp(angDiff(target, f.ang), -step, step);
  }

  // --- player ball ---
  const sneak = keys.has('shift') || keys.has('c');
  player.sneak = sneak && !launching;
  if (launching) {
    if (charging) charge = clamp(charge + dt * 0.85, 0, 1);
    player.x = level.start[0]; player.y = level.start[1] + charge * 14;
    player.vx = 0; player.vy = 0;
  } else {
    let ax = 0, ay = 0;
    if (keys.has('a')) ax -= 1;
    if (keys.has('d')) ax += 1;
    if (keys.has('w')) ay -= 1;
    if (keys.has('s')) ay += 1;
    player.moving = !!(ax || ay);
    const accel = sneak ? 420 : 820;
    if (player.moving) { const m = Math.hypot(ax, ay); player.vx += ax / m * accel * dt; player.vy += ay / m * accel * dt; }
    const inLane = player.x > 886;
    player.vy += (inLane ? 520 : 64) * dt; // lane has real tilt; playfield stays steerable
    if (inLane && player.y < 190) player.vx -= 1150 * dt; // top arc guides ball into play
    const damp = inLane ? 0.3 : sneak ? 3.2 : player.moving ? 0.85 : 2.6; // release WASD = auto-brake
    player.vx *= Math.exp(-damp * dt); player.vy *= Math.exp(-damp * dt);
    const cap = player.x > 886 ? 1150 : 620, spd = speedOf(player);
    if (spd > cap) { player.vx *= cap / spd; player.vy *= cap / spd; }
    stepBall(player, dt, true);
    player.spin += speedOf(player) * dt / player.r;
    if (spd > 40) player.angle = Math.atan2(player.vy, player.vx);
    trail.unshift({ x: player.x, y: player.y, t: 0 });
    if (trail.length > 16) trail.pop();
    // weak launch falls back to the plunger
    if (player.x > 886 && player.y > 500 && speedOf(player) < 60) { launching = true; charge = 0; showMessage('Weak plunge — hold SPACE longer'); }
    // drain between the flippers
    if (player.y > WORLD.h - 26 && player.x > 446 && player.x < 514) { drainBall(); return; }
    // fast ball is heard
    if (spd > 310) for (const g of guards) {
      if (g.state === 'patrol' && dist(g, player) < 105 && !losBlocked(g, player, level.walls)) {
        g.state = 'suspicious'; g.tx = player.x; g.ty = player.y; g.lookT = 1.4; sfx.suspicious();
      }
    }
    // rollover lanes
    for (const r of rollovers) {
      if (r.cool <= 0 && dist(player, r) < 24) {
        r.cool = 1.2;
        if (!r.lit) {
          r.lit = true;
          sfx.rollover(rollovers.filter((o) => o.lit).length - 1, panOf(r.x));
          addScore(1000, r.x, r.y - 26, r.label);
          burst(r.x, r.y, level.theme.neon, 12, 150);
          if (rollovers.every((o) => o.lit)) {
            addScore(10000, WORLD.w / 2, 150, 'WORD BONUS');
            pebblesLeft++; rollovers.forEach((o) => { o.lit = false; });
            showMessage('LANES COMPLETE! +10,000 ×' + multiplier + ' · +1 decoy ball');
            sfx.win();
          }
        }
      }
    }
  }
  for (const tr of trail) tr.t += dt;
  trail = trail.filter((tr) => tr.t < 0.32);
  if (!launching && speedOf(player) < 18) {
    stillT += dt;
    if (stillT > 4 && !hintFlags.still) { hintFlags.still = true; showMessage('Ball parked — WASD nudges, SHIFT sneaks, click throws a decoy'); }
  } else stillT = 0;
  if (!hintFlags.shadow && player.sneak && inShadow(player)) {
    hintFlags.shadow = true; showMessage('Hidden in shadow — wardens barely see a still, sneaking ball');
  }

  // --- decoy balls roll, bounce and clatter ---
  for (const d of decoys) {
    d.t += dt; d.noisy -= dt;
    d.vy += 64 * dt;
    d.vx *= Math.exp(-0.7 * dt); d.vy *= Math.exp(-0.7 * dt);
    stepBall(d, dt, false);
    if (d.noisy <= 0 && speedOf(d) > 120) { d.noisy = 0.55; makeNoise(d.x, d.y, 240); sfx.pebble(panOf(d.x)); }
  }
  decoys = decoys.filter((d) => d.t < 6 && speedOf(d) > 24);

  // --- security cameras (Zone II+): rotating sweep, shadow/sneak defeats it ---
  for (const cam of cameras) {
    cam.angle = cam.base + Math.sin(timeInLevel * cam.speed + cam.x) * cam.sweep;
    const d = dist(cam, player);
    const seen = !launching && d < 200 && Math.abs(angDiff(Math.atan2(player.y - cam.y, player.x - cam.x), cam.angle)) < 0.35
      && !losBlocked(cam, player, level.walls) && !(inShadow(player) && player.sneak);
    if (seen) camDetect = Math.min(1, camDetect + dt * (player.sneak ? 0.35 : 0.7));
  }
  if (cameras.length) {
    if (!cameras.some((cam) => dist(cam, player) < 200)) camDetect = Math.max(0, camDetect - dt * 0.4);
    peakDetect = Math.max(peakDetect, camDetect, ...guards.map((g) => g.detect));
    if (camDetect >= 1) {
      camDetect = 0.4; alarms++; sfx.alarm(); seenFlash = 0.6;
      showMessage('CAMERA ALARM! Wardens converging');
      for (const g of guards) if (g.state !== 'stunned') { g.state = 'investigate'; g.tx = player.x; g.ty = player.y; }
    }
  }
  laserCool = Math.max(0, laserCool - dt);
  if (!launching && laserCool <= 0) for (const [x1, y1, x2, y2] of (level.lasers || [])) {
    const ex = x2 - x1, ey = y2 - y1, tt = clamp(((player.x - x1) * ex + (player.y - y1) * ey) / (ex * ex + ey * ey), 0, 1);
    const dd = Math.hypot(player.x - (x1 + ex * tt), player.y - (y1 + ey * tt));
    if (dd < 12 && !(player.sneak && speedOf(player) < 130)) {
      laserCool = 3; alarms++; sfx.alarm(); seenFlash = 0.5;
      showMessage('LASER TRIPPED! Sneak slowly under beams');
      for (const g of guards) if (g.state !== 'stunned') { g.state = 'investigate'; g.tx = player.x; g.ty = player.y; }
      break;
    }
  }
  // --- wardens ---
  for (const g of guards) {
    if (g.state === 'stunned') {
      g.stunT -= dt; g.detect = 0;
      if (g.stunT <= 0) g.state = 'patrol';
      continue;
    }
    const see = guardSees(g);
    g.peakDetect = Math.max(g.peakDetect || 0, g.detect);
    if (see > 0) {
      const before = g.detect;
      g.detect = Math.min(1, g.detect + see * dt * 0.60);
      if (before < 0.35 && g.detect >= 0.35) {
        sfx.suspicious(); g.alertPop = 1;
        if (!hintFlags.spotted) { hintFlags.spotted = true; showMessage('Spotted! Break line of sight — crates and shadow hide you'); }
      }
      if (g.detect >= 1 && g.state !== 'chase') { g.state = 'chase'; alarms++; sfx.alarm(); seenFlash = 0.6; g.alertPop = 1; }
      if (g.state === 'chase' || g.detect > 0.55) { g.tx = player.x; g.ty = player.y; }
    } else {
      g.detect = Math.max(0, g.detect - dt * (g.type === 'tracker' ? 0.06 : g.state === 'chase' ? 0.12 : inShadow(player) ? 0.55 : 0.3));
      if (g.state !== 'chase' && g.peakDetect > 0.68 && g.detect < 0.18) {
        g.peakDetect = 0;
        addScore(500, player.x, player.y - 40, 'CLOSE CALL');
        sfx.closeCall();
      }
      if (g.detect < 0.1) g.peakDetect = Math.min(g.peakDetect, g.detect);
      if (g.state === 'chase' && g.detect <= 0.25) { g.state = 'suspicious'; g.lookT = 2.2; }
    }
    let moveTo = null, speed = g.speed;
    if (g.state === 'patrol') {
      moveTo = g.path[g.wp];
      if (dist(g, { x: moveTo[0], y: moveTo[1] }) < 8) {
        g.waitT += dt;
        g.baseAngle = g.angle;
        g.angle = g.baseAngle + Math.sin(timeInLevel * (g.type === 'sentry' || g.type === 'sniper' ? 0.65 : 0.9) + g.x) * (g.type === 'sentry' ? 1.15 : g.type === 'sniper' ? 0.8 : 0.7);
        if (g.waitT > 1.4) { g.waitT = 0; g.wp = (g.wp + 1) % g.path.length; }
        moveTo = null;
      }
    } else if (g.state === 'investigate') {
      moveTo = [g.tx, g.ty]; speed = g.speed * 1.35;
      if (dist(g, { x: g.tx, y: g.ty }) < 16) {
        g.waitT += dt; g.angle += Math.sin(timeInLevel * 2.2) * dt * 1.6;
        if (g.waitT > 2.4) { g.state = 'patrol'; g.waitT = 0; }
        moveTo = null;
      }
    } else if (g.state === 'suspicious') {
      const want = Math.atan2(g.ty - g.y, g.tx - g.x);
      g.angle += clamp(angDiff(want, g.angle), -2.4 * dt, 2.4 * dt);
      g.lookT -= dt;
      if (g.lookT <= 0 && g.detect < 0.3) g.state = 'patrol';
    } else if (g.state === 'chase') {
      moveTo = [g.tx, g.ty];
      speed = g.type === 'hound' ? 200 : g.type === 'tracker' ? 188 : g.type === 'drone' ? 186 : g.type === 'listener' ? 180 : g.type === 'bulwark' ? 156 : g.type === 'commander' ? 160 : 172;
      if (g.type === 'sentry' || g.type === 'sniper') { moveTo = null; g.angle += clamp(angDiff(Math.atan2(player.y - g.y, player.x - g.x), g.angle), -2.2 * dt, 2.2 * dt); }
    }
    g.alertPop = Math.max(0, g.alertPop - dt * 3);
    if (moveTo) {
      g.walkT += dt * (g.state === 'chase' ? 13 : 8.5);
      const want = Math.atan2(moveTo[1] - g.y, moveTo[0] - g.x);
      g.angle += clamp(angDiff(want, g.angle), -3.2 * dt, 3.2 * dt);
      g.x += Math.cos(g.angle) * speed * dt;
      g.y += Math.sin(g.angle) * speed * dt;
      if (g.type !== 'drone') collide(g, 19, solids());
    }
    // contact: fast ball knocks the warden flat, slow ball gets grabbed
    if (!launching && player.x < 886 && dist(g, player) < 38) { // shooter lane is safe
      const knockNeed = g.type === 'bulwark' ? 470 : g.type === 'tracker' || g.type === 'commander' ? 400 : g.type === 'drone' ? 380 : g.type === 'hound' ? 300 : 330;
      if (speedOf(player) > knockNeed) {
        g.state = 'stunned'; g.stunT = g.type === 'bulwark' ? 1.8 : 2.6; g.detect = 0;
        sfx.knock(); shake = Math.max(shake, 4);
        addScore(g.type === 'bulwark' || g.type === 'commander' ? 2000 : 1000, g.x, g.y - 44, WARDEN_TYPES[g.type].label.toUpperCase() + ' DOWN');
        burst(g.x, g.y, '#ffd23e', 20, 220);
        player.vx *= 0.55; player.vy *= 0.55;
      } else if (g.state === 'chase') {
        screen = 'caught'; sfx.caught(); return;
      }
    }
  }

  // tension pulse while any warden is close to certain
  tensionT -= dt;
  const maxDetect = guards.reduce((m, g) => Math.max(m, g.state === 'stunned' ? 0 : g.detect), 0);
  if (maxDetect > 0.55 && tensionT <= 0) { tensionT = maxDetect > 0.85 ? 0.42 : 0.7; sfx.tension(maxDetect); }

  for (const gem of gems) if (!gem.got && !launching && dist(player, gem) < 36) {
    gem.got = true; gemsGot++; addScore(2500, gem.x, gem.y - 30, 'MINOR RELIC'); sfx.gem(panOf(gem.x)); burst(gem.x, gem.y, '#5affbe', 18, 200);
  }
  // jackpot relic & exit ramp
  const relic = { x: level.relic[0], y: level.relic[1] };
  const exit = { x: level.exit[0], y: level.exit[1] };
  if (!hasRelic && !launching && dist(player, relic) < 46) {
    hasRelic = true; sfx.relic(); relicFlash = 1; shake = Math.max(shake, 6);
    addScore(10000, relic.x, relic.y - 44, 'JACKPOT');
    burst(relic.x, relic.y, '#ffe9a8', 42, 300);
    showMessage(level.relicName + ' stolen! Roll to the EXIT RAMP — unseen');
    for (const g of guards) if (g.state === 'patrol') g.speed *= 1.12;
  }
  if (hasRelic && dist(player, exit) < 50) {
    const levelAlarms = alarms - levelAlarms0;
    const unseen = levelAlarms === 0;
    const par = level.par || 90;
    const timeBonus = Math.min(4000, Math.max(0, Math.round((par - timeInLevel) * 40 / 50) * 50));
    ghostChain = unseen ? ghostChain + 1 : 0;
    const ghostBonus = unseen ? ghostChain * 2500 : 0;
    const bonus = (unseen ? 5000 : 1000) + ghostBonus;
    lastBonus = { unseen, bonus, timeBonus, par, levelAlarms, levelDrains: drains - levelDrains0, ghostChain };
    addScore(bonus + timeBonus, exit.x + 40, exit.y - 50, unseen ? 'UNSEEN BONUS' : 'ESCAPE BONUS');
    screen = 'levelDone'; sfx.win(); burst(exit.x, exit.y, '#5affbe', 36, 280);
    if (levelIdx + 1 >= LEVELS.length) saveBest();
  } else if (!hasRelic && dist(player, exit) < 50 && !launching) {
    showMessage('The exit ramp waits — jackpot first');
  }
}

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function conePath(g, range) {
  const half = g.type === 'listener' || g.type === 'drone' ? 0.45 : g.type === 'sniper' ? 0.22 : g.type === 'bulwark' || g.type === 'sentry' ? 0.78 : 0.62, steps = 26;
  ctx.beginPath(); ctx.moveTo(g.x, g.y);
  for (let i = 0; i <= steps; i++) {
    const a = g.angle - half + (2 * half * i) / steps;
    let d = range;
    for (let s = 12; s < range; s += 10) {
      const px = g.x + Math.cos(a) * s, py = g.y + Math.sin(a) * s;
      if (level.walls.some(([x, y, w, h]) => px >= x && px <= x + w && py >= y && py <= y + h)) { d = s; break; }
    }
    ctx.lineTo(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d);
  }
  ctx.closePath();
}
function neonText(text, x, y, size, color, align = 'center') {
  ctx.textAlign = align;
  ctx.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif';
  ctx.shadowColor = color; ctx.shadowBlur = 16;
  ctx.lineWidth = Math.max(2, size / 9); ctx.strokeStyle = 'rgba(4,4,18,0.72)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
}

// The playfield art is rich but mostly static: bake it once per table to an
// offscreen canvas (software-rendered/headless browsers choke on hundreds of
// shadowBlur + gradient draws per frame). Chase lamps and wall light strips
// stay dynamic on top.
let bakingTable = false, tableCache = null, tableCacheKey = '';
function drawTableCached(t) {
  const key = levelIdx + ':' + level.name;
  if (tableCacheKey !== key) {
    tableCacheKey = key;
    tableCache = document.createElement('canvas');
    tableCache.width = WORLD.w * 1.5; tableCache.height = WORLD.h * 1.5;
    const mainCtx = ctx;
    ctx = tableCache.getContext('2d');
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    bakingTable = true;
    drawTable(0);
    bakingTable = false;
    ctx = mainCtx;
  }
  ctx.drawImage(tableCache, 0, 0, WORLD.w, WORLD.h);
  // dynamic chase lamps
  const th = level.theme;
  for (let i = 0; i < 28; i++) {
    const x = 70 + (i % 14) * 62, y = i < 14 ? 544 : 86;
    const on = Math.floor(t * 3 + i) % 3 === 0;
    if (on) { ctx.fillStyle = 'rgba(255,220,140,0.28)'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); }
    ctx.fillStyle = on ? th.accent : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  }
  // pulsing centre light strips on the chrome rails
  for (const [x, y, w, h] of level.walls) {
    const horiz = w >= h;
    ctx.strokeStyle = th.neon2; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 4 + x);
    ctx.beginPath();
    if (horiz) { ctx.moveTo(x + 6, y + h / 2); ctx.lineTo(x + w - 6, y + h / 2); }
    else { ctx.moveTo(x + w / 2, y + 6); ctx.lineTo(x + w / 2, y + h - 6); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
}
function drawTable(t) {
  const th = level.theme;
  // wooden cabinet
  const wood = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  wood.addColorStop(0, '#6b3d1e'); wood.addColorStop(0.5, '#8a5427'); wood.addColorStop(1, '#5a3216');
  ctx.fillStyle = wood; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = 'rgba(40,20,6,0.55)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) { // wood grain
    const y = (i * 47) % WORLD.h;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(300, y + 6, 640, y - 6, WORLD.w, y + 3); ctx.stroke();
  }
  // playfield felt
  const felt = ctx.createRadialGradient(460, 270, 90, 460, 300, 720);
  felt.addColorStop(0, th.felt); felt.addColorStop(1, th.felt2);
  ctx.fillStyle = felt; rr(22, 22, WORLD.w - 44, WORLD.h - 44, 26); ctx.fill();
  ctx.save(); rr(22, 22, WORLD.w - 44, WORLD.h - 44, 26); ctx.clip();
  // halftone dot print
  ctx.fillStyle = dotPattern('felt', 26, 2.1, 'rgba(255,255,255,0.05)');
  ctx.fillRect(30, 30, WORLD.w - 60, WORLD.h - 60);
  // big playfield art per table
  ctx.save(); ctx.translate(460, 300); ctx.globalAlpha = 0.16;
  if (th.art === 'burst') {
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI / 12);
      ctx.fillStyle = i % 2 ? th.neon : th.accent;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(430, -26); ctx.lineTo(430, 26); ctx.closePath(); ctx.fill();
    }
  } else if (th.art === 'planet') {
    ctx.fillStyle = th.neon; ctx.beginPath(); ctx.arc(0, -30, 130, 0, 7); ctx.fill();
    ctx.strokeStyle = th.accent; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.ellipse(0, -30, 240, 58, -0.32, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) { const a = i * 2.399, r = 150 + (i * 53) % 260; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.72, 2.6, 0, 7); ctx.fill(); }
  } else if (th.art === 'moon') {
    // blood-moon eclipse over a rooftop skyline
    const mg = ctx.createRadialGradient(0, -120, 20, 0, -120, 300);
    mg.addColorStop(0, 'rgba(255,233,168,0.95)'); mg.addColorStop(0.45, 'rgba(255,90,122,0.55)'); mg.addColorStop(1, 'rgba(255,90,122,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -120, 300, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, -120, 118, 0, 7); ctx.fill();
    ctx.fillStyle = th.felt; ctx.beginPath(); ctx.arc(46, -146, 104, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) { const a = i * 2.399, r = 140 + (i * 61) % 300; ctx.globalAlpha = 0.35 + (i % 5) * 0.13; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7 - 40, 1.6 + (i % 3), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#02040f';
    for (let i = 0; i < 11; i++) { const bw = 62 + (i * 37) % 46, bh = 70 + (i * 53) % 120; ctx.fillRect(-430 + i * 82, 300 - bh, bw, bh); }
  } else {
    ctx.strokeStyle = th.accent; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(0, 0, 185, 0, 7); ctx.stroke();
    ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 140, 0, 7); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      ctx.fillStyle = th.neon;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 185, Math.sin(a) * 185, 13, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  // insert lamps blinking in chase pattern (dynamic layer when cached)
  for (let i = 0; !bakingTable && i < 28; i++) {
    const x = 70 + (i % 14) * 62, y = i < 14 ? 544 : 86;
    const on = Math.floor(t * 3 + i) % 3 === 0;
    ctx.fillStyle = on ? th.accent : 'rgba(255,255,255,0.14)';
    ctx.shadowColor = th.accent; ctx.shadowBlur = on ? 12 : 0;
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // moonlight: crescent, drifting beams and a soft top-left light wash
  ctx.save();
  const wash = ctx.createRadialGradient(150, 40, 30, 150, 40, 760);
  wash.addColorStop(0, 'rgba(190,220,255,0.20)'); wash.addColorStop(0.55, 'rgba(140,180,255,0.07)'); wash.addColorStop(1, 'rgba(140,180,255,0)');
  ctx.fillStyle = wash; ctx.fillRect(22, 22, WORLD.w - 44, WORLD.h - 44);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const bx = 150 + i * 250 + Math.sin(t * 0.35 + i * 2.1) * 26;
    const beam = ctx.createLinearGradient(bx, 20, bx + 230, 580);
    beam.addColorStop(0, 'rgba(200,228,255,0.13)'); beam.addColorStop(1, 'rgba(200,228,255,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(bx, 22); ctx.lineTo(bx + 92, 22); ctx.lineTo(bx + 330, 578); ctx.lineTo(bx + 170, 578); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // crescent moon in the top-left corner of every table
  ctx.fillStyle = '#f4f9ff'; ctx.shadowColor = '#bcd8ff'; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.arc(96, 86, 27, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = th.felt; ctx.beginPath(); ctx.arc(110, 76, 23, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 36; i++) {
    const sx = 60 + (i * 173) % 800, sy = 44 + (i * 97) % 500;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.7 + i * 1.3));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // shadow alcoves (dark = safe)
  for (const [x, y, w, h] of level.shadows) {
    ctx.fillStyle = 'rgba(1,2,10,0.66)'; rr(x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(140,170,255,0.28)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(190,220,255,0.92)'; ctx.font = '900 12px Arial'; ctx.textAlign = 'center';
    ctx.shadowColor = '#7fb2ff'; ctx.shadowBlur = 7;
    ctx.fillText(w >= 140 ? '🌙 SHADOW · SAFE' : '🌙 SAFE', x + w / 2, y < 100 ? y + h - 12 : y + 19);
    ctx.shadowBlur = 0;
  }
  // shooter lane
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(888, 30, 50, 540);
  ctx.strokeStyle = th.neon2; ctx.lineWidth = 2.4; ctx.shadowColor = th.neon2; ctx.shadowBlur = 9;
  ctx.beginPath(); ctx.moveTo(888, 570); ctx.lineTo(888, 120); ctx.quadraticCurveTo(888, 42, 800, 36); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.save(); ctx.translate(913, 330); ctx.rotate(-Math.PI / 2);
  neonText('SHOOTER LANE', 0, 5, 15, th.neon2); ctx.restore();
  // wire ramp sweeping over the top (pure 90s dressing)
  ctx.strokeStyle = 'rgba(220,235,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(120, 150); ctx.bezierCurveTo(300, 60, 620, 60, 800, 150); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(160,190,230,0.55)';
  ctx.beginPath(); ctx.moveTo(120, 162); ctx.bezierCurveTo(300, 74, 620, 74, 800, 162); ctx.stroke();
  for (const rx of [210, 460, 710]) {
    const ry = rx === 460 ? 82 : 104;
    ctx.fillStyle = '#9fb6d8'; ctx.fillRect(rx - 2, ry, 4, 26);
    ctx.beginPath(); ctx.arc(rx, ry, 5, 0, 7); ctx.fill();
  }
  // rails + slingshot triangles
  for (const pts of level.slings) {
    ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
    ctx.fillStyle = 'rgba(255,210,62,0.2)'; ctx.fill();
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.4; ctx.shadowColor = th.accent; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(225,240,255,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2, kick] of level.rails) {
    if (kick) continue;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // drain warning between the flippers
  ctx.fillStyle = 'rgba(255,60,60,0.16)'; ctx.fillRect(446, 548, 68, 30);
  ctx.fillStyle = 'rgba(30,4,4,0.82)'; rr(442, 512, 76, 22, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,80,64,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  neonText('▼ DRAIN', 480, 528, 13, '#ff6a58');
  // walls: chrome rails with neon pinstripes
  for (const [x, y, w, h] of level.walls) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(x + 4, y + 6, w, h, 5); ctx.fill();
    const g2 = ctx.createLinearGradient(x, y, x + w, y + h);
    g2.addColorStop(0, '#5b6b8c'); g2.addColorStop(0.5, '#c7d4ea'); g2.addColorStop(1, '#46536e');
    ctx.fillStyle = g2; rr(x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = th.neon; ctx.lineWidth = 1.8; ctx.shadowColor = th.neon; ctx.shadowBlur = 7; ctx.stroke(); ctx.shadowBlur = 0;
    // rivets + centre light strip so long rails read as metal, not erasers
    const horiz = w >= h, len = horiz ? w : h, n = Math.max(2, Math.floor(len / 34));
    ctx.fillStyle = 'rgba(30,40,60,0.9)';
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const rx2 = horiz ? x + 10 + f * (w - 20) : x + w / 2;
      const ry2 = horiz ? y + h / 2 : y + 10 + f * (h - 20);
      ctx.beginPath(); ctx.arc(rx2, ry2, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(rx2 - 0.8, ry2 - 0.8, 1, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(30,40,60,0.9)';
    }
    ctx.strokeStyle = th.neon2; ctx.lineWidth = 2; ctx.globalAlpha = bakingTable ? 0 : 0.55 + 0.3 * Math.sin(t * 4 + x);
    ctx.shadowColor = th.neon2; ctx.shadowBlur = bakingTable ? 0 : 8;
    ctx.beginPath();
    if (horiz) { ctx.moveTo(x + 6, y + h / 2); ctx.lineTo(x + w - 6, y + h / 2); }
    else { ctx.moveTo(x + w / 2, y + 6); ctx.lineTo(x + w / 2, y + h - 6); }
    ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  // cover blocks: wooden crates with stencilled stars
  for (const [x, y, w, h] of level.crates) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(x + 4, y + 6, w, h, 4); ctx.fill();
    ctx.fillStyle = '#7a5230'; rr(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = '#4c3018'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
    ctx.strokeStyle = 'rgba(60,38,18,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,160,0.2)'; ctx.fillRect(x, y, w, 5);
    ctx.strokeStyle = 'rgba(46,28,12,0.65)'; ctx.lineWidth = 1.6; // plank seams + grain
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 3, y + h * i / 3); ctx.lineTo(x + w - 3, y + h * i / 3); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(120,82,44,0.8)';
    for (let i = 0; i < 4; i++) { const gy = y + 6 + i * (h - 12) / 3; ctx.beginPath(); ctx.moveTo(x + 5, gy); ctx.bezierCurveTo(x + w * 0.35, gy + 2, x + w * 0.65, gy - 2, x + w - 5, gy + 1); ctx.stroke(); }
    ctx.fillStyle = '#2c2c34'; // corner nails
    for (const [nx, ny] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) { ctx.beginPath(); ctx.arc(nx, ny, 2.2, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  // cabinet edge + corner screws
  ctx.strokeStyle = '#2e1a08'; ctx.lineWidth = 5; rr(22, 22, WORLD.w - 44, WORLD.h - 44, 26); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,140,0.65)'; ctx.lineWidth = 1.6; rr(27, 27, WORLD.w - 54, WORLD.h - 54, 22); ctx.stroke();
  for (const [x, y] of [[14, 14], [WORLD.w - 14, 14], [14, WORLD.h - 14], [WORLD.w - 14, WORLD.h - 14]]) {
    const sg = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 8);
    sg.addColorStop(0, '#f4f8ff'); sg.addColorStop(1, '#5a6a86');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#33405a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 4.5, y); ctx.lineTo(x + 4.5, y); ctx.stroke();
  }
}

function drawPinballElements(t) {
  const th = level.theme;
  // rollover lanes
  for (const r of rollovers) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(r.x, r.y + 3, 21, 0, 7); ctx.fill();
    ctx.fillStyle = r.lit ? th.accent : '#232c4a';
    ctx.shadowColor = th.accent; ctx.shadowBlur = r.lit ? 18 : 0;
    ctx.beginPath(); ctx.arc(r.x, r.y, 20, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = r.lit ? '#fff3c4' : th.neon2; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = r.lit ? '#3a2a00' : '#cfe0ff';
    ctx.font = '900 19px "Arial Black", Arial'; ctx.textAlign = 'center';
    ctx.fillText(r.label, r.x, r.y + 7);
  }
  // standup targets
  for (const tg of targets) {
    const pop = 1 + tg.flash * 0.5;
    ctx.save(); ctx.translate(tg.x, tg.y); ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 14, 16, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = tg.lit ? th.accent : '#8c2f39';
    ctx.shadowColor = th.accent; ctx.shadowBlur = tg.lit || tg.flash > 0 ? 16 : 0;
    rr(-13, -17, 26, 32, 6); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = tg.lit ? '#3a2a00' : '#ffe9a8';
    ctx.font = '900 16px "Arial Black", Arial'; ctx.textAlign = 'center';
    ctx.fillText('★', 0, 6);
    ctx.restore();
  }
  // pop bumpers: skirt, body, cap, flashing lamp
  for (const b of bumpers) {
    const flash = b.flash > 0 ? b.flash / 0.45 : 0;
    const pulse = 1 + flash * 0.14 + Math.sin(t * 3 + b.x) * 0.012;
    if (flash > 0) {
      const fg = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r * 3.4);
      fg.addColorStop(0, b.color + 'cc'); fg.addColorStop(1, b.color + '00');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 3.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * 0.72, b.r * 1.08, b.r * 0.34, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill(); // skirt
    ctx.strokeStyle = '#8a97b0'; ctx.lineWidth = 2; ctx.stroke();
    const cap = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, 3, 0, 0, b.r * 0.82);
    cap.addColorStop(0, '#ffffff'); cap.addColorStop(0.35, b.color); cap.addColorStop(1, '#1a1030');
    ctx.fillStyle = cap; ctx.shadowColor = b.color; ctx.shadowBlur = 12 + flash * 26;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.8, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.8, 0, 7); ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-b.r * 0.34, -b.r * 0.42, b.r * 0.2, b.r * 0.11, -0.6, 0, 7); ctx.fill();
    ctx.restore();
  }
  // flippers: classic white bats with red rubber
  for (const f of flippers) {
    const tip = flipTip(f);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 19; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, f.y + 5); ctx.lineTo(tip.x, tip.y + 5); ctx.stroke();
    ctx.strokeStyle = '#d92b3a'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = '#f6f8fc'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    ctx.lineCap = 'butt';
    const pg = ctx.createRadialGradient(f.x - 3, f.y - 3, 1, f.x, f.y, 11);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#7c8aa6');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(f.x, f.y, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = '#33405a'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = 'rgba(207,224,255,0.8)'; ctx.font = '700 12px Arial'; ctx.textAlign = 'center';
  ctx.fillText('Q', flippers[0].x, flippers[0].y + 34);
  ctx.fillText('E', flippers[1].x, flippers[1].y + 34);
  // plunger + spring in the shooter lane
  const px = level.start[0], py = 556;
  ctx.strokeStyle = '#c7d4ea'; ctx.lineWidth = 3;
  ctx.beginPath();
  const coils = 7, springTop = py - 26 + charge * 16;
  for (let i = 0; i <= coils * 2; i++) {
    const yy = springTop + (py - springTop) * i / (coils * 2);
    const xx = px + (i % 2 ? 8 : -8);
    ctx[i ? 'lineTo' : 'moveTo'](xx, yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#d92b3a'; rr(px - 15, py, 30, 14, 5); ctx.fill();
  ctx.strokeStyle = '#7c1220'; ctx.lineWidth = 1.6; ctx.stroke();
  if (launching && screen === 'play') {
    // power meter
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(px - 34, 380, 14, 150, 6); ctx.fill();
    const ph = 150 * charge;
    const pg2 = ctx.createLinearGradient(0, 530, 0, 380);
    pg2.addColorStop(0, '#5affbe'); pg2.addColorStop(0.6, '#ffd23e'); pg2.addColorStop(1, '#ff5040');
    ctx.fillStyle = pg2; rr(px - 32, 530 - ph, 10, ph, 4); ctx.fill();
    // perfect-plunge sweet spot (charge 0.55-0.88)
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.strokeRect(px - 35, 530 - 150 * 0.88, 16, 150 * 0.33);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 10px Arial'; ctx.textAlign = 'center';
    ctx.fillText('★', px - 27, 530 - 150 * 0.88 - 5);
    neonText(charging ? 'RELEASE!' : 'HOLD SPACE', 480, 470, 26, th.accent);
    ctx.fillStyle = '#cfe0ff'; ctx.font = '700 15px Arial'; ctx.textAlign = 'center';
    ctx.fillText('charge the plunger, launch into the table', 480, 496);
  }
}

function drawExitAndRelic(t) {
  const [ex, ey] = level.exit;
  const glow = hasRelic ? 0.8 + Math.sin(t * 5) * 0.2 : 0.32;
  const g = ctx.createRadialGradient(ex, ey, 4, ex, ey, 78);
  g.addColorStop(0, `rgba(90,255,190,${glow})`); g.addColorStop(1, 'rgba(90,255,190,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 78, 0, 7); ctx.fill();
  // exit ramp arch with chasing arrow lamps
  ctx.fillStyle = '#0d3327'; rr(ex - 30, ey - 40, 60, 80, 10); ctx.fill();
  ctx.strokeStyle = '#5affbe'; ctx.lineWidth = 2.6; ctx.shadowColor = '#5affbe'; ctx.shadowBlur = hasRelic ? 16 : 5; ctx.stroke(); ctx.shadowBlur = 0;
  for (let i = 0; i < 3; i++) {
    const on = Math.floor(t * 5 - i) % 3 === 0;
    ctx.fillStyle = on && hasRelic ? '#b8ffe0' : 'rgba(90,255,190,0.35)';
    ctx.font = '900 17px Arial'; ctx.textAlign = 'center';
    ctx.fillText('◀', ex + 16 - i * 16, ey - 14);
  }
  neonText('EXIT', ex, ey + 16, 15, '#5affbe');
  ctx.fillStyle = '#b8ffe0'; ctx.font = '700 10px Arial'; ctx.textAlign = 'center';
  ctx.fillText('RAMP', ex, ey + 30);
  if (!hasRelic) {
    const [rx, ry] = level.relic;
    const bob = Math.sin(t * 2.6) * 4;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    // light shaft rising from the pedestal + expanding halo rings
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const shaft = ctx.createLinearGradient(rx, ry - 120, rx, ry + 26);
    shaft.addColorStop(0, 'rgba(255,233,168,0)'); shaft.addColorStop(1, `rgba(255,233,168,${0.3 + pulse * 0.2})`);
    ctx.fillStyle = shaft;
    ctx.beginPath(); ctx.moveTo(rx - 20, ry + 24); ctx.lineTo(rx + 20, ry + 24); ctx.lineTo(rx + 52, ry - 132); ctx.lineTo(rx - 52, ry - 132); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.55 + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(255,217,110,${(1 - ph) * 0.55})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(rx, ry + 22, 20 + ph * 58, 7 + ph * 20, 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
    const rg = ctx.createRadialGradient(rx, ry + bob, 2, rx, ry + bob, 84 + pulse * 16);
    rg.addColorStop(0, 'rgba(255,225,150,0.95)'); rg.addColorStop(0.4, 'rgba(255,190,80,0.4)'); rg.addColorStop(1, 'rgba(255,225,150,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rx, ry + bob, 84 + pulse * 16, 0, 7); ctx.fill();
    // rotating god-rays behind the gem
    ctx.save(); ctx.translate(rx, ry + bob); ctx.rotate(t * 0.45);
    ctx.fillStyle = 'rgba(255,217,110,0.20)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(58, -7); ctx.lineTo(58, 7); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // saucer + pedestal with chasing lamps
    ctx.fillStyle = '#232c4a'; ctx.beginPath(); ctx.ellipse(rx, ry + 22, 36, 12, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8c578'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#3a2c14'; rr(rx - 22, ry + 12, 44, 14, 4); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const on = Math.floor(t * 6 + i) % 5 === 0;
      ctx.fillStyle = on ? '#fff3c4' : 'rgba(255,210,62,0.35)';
      ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = on ? 10 : 0;
      ctx.beginPath(); ctx.arc(rx - 26 + i * 13, ry + 24, 3, 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // faceted spinning gem
    ctx.save(); ctx.translate(rx, ry + bob); ctx.rotate(t * 0.9);
    const gem = ctx.createRadialGradient(-6, -8, 2, 0, 0, 22);
    gem.addColorStop(0, '#ffffff'); gem.addColorStop(0.4, '#ffe9a8'); gem.addColorStop(1, '#d98a1e');
    ctx.fillStyle = gem; ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = 22;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = i % 2 ? 9.5 : 20;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,100,20,0.55)';
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 19); ctx.stroke(); }
    ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 7); ctx.fill();
    ctx.restore();
    // orbiting sparkles
    for (let i = 0; i < 7; i++) {
      const a = t * 1.9 + i * (Math.PI * 2 / 7);
      const ox = rx + Math.cos(a) * 34, oy = ry + bob + Math.sin(a) * 15;
      ctx.fillStyle = '#fff3c4'; ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = 9;
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
      ctx.fillRect(-1.4, -5, 2.8, 10); ctx.fillRect(-5, -1.4, 10, 2.8);
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    neonText('JACKPOT', rx, ry + 58, 14, '#ffd23e');
  }
}

function drawPatrolRoutes(t) {
  // dotted lantern routes so players can read each warden's loop at a glance
  for (const g of guards) {
    if (!g.path || g.path.length < 2) continue;
    const hot = g.state === 'chase', warm = g.state === 'investigate' || g.state === 'suspicious';
    const col = hot ? '255,80,64' : warm ? '255,176,58' : '150,190,255';
    ctx.save();
    ctx.strokeStyle = `rgba(${col},${hot ? 0.7 : 0.26})`;
    ctx.lineWidth = hot ? 2.6 : 2;
    ctx.setLineDash([2, 9]); ctx.lineDashOffset = -t * (hot ? 46 : 22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    g.path.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    if (g.path.length > 2) ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [x, y] of g.path) {
      const pulse = 3.4 + Math.sin(t * 3.4 + x * 0.05) * 1.1;
      ctx.fillStyle = `rgba(${col},0.55)`;
      ctx.shadowColor = `rgb(${col})`; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(x, y, pulse, 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // next-waypoint chevron
    const wp = g.path[g.wp % g.path.length];
    if (wp && g.state === 'patrol') {
      ctx.strokeStyle = `rgba(${col},0.9)`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(wp[0], wp[1], 9 + Math.sin(t * 4) * 2, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGuard(g, t) {
  const range = (level.vision || 205) * (g.type === 'listener' ? 0.82 : g.type === 'bulwark' ? 1.08 : g.type === 'sentry' ? 1.15 : g.type === 'sniper' ? 1.65 : g.type === 'drone' ? 0.95 : g.type === 'hound' ? 0.8 : 1);
  const danger = g.state === 'chase' ? 1 : g.detect;
  if (g.state !== 'stunned') {
    conePath(g, range);
    const cg = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, range);
    const col = danger > 0.6 ? '255,70,60' : danger > 0.25 ? '255,170,60' : '255,225,140';
    cg.addColorStop(0, `rgba(${col},${0.34 + danger * 0.32})`);
    cg.addColorStop(0.65, `rgba(${col},${0.16 + danger * 0.2})`);
    cg.addColorStop(1, `rgba(${col},0.05)`);
    ctx.fillStyle = cg; ctx.fill();
    ctx.fillStyle = `rgba(${col},${0.1 + danger * 0.14})`; ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.85)`; ctx.lineWidth = 2.2; ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 18, 22, 9, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(g.x, g.y); const gs = g.type === 'bulwark' ? 1.78 : 1.5; ctx.scale(gs, gs);
  if (g.state === 'stunned') {
    ctx.rotate(Math.sin(t * 9) * 0.35);
    ctx.fillStyle = '#8c2f39'; ctx.beginPath(); ctx.arc(0, 2, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8c578'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2c99a'; ctx.beginPath(); ctx.arc(0, -2, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 15px Arial'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = t * 4.5 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 17, -14 + Math.sin(a) * 6);
    }
    ctx.restore();
    return;
  }
  ctx.rotate(g.angle);
  const bob = Math.sin(g.walkT) * 1.7, sway = Math.cos(g.walkT) * 1.2;
  // marching feet
  ctx.fillStyle = '#1c2438';
  ctx.beginPath(); ctx.ellipse(-3 + Math.sin(g.walkT) * 5, -10, 5, 3.4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-3 - Math.sin(g.walkT) * 5, 10, 5, 3.4, 0, 0, 7); ctx.fill();
  ctx.translate(bob * 0.4, sway);
  // coat with gold trim + belt
  ctx.fillStyle = g.state === 'chase' ? '#a8232f' : { listener: '#0f5f5c', bulwark: '#5c4a12', sentry: '#33415e', hound: '#6b4226', drone: '#3a3f4a', sniper: '#1e3a2f', nightvision: '#233d1e', commander: '#6e1423', tracker: '#4a235a' }[g.type] || '#8c2f39';
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#e8c578'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 10.5, -0.9, 0.9); ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.fillRect(-2, -3, 5, 6);
  // head, cap and scanning eyes
  ctx.fillStyle = '#f2c99a'; ctx.beginPath(); ctx.arc(4, 0, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#22304f'; ctx.beginPath(); ctx.arc(1, 0, 9.5, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillStyle = '#16223c'; ctx.beginPath(); ctx.ellipse(10.5, 0, 5.5, 8, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); // cap brim
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(1, 0, 9.5, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 7); ctx.fill();
  const eyeShift = g.state === 'patrol' ? Math.sin(t * 2.2 + g.x) * 1.6 : 1.4;
  ctx.fillStyle = '#141c30';
  ctx.beginPath(); ctx.arc(8.5, -3 + eyeShift * 0.4, 1.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8.5, 3 + eyeShift * 0.4, 1.5, 0, 7); ctx.fill();
  // swinging lantern on a short arm, with a warm light pool
  const swing = Math.sin(g.walkT * 0.9) * 4;
  const lx = 18, ly = 10 + swing;
  const pool = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  pool.addColorStop(0, 'rgba(255,216,115,0.5)'); pool.addColorStop(1, 'rgba(255,216,115,0)');
  ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(lx, ly, 46, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(7, 7); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = '#ffd873'; ctx.shadowColor = '#ffd873'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(lx, ly, 4.8, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  if (g.detect > 0.04 || g.state === 'investigate' || g.state === 'suspicious') {
    const pop = 1 + (g.alertPop || 0) * 0.9 + Math.sin(t * 7) * 0.08;
    if (g.alertPop > 0.05) {
      ctx.strokeStyle = `rgba(255,120,70,${g.alertPop * 0.8})`; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(g.x, g.y, 22 + (1 - g.alertPop) * 30, 0, 7); ctx.stroke();
    }
    ctx.save(); ctx.translate(g.x, g.y - 46 + Math.sin(t * 6) * 2.4); ctx.scale(pop, pop);
    ctx.fillStyle = g.state === 'chase' ? '#ff5040' : '#ffb03a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.font = '900 24px "Arial Black", Arial'; ctx.textAlign = 'center';
    ctx.fillText(g.state === 'chase' ? '!' : '?', 0, 8);
    ctx.restore(); ctx.shadowBlur = 0;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = '900 13px Arial'; ctx.textAlign = 'center';
  ctx.fillText({ listener: 'EAR', bulwark: 'SHIELD', sentry: 'SENTRY', hound: 'HOUND', drone: 'DRONE', sniper: 'SNIPER', nightvision: 'NVG', commander: 'CMD', tracker: 'TRACKER', lantern: 'LANTERN' }[g.type] || '', g.x, g.y - 34);
  if (g.detect > 0.02) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(g.x, g.y, 31, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = g.detect > 0.6 ? '#ff5040' : '#ffb03a';
    ctx.beginPath(); ctx.arc(g.x, g.y, 31, -Math.PI / 2, -Math.PI / 2 + g.detect * Math.PI * 2); ctx.stroke();
  }
}

function drawChromeBall(x, y, r, spin, masked) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.4, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#eef4ff'); g.addColorStop(0.72, '#a9bcd8'); g.addColorStop(1, '#46587a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,46,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  // rolling marks so spin reads on screen
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(70,90,125,0.55)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const a = spin + i * 2.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55);
    ctx.lineTo(x - Math.cos(a) * r, y - Math.sin(a) * r * 0.55);
    ctx.stroke();
  }
  if (masked) { // the thief's domino mask
    ctx.fillStyle = 'rgba(12,16,30,0.92)';
    ctx.fillRect(x - r, y - r * 0.34, r * 2, r * 0.62);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.03, r * 0.17, r * 0.12, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.36, y - r * 0.03, r * 0.17, r * 0.12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#10182c';
    ctx.beginPath(); ctx.arc(x - r * 0.36, y - r * 0.03, r * 0.07, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.03, r * 0.07, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.4, y - r * 0.48, r * 0.26, r * 0.15, -0.6, 0, 7); ctx.fill();
}

function drawPlayer(t) {
  const p = player;
  if (!launching) {
    // find-yourself ring: the masked ball must never get lost on a dark table
    const pulse = 1 + Math.sin(t * 5) * 0.07;
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 52);
    glow.addColorStop(0, 'rgba(140,230,255,0.34)'); glow.addColorStop(1, 'rgba(140,230,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, 52, 0, 7); ctx.fill();
    ctx.strokeStyle = p.sneak ? 'rgba(127,232,216,0.95)' : 'rgba(190,240,255,0.9)';
    ctx.lineWidth = 2.6; ctx.setLineDash(p.sneak ? [6, 5] : []);
    ctx.shadowColor = '#7fe8d8'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, (p.r + 7) * pulse, 0, 7); ctx.stroke();
    ctx.setLineDash([]); ctx.shadowBlur = 0;
    // speed arc: gold fill = knockout speed reached
    const frac = Math.min(1, speedOf(p) / 330);
    if (frac > 0.04) {
      ctx.strokeStyle = frac >= 1 ? '#ffd23e' : 'rgba(160,200,255,0.75)';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = frac >= 1 ? 12 : 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 13, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5); ctx.stroke();
      ctx.lineCap = 'butt'; ctx.shadowBlur = 0;
    }
  }
  // chrome trail
  for (const tr of trail) {
    ctx.fillStyle = `rgba(190,215,255,${0.2 * (1 - tr.t / 0.32)})`;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, p.r * (1 - tr.t / 0.4), 0, 7); ctx.fill();
  }
  const hidden = inShadow(p) && p.sneak;
  ctx.save();
  if (hidden) ctx.globalAlpha = 0.6;
  drawChromeBall(p.x, p.y, p.r, p.spin, true);
  ctx.restore();
  if (hasRelic) {
    ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(p.x + 11, p.y - 11 + Math.sin(t * 5) * 2, 5.5, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = t * 4 + i * Math.PI / 2;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 21, p.y + Math.sin(a) * 13, 2.2, 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  if (hidden) {
    ctx.fillStyle = 'rgba(160,220,255,0.98)'; ctx.font = '900 12px Arial'; ctx.textAlign = 'center';
    ctx.shadowColor = '#7fb2ff'; ctx.shadowBlur = 8;
    ctx.fillText('🌙 hidden', p.x, p.y - 30);
    ctx.shadowBlur = 0;
  } else if (p.sneak && !launching) {
    ctx.fillStyle = 'rgba(127,232,216,0.95)'; ctx.font = '900 11px Arial'; ctx.textAlign = 'center';
    ctx.fillText('sneaking', p.x, p.y - 30);
  }
  if (speedOf(p) > 330 && !launching) {
    ctx.fillStyle = 'rgba(255,210,62,0.95)'; ctx.font = '900 11px Arial'; ctx.textAlign = 'center';
    ctx.fillText('⚡ KNOCKOUT SPEED', p.x, p.y - 38);
  }
}

function drawHUD(t) {
  const th = level.theme;
  // dot-matrix scoreboard (DMD), like the backbox display
  ctx.fillStyle = 'rgba(10,6,2,0.9)'; rr(268, 22, 424, 46, 9); ctx.fill();
  ctx.strokeStyle = '#8a5427'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = dotPattern('dmd', 6, 1.1, 'rgba(255,140,40,0.16)');
  ctx.fillRect(274, 27, 412, 36);
  ctx.fillStyle = '#ffb03a'; ctx.shadowColor = '#ff8a1e'; ctx.shadowBlur = 9;
  ctx.textAlign = 'center';
  if (messageT > 0) { // the DMD flashes table messages, like a real backbox
    let size = 17;
    ctx.font = '900 ' + size + 'px "Courier New", monospace';
    while (ctx.measureText(message).width > 404 && size > 10) { size--; ctx.font = '900 ' + size + 'px "Courier New", monospace'; }
    ctx.fillText(message.toUpperCase(), 480, 52);
  } else {
    ctx.font = '900 29px "Courier New", monospace';
    ctx.fillText(String(score).padStart(9, '0'), 480, 52);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffcf8a'; ctx.font = '700 11px "Courier New", monospace';
  ctx.fillText('SCORE ×' + multiplier + (multiplier > 1 ? '  MULTIPLIER LIT' : '') + (bestScore ? '  ·  BEST ' + bestScore.toLocaleString('en-US') : ''), 480, 65);
  // left plate: table + objective
  ctx.fillStyle = 'rgba(5,8,20,0.82)'; rr(34, 22, 222, 46, 10); ctx.fill();
  ctx.strokeStyle = th.neon; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 14.5px Arial'; ctx.textAlign = 'left';
  ctx.fillText(level.name, 46, 43);
  ctx.fillStyle = '#cfe0ff'; ctx.font = '700 12.5px Arial';
  ctx.fillText((hasRelic ? 'Relic in hand — EXIT RAMP!' : 'Steal the ' + level.relicName), 46, 61);
  // right plate: decoys / time / alarms (kept clear of the shooter lane)
  ctx.fillStyle = 'rgba(5,8,20,0.82)'; rr(704, 22, 172, 46, 10); ctx.fill();
  ctx.strokeStyle = th.neon2; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#cfe0ff'; ctx.font = '700 13.5px Arial'; ctx.textAlign = 'center';
  ctx.fillText(`Decoys ×${pebblesLeft} · ${timeInLevel.toFixed(0)}s`, 790, 43);
  ctx.fillStyle = alarms ? '#ff8a7a' : '#8fa8d8'; ctx.font = '700 12.5px Arial';
  ctx.fillText(`Alarms ${alarms} · Ghost x${ghostChain} · ${gemsGot + levelIdx}/144`, 790, 61);
  // tutorial steps on Table 1 + pulsing objective arrow on every table
  if (screen === 'play') {
    const target = hasRelic ? level.exit : level.relic;
    if (!launching) {
      const a = Math.atan2(target[1] - player.y, target[0] - player.x);
      const ax2 = player.x + Math.cos(a) * 44, ay2 = player.y + Math.sin(a) * 44 + Math.sin(t * 5) * 3;
      ctx.save(); ctx.translate(ax2, ay2); ctx.rotate(a);
      ctx.fillStyle = hasRelic ? '#5affbe' : '#ffd23e';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
      ctx.restore(); ctx.shadowBlur = 0;
    }
  }
  // one bottom strip: tutorial steps on Table 1, controls elsewhere.
  // It sits over the drain apron only, never over the flippers.
  if (screen === 'play') {
    const isTut = levelIdx === 0;
    const step = launching ? 'STEP 1/3 · Hold SPACE, release in the ★ zone to launch'
      : !hasRelic ? 'STEP 2/3 · Follow the gold arrow to the Moon Pearl — avoid lantern cones!'
      : 'STEP 3/3 · Pearl stolen! Follow the green arrow to the EXIT RAMP';
    const strip = isTut ? step : 'WASD nudge · release = brake · SHIFT sneak · Q/E flippers · CLICK decoy · P pause · M mute · R restart';
    ctx.font = '900 ' + (isTut ? 15 : 12.5) + 'px Arial';
    const tw = Math.min(880, ctx.measureText(strip).width + 44);
    ctx.fillStyle = 'rgba(4,6,20,0.9)'; rr(480 - tw / 2, WORLD.h - 36, tw, 28, 14); ctx.fill();
    ctx.strokeStyle = isTut ? (hasRelic ? '#5affbe' : '#ffd23e') : 'rgba(140,170,230,0.55)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(strip, 480, WORLD.h - 17);
  }
  if (seenFlash > 0) { ctx.fillStyle = `rgba(255,40,30,${seenFlash * 0.32})`; ctx.fillRect(0, 0, WORLD.w, WORLD.h); }
  if (relicFlash > 0) { ctx.fillStyle = `rgba(255,217,110,${relicFlash * 0.42})`; ctx.fillRect(0, 0, WORLD.w, WORLD.h); }
}

function drawOverlay(title, titleColor, lines, hint, t) {
  const grad = ctx.createRadialGradient(480, 260, 80, 480, 300, 680);
  grad.addColorStop(0, 'rgba(38,16,74,0.92)'); grad.addColorStop(1, 'rgba(6,4,20,0.94)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // backglass starburst
  ctx.save(); ctx.translate(480, 300); ctx.globalAlpha = 0.13;
  for (let i = 0; i < 28; i++) {
    ctx.rotate(Math.PI / 14);
    ctx.fillStyle = i % 2 ? '#ff2e88' : '#ffd23e';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(640, -30); ctx.lineTo(640, 30); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#8a5427'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, WORLD.w - 16, WORLD.h - 16);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; ctx.strokeRect(16, 16, WORLD.w - 32, WORLD.h - 32);
  neonText(title, 480, 150, 54, titleColor);
  ctx.fillStyle = '#e6efff'; ctx.font = '700 18px Arial'; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, 480, 208 + i * 33));
  ctx.globalAlpha = 0.68 + 0.32 * Math.sin(t * 4);
  neonText(hint, 480, 208 + lines.length * 33 + 44, 21, '#5affbe');
  ctx.globalAlpha = 1;
}

function drawTitle(t) {
  const grad = ctx.createRadialGradient(480, 240, 60, 480, 300, 700);
  grad.addColorStop(0, '#341064'); grad.addColorStop(0.55, '#180838'); grad.addColorStop(1, '#07021a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.save(); ctx.translate(480, 285); ctx.globalAlpha = 0.18;
  for (let i = 0; i < 32; i++) {
    ctx.rotate(Math.PI / 16);
    ctx.fillStyle = i % 2 ? '#ff2e88' : '#22d3ee';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(680, -26); ctx.lineTo(680, 26); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // halftone print + chrome trim, straight off a 1994 backglass
  ctx.fillStyle = dotPattern('glass', 22, 1.9, 'rgba(255,255,255,0.06)');
  ctx.fillRect(24, 24, WORLD.w - 48, WORLD.h - 48);
  ctx.strokeStyle = '#8a5427'; ctx.lineWidth = 12; ctx.strokeRect(8, 8, WORLD.w - 16, WORLD.h - 16);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.4; ctx.strokeRect(17, 17, WORLD.w - 34, WORLD.h - 34);
  // marquee bulbs chasing around the backglass frame
  for (let i = 0; i < 56; i++) {
    const per = i / 56, edge = per * 4, side = Math.floor(edge), f = edge - side;
    let bx, by;
    if (side === 0) { bx = 34 + f * (WORLD.w - 68); by = 34; }
    else if (side === 1) { bx = WORLD.w - 34; by = 34 + f * (WORLD.h - 68); }
    else if (side === 2) { bx = WORLD.w - 34 - f * (WORLD.w - 68); by = WORLD.h - 34; }
    else { bx = 34; by = WORLD.h - 34 - f * (WORLD.h - 68); }
    const on = Math.floor(t * 6 + i) % 4 === 0;
    ctx.fillStyle = on ? '#fff3c4' : 'rgba(255,210,62,0.32)';
    ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = on ? 14 : 0;
    ctx.beginPath(); ctx.arc(bx, by, on ? 4.6 : 3.4, 0, 7); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // moonlit rooftop skyline along the bottom of the glass
  ctx.fillStyle = 'rgba(4,6,24,0.82)';
  for (let i = 0; i < 13; i++) {
    const bw = 58 + (i * 41) % 52, bh = 54 + (i * 67) % 96, bx = 24 + i * 72;
    ctx.fillRect(bx, WORLD.h - 24 - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,220,140,0.85)';
    for (let wnd = 0; wnd < 6; wnd++) {
      if ((i * 7 + wnd * 3) % 4 === 0) continue;
      ctx.fillRect(bx + 8 + (wnd % 3) * 16, WORLD.h - 24 - bh + 12 + Math.floor(wnd / 3) * 22, 7, 9);
    }
    ctx.fillStyle = 'rgba(4,6,24,0.82)';
  }
  // big crescent moon halo behind the chrome ball
  const halo = ctx.createRadialGradient(480, 262, 30, 480, 262, 190);
  halo.addColorStop(0, 'rgba(210,232,255,0.34)'); halo.addColorStop(1, 'rgba(210,232,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(480, 262, 190, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4f9ff'; ctx.shadowColor = '#bcd8ff'; ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(480, 262, 74, 0, 7);
  ctx.arc(512, 242, 64, 0, 7);
  ctx.fill('evenodd'); ctx.shadowBlur = 0;
  // twinkling star sparkles
  for (let i = 0; i < 26; i++) {
    const sx = 70 + (i * 211) % 820, sy = 56 + (i * 83) % 250;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
    ctx.globalAlpha = tw; ctx.fillStyle = '#ffffff';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.8 + i);
    ctx.fillRect(-1, -6, 2, 12); ctx.fillRect(-6, -1, 12, 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // decorative bumpers + flippers on the glass
  const deco = [[104, 196, '#ff2e88'], [856, 196, '#22d3ee'], [92, 514, '#ffd23e'], [868, 514, '#a3e635']];
  for (const [x, y, c] of deco) {
    const fg = ctx.createRadialGradient(x, y, 4, x, y, 74);
    fg.addColorStop(0, c + 'aa'); fg.addColorStop(1, c + '00');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, 74, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
    const cap = ctx.createRadialGradient(x - 11, y - 13, 3, x, y, 27);
    cap.addColorStop(0, '#ffffff'); cap.addColorStop(0.4, c); cap.addColorStop(1, '#1a1030');
    ctx.fillStyle = cap; ctx.shadowColor = c; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
  }
  for (const side of [-1, 1]) {
    const px = 480 + side * 308, py = 540, tipx = px - side * 72, tipy = py + 24;
    ctx.strokeStyle = '#d92b3a'; ctx.lineWidth = 19; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tipx, tipy); ctx.stroke();
    ctx.strokeStyle = '#f6f8fc'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tipx, tipy); ctx.stroke(); ctx.lineCap = 'butt';
  }
  neonText("PINBALL HEIST '94", 480, 138, 66, '#ff2e88');
  neonText('★ STEAL THE JACKPOT · DODGE THE WARDENS ★', 480, 180, 21, '#22d3ee');
  drawChromeBall(480, 262, 44, t * 1.6, true);
  ctx.fillStyle = 'rgba(5,4,24,0.78)'; rr(52, 312, 856, 134, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,255,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#e6efff'; ctx.font = '700 17.5px Arial'; ctx.textAlign = 'center';
  const lines = [
    '48 heists (12 tables x 4 acts) · 12 security unit types · 144 relics · 48/48 audited.',
    'Hold SPACE to plunge · WASD nudges, release to brake · SHIFT sneaks · Q/E or Arrow keys = flippers',
    'Bumpers, targets and lanes score big — but every ding draws the wardens.',
    'Lantern · Listener (hears 1.7x) · Bulwark (470+ to flatten) · Sentry · Hound (smell) · Drone (over cover)',
    'Sniper beam · Nightvision (shadow-proof) · Commander (buffs) · Tracker · Cameras · Lasers (sneak under)',
    'CLICK decoy · noise chains · Perfect Heist ghost chain · D = daily seed finale',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 480, 336 + i * 26));
  ctx.fillStyle = '#a9c8ff'; ctx.font = '700 14px Arial';
  ctx.fillText('🌙 shadow = safe · lantern cone = danger · dotted line = patrol route · P pause · M mute'
    + (bestScore ? ' · ★ BEST ' + bestScore.toLocaleString('en-US') : ''), 480, 336 + lines.length * 26);
  // the four tables, as backglass feature lamps
  const chips = [['ZONE I · NEON DISTRICT ×4', '#ff2e88'], ['ZONE II · CARNIVAL VAULTS ×4', '#22d3ee'], ['ZONE III · LUNAR CROWN ×4', '#ffd23e']];
  chips.forEach(([label, col], i) => {
    const cx = 62 + i * 292, on = Math.floor(t * 2.2) % 3 === i;
    ctx.fillStyle = 'rgba(5,8,24,0.82)'; rr(cx, 454, 278, 30, 15); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = on ? 2.6 : 1.6;
    ctx.shadowColor = col; ctx.shadowBlur = on ? 14 : 4; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = on ? '#ffffff' : '#cfe0ff'; ctx.font = '900 12.5px Arial'; ctx.textAlign = 'center';
    ctx.fillText(label, cx + 139, 474);
  });
  ctx.fillStyle = 'rgba(4,2,16,0.88)'; rr(212, 492, 536, 46, 23); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.4; ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.72 + 0.28 * Math.sin(t * 4); neonText('▶ INSERT COIN — PRESS SPACE ◀', 480, 526, 31, '#ffd23e'); ctx.globalAlpha = 1;
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a0518'; ctx.fillRect(0, 0, VW, VH);
  if (VW < VH) {
    ctx.fillStyle = 'rgba(190,220,255,0.85)';
    ctx.font = '700 ' + Math.max(13, VW * 0.032) + 'px Arial'; ctx.textAlign = 'center';
    ctx.fillText('↻ Rotate your device for a bigger table', VW / 2, VH - 26);
  }
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.setTransform(SCALE, 0, 0, SCALE, OX + sx * SCALE, OY + sy * SCALE);
  if (!level) loadLevel(0);
  if (screen === 'title') { drawTitle(t); return; }
  drawTableCached(t);
  drawExitAndRelic(t);
  drawPinballElements(t);
  for (const r of ripples) {
    const rad = r.radius || 90;
    const frac = Math.min(1, r.t / 0.85);
    ctx.strokeStyle = `rgba(200,230,255,${0.8 * (1 - frac)})`; ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(r.x, r.y, 10 + frac * (rad - 10), 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(200,230,255,${0.35 * (1 - frac)})`;
    ctx.beginPath(); ctx.arc(r.x, r.y, 6 + frac * rad * 0.55, 0, 7); ctx.stroke();
  }
  for (const gem of gems) if (!gem.got) { const bob = Math.sin(t * 3 + gem.x) * 4; ctx.save(); ctx.translate(gem.x, gem.y + bob); ctx.rotate(t * 1.4); ctx.fillStyle = '#5affbe'; ctx.shadowColor = '#5affbe'; ctx.shadowBlur = 14; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 13; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); ctx.shadowBlur = 0; }
  for (const cam of cameras) {
    ctx.save(); ctx.beginPath(); ctx.moveTo(cam.x, cam.y);
    for (let i = 0; i <= 16; i++) { const a = cam.angle - 0.35 + 0.7 * i / 16; ctx.lineTo(cam.x + Math.cos(a) * 200, cam.y + Math.sin(a) * 200); }
    ctx.closePath(); ctx.fillStyle = camDetect > 0.5 ? 'rgba(255,70,60,0.20)' : 'rgba(120,200,255,0.13)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,200,255,0.5)'; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#16223c'; ctx.beginPath(); ctx.arc(cam.x, cam.y, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8ab6ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ff5040'; ctx.shadowColor = '#ff5040'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(cam.x + Math.cos(cam.angle) * 6, cam.y + Math.sin(cam.angle) * 6, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = '900 11px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = '#cfe0ff'; ctx.fillText('CAM', cam.x, cam.y - 20);
  }
  if (camDetect > 0.03) { ctx.fillStyle = 'rgba(255,80,64,0.95)'; ctx.font = '900 14px Arial'; ctx.textAlign = 'center'; ctx.fillText('CAMERA ' + Math.round(camDetect * 100) + '%', 480, 92); }
  for (const [x1, y1, x2, y2] of (level.lasers || [])) {
    ctx.strokeStyle = laserCool > 0 ? 'rgba(255,80,64,0.35)' : 'rgba(255,60,80,0.9)'; ctx.lineWidth = 2.6;
    ctx.shadowColor = '#ff3c50'; ctx.shadowBlur = 10; ctx.setLineDash([10, 5]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    for (const [lx, ly] of [[x1, y1], [x2, y2]]) { ctx.fillStyle = '#2a0a12'; ctx.beginPath(); ctx.arc(lx, ly, 8, 0, 7); ctx.fill(); ctx.strokeStyle = '#ff3c50'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = '#ff8a9a'; ctx.font = '900 11px Arial'; ctx.textAlign = 'center'; ctx.fillText('LASER', (x1 + x2) / 2 + 26, (y1 + y2) / 2);
  }
  drawPatrolRoutes(t);
  for (const g of guards) drawGuard(g, t);
  for (const d of decoys) drawChromeBall(d.x, d.y, d.r, d.t * 9, false);
  drawPlayer(t);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const pt of particles) {
    const fade = 1 - pt.t / pt.life;
    ctx.globalAlpha = pt.shape === 'dust' ? fade * 0.5 : fade;
    ctx.fillStyle = pt.color; ctx.strokeStyle = pt.color;
    ctx.shadowBlur = 0;
    if (pt.shape === 'star') {
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot || 0);
      const r = pt.r * 2.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr2 = i % 2 ? r * 0.36 : r; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr2, Math.sin(a) * rr2); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (pt.shape === 'spark') {
      ctx.lineWidth = Math.max(1.2, pt.r * 0.8); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - pt.vx * 0.035, pt.y - pt.vy * 0.035); ctx.stroke(); ctx.lineCap = 'butt';
    } else {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    }
  }
  ctx.restore(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  // moonlit vignette to seat the table in the dark arcade
  const vig = ctx.createRadialGradient(480, 290, 300, 480, 300, 720);
  vig.addColorStop(0, 'rgba(2,4,16,0)'); vig.addColorStop(1, 'rgba(2,4,16,0.52)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (const fl of floaters) {
    ctx.globalAlpha = 1 - fl.t / 1.45;
    const pop = 1 + Math.max(0, 0.5 - fl.t) * 0.9;
    neonText(fl.text, fl.x, fl.y, Math.round(19 * pop), '#ffd23e');
  }
  ctx.globalAlpha = 1;
  if (screen === 'play' && !launching && !paused && mouse.seen) {
    if (pebblesLeft > 0) {
      // dotted throw preview: where the decoy ball will clatter
      const dx = mouse.x - player.x, dy = mouse.y - player.y, m = Math.max(1, Math.hypot(dx, dy));
      for (let i = 1; i <= 7; i++) {
        const f = i / 7, px2 = player.x + dx * f, py2 = player.y + dy * f + f * f * 26;
        ctx.fillStyle = `rgba(127,232,216,${0.75 - f * 0.5})`;
        ctx.beginPath(); ctx.arc(px2, py2, 4.5 - f * 2, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(127,232,216,0.9)'; ctx.font = '900 11px Arial'; ctx.textAlign = 'center';
      ctx.fillText('decoy ×' + pebblesLeft, mouse.x, mouse.y - 20);
    }
    ctx.strokeStyle = pebblesLeft > 0 ? 'rgba(127,232,216,0.9)' : 'rgba(255,120,100,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y + 14); ctx.stroke();
  }
  if (screen === 'play') drawHUD(t);
  if (screen === 'play' && paused) {
    ctx.fillStyle = 'rgba(4,4,18,0.68)'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    neonText('⏸ PAUSED', 480, 272, 46, '#22d3ee');
    ctx.fillStyle = '#e6efff'; ctx.font = '700 17px Arial'; ctx.textAlign = 'center';
    ctx.fillText('The wardens hold their breath…', 480, 312);
    ctx.fillText('P / ESC / click to resume · M ' + (isMuted() ? 'unmute' : 'mute') + ' · R restart table', 480, 344);
  }
  if (screen === 'caught') drawOverlay('🚨 TILT! CAUGHT', '#ff5040', [
    'A warden grabbed the ball and the table went dark.',
    `Score ${score.toLocaleString('en-US')} · ${level.name} · survived ${timeInLevel.toFixed(0)}s · alarms ${alarms}`,
    'Tip: brake with SHIFT in shadow, or hit them at knockout speed.',
  ], 'PRESS R TO REPLAY THIS TABLE', t);
  else if (screen === 'levelDone') {
    const b = lastBonus || { unseen: alarms === 0, bonus: 0, timeBonus: 0, levelAlarms: 0, levelDrains: 0 };
    const stars = b.unseen && b.levelDrains === 0 ? '★★★' : b.levelAlarms <= 1 ? '★★☆' : '★☆☆';
    drawOverlay('✨ JACKPOT COLLECTED', '#5affbe', [
      `${level.relicName} stolen from ${level.name} in ${timeInLevel.toFixed(0)}s   ${stars}`,
      `${b.unseen ? 'UNSEEN bonus' : 'Escape bonus'} +${b.bonus.toLocaleString('en-US')}`
        + (b.timeBonus ? ` · speed bonus +${b.timeBonus.toLocaleString('en-US')}` : '')
        + ` · table alarms ${b.levelAlarms} · drains ${b.levelDrains}`,
      `Score ${score.toLocaleString('en-US')} · alarms ${alarms} · drains ${drains} · Perfect Heist chain x${b.ghostChain || 0}`,
      `DEBRIEF - peak detection ${Math.round(peakDetect * 100)}% - minor relics ${gems.filter((g) => g.got).length}/2 - par ${b.par}s - ${level.zone || ''}`,
      levelIdx + 1 < LEVELS.length ? `Next table: ${LEVELS[levelIdx + 1].name}` : 'That was the last table, champion.',
    ], 'PRESS SPACE TO CONTINUE', t);
  }
  else if (screen === 'victory') {
    const grade = alarms === 0 && drains <= 4 ? 'S — GHOST OF THE ARCADE'
      : alarms <= 4 ? 'A — MASTER THIEF' : alarms <= 10 ? 'B — NEON BANDIT' : 'C — LOUD BUT RICH';
    drawOverlay('🏆 GRAND CHAMPION', '#ffd23e', [
      `All 48 jackpots stolen across 4 acts in ${totalTime.toFixed(0)}s · minor relics ${gemsGot}/96.`,
      `FINAL SCORE ${score.toLocaleString('en-US')} · alarms ${alarms} · drains ${drains}`,
      `GRADE ${grade}` + (bestScore && score >= bestScore ? ' · ★ NEW BEST!' : bestScore ? ` · best ${bestScore.toLocaleString('en-US')}` : ''),
      'Moon Pearl to Eclipse Crown Jewel — all 144 relics, the case is empty.',
      alarms === 0 ? 'A ghost run — the wardens saw nothing but lights.' : 'The arcade will hire more wardens tomorrow.',
    ], 'PRESS SPACE TO PLAY AGAIN', t);
    // falling confetti over the backglass
    if (!REDUCED_MOTION) for (let i = 0; i < 70; i++) {
      const cx = (i * 137 + Math.sin(t * 1.3 + i) * 22) % WORLD.w;
      const cy = ((i * 89 + t * (46 + (i % 5) * 13)) % (WORLD.h + 30)) - 15;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 2 + i);
      ctx.fillStyle = ['#ff2e88', '#22d3ee', '#ffd23e', '#5affbe', '#ffe9a8'][i % 5];
      ctx.globalAlpha = 0.85; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
    ctx.globalAlpha = 1;
    const relics = LEVELS.slice(0, 12).map((l, i) => [l.relicName, ['#ff2e88', '#22d3ee', '#ffd23e', '#ffe9a8', '#2ee6a8', '#3e9bff', '#ff3e6c', '#ffb03a', '#b46cff', '#4de8e0', '#e8c578', '#ffe9a8'][i]]);
    relics.forEach(([name, col], i) => {
      const gx = 92 + (i % 6) * 155, gy = 478 + Math.floor(i / 6) * 62 + Math.sin(t * 2.4 + i * 1.6) * 3;
      const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 46);
      gg.addColorStop(0, col + 'aa'); gg.addColorStop(1, col + '00');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 46, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(t * 0.9 + i);
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 8 : 17; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#e6efff'; ctx.font = '900 13px Arial'; ctx.textAlign = 'center';
      ctx.font = '900 11px Arial'; ctx.fillText(name, gx, gy + 34);
    });
  }
}

// screenshot staging: ?shot=title|play|alarm|win freezes a representative scene
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  loadLevel(shot === 'play' || shot === 'win' ? 47 : shot === 'mid' ? 17 : shot === 'zone3' ? 29 : shot === 'alarm' ? 35 : 0);
  score = shot === 'win' ? 864250 : 42750; ghostChain = 9; gemsGot = 72;
  if (shot === 'title') screen = 'title';
  if (shot === 'play' || shot === 'alarm' || shot === 'mid' || shot === 'zone3') {
    screen = 'play'; launching = false;
    if (shot !== 'alarm') {
      player.x = 408; player.y = 414; player.vx = 250; player.vy = -210; player.spin = 2.2;
      for (let i = 0; i < 14; i++) trail.push({ x: 408 - i * 13, y: 414 + i * 9, t: i * 0.02 });
      bumpers[2].flash = 0.42; bumpers[0].flash = 0.2; bumpers[1].flash = 0.3;
      targets[0].lit = true; targets[2].lit = true; targets[3].lit = true;
      rollovers[0].lit = true; rollovers[1].lit = true; rollovers[2].lit = true;
      multiplier = 3;
      const gp = [[560, 196, 2.7, 0.42], [360, 262, 0.15, 0], [110, 330, -1.2, 0], [850, 320, 1.7, 0], [620, 492, 3.0, 0], [530, 445, 3.0, 0.18], [480, 180, 1.57, 0.3], [240, 470, 0.2, 0]];
      guards.forEach((g, i) => { const q = gp[i % gp.length]; g.x = q[0] + (i >= gp.length ? 60 : 0); g.y = q[1] + (i >= gp.length ? 40 : 0); g.angle = q[2]; g.detect = q[3]; g.walkT = i * 1.7; g.alertPop = i === 0 ? 0.7 : 0; });
      decoys.push({ x: 648, y: 392, vx: 200, vy: -120, r: 8, t: 1, noisy: 0 });
      ripples.push({ x: 480, y: 356, t: 0.4, radius: 270 });
      burst(480, 330, '#ffe9a8', 26, 260); burst(300, 238, '#8ab6ff', 16, 200);
      floaters.push({ x: 480, y: 306, t: 0.15, text: 'COMBO +450' });
      message = ''; messageT = 0;
      mouse.x = 692; mouse.y = 428; mouse.seen = true;
    } else {
      player.x = 452; player.y = 356; player.vx = 240; player.vy = -190; player.spin = 2.2;
      for (let i = 0; i < 14; i++) trail.push({ x: 452 - i * 13, y: 356 + i * 10, t: i * 0.02 });
      bumpers[2].flash = 0.4; bumpers[0].flash = 0.18;
      targets[0].lit = true; targets[3].lit = true;
      rollovers[0].lit = true; rollovers[1].lit = true;
      multiplier = 2;
      guards[0].x = 560; guards[0].y = 170; guards[0].angle = 2.7; guards[0].detect = 0.85; guards[0].alertPop = 0.8;
      guards[1].state = 'chase'; guards[1].detect = 1; guards[1].x = 372; guards[1].y = 428; guards[1].angle = -0.7; guards[1].alertPop = 0.6;
      if (guards[2]) { guards[2].state = 'stunned'; guards[2].stunT = 2; guards[2].x = 400; guards[2].y = 400; }
      decoys.push({ x: 648, y: 372, vx: 200, vy: -120, r: 8, t: 1, noisy: 0 });
      ripples.push({ x: 480, y: 308, t: 0.4, radius: 270 });
      burst(480, 280, '#ffd23e', 22, 240);
      floaters.push({ x: 480, y: 252, t: 0.15, text: 'COMBO +300' });
      seenFlash = 0.35; hasRelic = true; alarms = 1;
      message = 'JACKPOT! Roll to the EXIT RAMP — unseen'; messageT = 99;
    }
    // frozen sparkle field so stills show the particle work
    for (let i = 0; i < 34; i++) {
      particles.push({ x: 90 + (i * 167) % 780, y: 70 + (i * 113) % 460, vx: 30, vy: -20, t: 0.2, life: 1.4, color: ['#ffe9a8', '#8ab6ff', '#ff5a7a', '#cfe4ff'][i % 4], r: 1.6 + (i % 3), shape: i % 3 ? 'star' : 'dust', rot: i });
    }
  }
  if (shot === 'win') { screen = 'victory'; totalTime = 986; alarms = 1; drains = 2; bestScore = 864250; }
}

// test hook (only with ?debug): lets automated playtests read state / jump tables
if (new URLSearchParams(location.search).has('debug')) {
  window.__game = {
    get state() { return { screen, levelIdx, hasRelic, launching, score, alarms, drains, paused, pebblesLeft, timeInLevel,
      player: { x: player.x, y: player.y, vx: player.vx, vy: player.vy },
      ghostChain, gemsGot, guards: guards.map((g) => ({ x: g.x, y: g.y, angle: g.angle, detect: g.detect, state: g.state, type: g.type })) }; },
    start(i) { screen = 'play'; score = 0; alarms = 0; drains = 0; ghostChain = 0; gemsGot = 0; loadLevel(i); },
  };
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.083, (now - last) / 1000); last = now;
  if (!shot) update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
