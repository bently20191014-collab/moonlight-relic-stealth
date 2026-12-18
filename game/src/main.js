// Moonlight Relic — a top-down stealth heist.
// Sneak through three museum halls, steal each relic, reach the exit unseen.
// Guards patrol with vision cones occluded by walls and crates; detection fills
// gradually so a near miss can still be escaped. Crouch in shadow, throw pebbles
// with the mouse to pull guards off their routes.
import { LEVELS, WORLD } from './levels.js';
import { unlockAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let VW = 0, VH = 0, SCALE = 1, OX = 0, OY = 0;
function resize() {
  VW = canvas.width = innerWidth * devicePixelRatio;
  VH = canvas.height = innerHeight * devicePixelRatio;
  SCALE = Math.min(VW / WORLD.w, VH / WORLD.h);
  OX = (VW - WORLD.w * SCALE) / 2; OY = (VH - WORLD.h * SCALE) / 2;
}
addEventListener('resize', resize); resize();

const keys = new Set();
let mouse = { x: WORLD.w / 2, y: WORLD.h / 2 };
addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); unlockAudio(); if ([' ', 'arrowup', 'arrowdown'].includes(e.key.toLowerCase())) e.preventDefault(); onKey(e.key.toLowerCase()); });
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX * devicePixelRatio - OX) / SCALE;
  mouse.y = (e.clientY * devicePixelRatio - OY) / SCALE;
});
canvas.addEventListener('mousedown', () => { unlockAudio(); onClick(); });

// ---------- geometry helpers ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function segRect(x1, y1, x2, y2, r) {
  // does segment intersect rect [x,y,w,h]?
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
function collide(p, rad, solids) {
  for (const [x, y, w, h] of solids) {
    const cx = Math.max(x, Math.min(p.x, x + w)), cy = Math.max(y, Math.min(p.y, y + h));
    const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
    if (d2 < rad * rad) {
      if (d2 === 0) { p.y = y - rad; continue; }
      const d = Math.sqrt(d2); p.x = cx + dx / d * rad; p.y = cy + dy / d * rad;
    }
  }
  p.x = Math.max(24, Math.min(WORLD.w - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD.h - 24, p.y));
}

// ---------- game state ----------
let screen = 'title'; // title | play | caught | levelDone | victory
let levelIdx = 0, level = null, player = null, guards = [], pebbleShots = [], ripples = [];
let hasRelic = false, pebblesLeft = 0, timeInLevel = 0, totalTime = 0, alarms = 0, seenFlash = 0;
let message = '', messageT = 0;

function loadLevel(i) {
  levelIdx = i; level = LEVELS[i];
  player = { x: level.start[0], y: level.start[1], r: 13, angle: -Math.PI / 2, sneak: false, stepT: 0, moving: false };
  guards = level.guards.map((g) => ({
    x: g.path[0][0], y: g.path[0][1], path: g.path, wp: 1, speed: g.speed,
    angle: Math.atan2(g.path[1][1] - g.path[0][1], g.path[1][0] - g.path[0][0]),
    state: 'patrol', detect: 0, waitT: 0, lookT: 0, tx: 0, ty: 0, baseAngle: 0,
  }));
  pebbleShots = []; ripples = []; hasRelic = false;
  pebblesLeft = level.pebbles; timeInLevel = 0;
  showMessage(level.name + ' — ' + level.sub);
  statusEl.textContent = level.name;
}
function showMessage(m) { message = m; messageT = 4.5; }
function solids() { return [...level.walls, ...level.crates]; }
function inShadow(p) { return level.shadows.some(([x, y, w, h]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h); }

function onKey(k) {
  if (screen === 'title' && (k === ' ' || k === 'enter')) { screen = 'play'; loadLevel(0); }
  else if (screen === 'caught' && (k === 'r' || k === ' ')) { screen = 'play'; loadLevel(levelIdx); }
  else if (screen === 'levelDone' && (k === ' ' || k === 'enter')) {
    if (levelIdx + 1 < LEVELS.length) { screen = 'play'; loadLevel(levelIdx + 1); } else screen = 'victory';
  } else if (screen === 'victory' && (k === ' ' || k === 'enter')) { screen = 'title'; totalTime = 0; alarms = 0; }
  else if (screen === 'play' && k === 'r') loadLevel(levelIdx);
}
function onClick() {
  if (screen !== 'play') { onKey(' '); return; }
  if (pebblesLeft <= 0) { showMessage('No pebbles left — patience, thief'); return; }
  pebblesLeft--;
  pebbleShots.push({ x: player.x, y: player.y, tx: mouse.x, ty: mouse.y, t: 0 });
}

// ---------- update ----------
function guardSees(g) {
  const d = dist(g, player);
  const range = player.sneak ? 165 : 215;
  if (d > range) return 0;
  const toP = Math.atan2(player.y - g.y, player.x - g.x);
  if (Math.abs(angDiff(toP, g.angle)) > 0.62 && d > 34) return 0;
  const blockers = player.sneak ? solids() : level.walls;
  if (losBlocked(g, player, blockers)) return 0;
  let rate = 1.5 - d / range;               // closer = faster
  if (player.sneak) rate *= 0.45;
  if (inShadow(player)) rate *= 0.3;
  if (!player.moving) rate *= 0.55;
  return Math.max(0.12, rate);
}

function update(dt) {
  if (messageT > 0) messageT -= dt;
  if (screen !== 'play') return;
  timeInLevel += dt; totalTime += dt;
  if (seenFlash > 0) seenFlash -= dt;

  // player movement
  const sneak = keys.has('shift') || keys.has('c');
  player.sneak = sneak;
  let vx = 0, vy = 0;
  if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
  if (keys.has('d') || keys.has('arrowright')) vx += 1;
  if (keys.has('w') || keys.has('arrowup')) vy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) vy += 1;
  player.moving = !!(vx || vy);
  if (player.moving) {
    const m = Math.hypot(vx, vy), sp = sneak ? 92 : 168;
    player.x += vx / m * sp * dt; player.y += vy / m * sp * dt;
    player.angle = Math.atan2(vy, vx);
    player.stepT -= dt;
    if (player.stepT <= 0) { player.stepT = sneak ? 0.42 : 0.27; sfx.step(sneak); }
    // running near a guard is heard
    if (!sneak) for (const g of guards) {
      if (g.state === 'patrol' && dist(g, player) < 95 && !losBlocked(g, player, level.walls)) {
        g.state = 'suspicious'; g.tx = player.x; g.ty = player.y; g.lookT = 1.6; sfx.suspicious();
      }
    }
  }
  collide(player, player.r, solids());

  // pebbles in flight
  for (const p of pebbleShots) {
    p.t += dt * 2.4;
    if (p.t >= 1 && !p.landed) {
      p.landed = true; sfx.pebble();
      ripples.push({ x: p.tx, y: p.ty, t: 0 });
      for (const g of guards) {
        if (dist(g, { x: p.tx, y: p.ty }) < 260 && g.state !== 'chase') {
          g.state = 'investigate'; g.tx = p.tx; g.ty = p.ty; g.waitT = 0;
        }
      }
    }
  }
  pebbleShots = pebbleShots.filter((p) => p.t < 1.05);
  for (const r of ripples) r.t += dt;
  ripples = ripples.filter((r) => r.t < 1.2);

  // guards
  for (const g of guards) {
    const see = guardSees(g);
    if (see > 0) {
      const before = g.detect;
      g.detect = Math.min(1, g.detect + see * dt * 0.85);
      if (before < 0.35 && g.detect >= 0.35) sfx.suspicious();
      if (g.detect >= 1 && g.state !== 'chase') { g.state = 'chase'; alarms++; sfx.alarm(); seenFlash = 0.6; }
      if (g.state === 'chase' || g.detect > 0.55) { g.tx = player.x; g.ty = player.y; }
    } else {
      g.detect = Math.max(0, g.detect - dt * (g.state === 'chase' ? 0.12 : 0.3));
      if (g.state === 'chase' && g.detect <= 0.25) { g.state = 'suspicious'; g.lookT = 2.2; }
    }

    let moveTo = null, speed = g.speed;
    if (g.state === 'patrol') {
      moveTo = g.path[g.wp];
      if (dist(g, { x: moveTo[0], y: moveTo[1] }) < 8) {
        g.waitT += dt;
        g.baseAngle = g.angle;
        g.angle = g.baseAngle + Math.sin(timeInLevel * 0.9 + g.x) * 0.7;
        if (g.waitT > 1.4) { g.waitT = 0; g.wp = (g.wp + 1) % g.path.length; }
        moveTo = null;
      }
    } else if (g.state === 'investigate') {
      moveTo = [g.tx, g.ty]; speed = g.speed * 1.35;
      if (dist(g, { x: g.tx, y: g.ty }) < 14) {
        g.waitT += dt; g.angle += Math.sin(timeInLevel * 2.2) * dt * 1.6;
        if (g.waitT > 2.4) { g.state = 'patrol'; g.waitT = 0; }
        moveTo = null;
      }
    } else if (g.state === 'suspicious') {
      const want = Math.atan2(g.ty - g.y, g.tx - g.x);
      g.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, angDiff(want, g.angle)));
      g.lookT -= dt;
      if (g.lookT <= 0 && g.detect < 0.3) g.state = 'patrol';
    } else if (g.state === 'chase') {
      moveTo = [g.tx, g.ty]; speed = 178;
      if (dist(g, player) < 30) { screen = 'caught'; sfx.caught(); return; }
    }
    if (moveTo) {
      const want = Math.atan2(moveTo[1] - g.y, moveTo[0] - g.x);
      g.angle += Math.max(-3.2 * dt, Math.min(3.2 * dt, angDiff(want, g.angle)));
      g.x += Math.cos(g.angle) * speed * dt;
      g.y += Math.sin(g.angle) * speed * dt;
      collide(g, 13, solids());
    }
  }

  // relic & exit
  const relic = { x: level.relic[0], y: level.relic[1] };
  const exit = { x: level.exit[0], y: level.exit[1] };
  if (!hasRelic && dist(player, relic) < 30) {
    hasRelic = true; sfx.relic();
    showMessage('Relic stolen! Reach the glowing exit — unseen');
    for (const g of guards) if (g.state === 'patrol') g.speed *= 1.12;
  }
  if (hasRelic && dist(player, exit) < 34) { screen = 'levelDone'; sfx.win(); }
  else if (!hasRelic && dist(player, exit) < 34 && levelIdx < 2) showMessage('The exit waits — but the relic first');
}

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function conePath(g, range) {
  // vision cone clipped by walls via raycasts
  const half = 0.62, steps = 26;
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

function drawHall() {
  // floor: deep blue stone tiles with a moonlit sheen
  const grad = ctx.createRadialGradient(480, 300, 120, 480, 300, 720);
  grad.addColorStop(0, '#1d2a4a'); grad.addColorStop(1, '#0b1226');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = 'rgba(140,170,255,0.07)'; ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD.w; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); ctx.stroke(); }
  for (let y = 0; y <= WORLD.h; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); ctx.stroke(); }
  // carpet runner
  ctx.fillStyle = 'rgba(122,32,54,0.5)';
  ctx.fillRect(90, 268, 780, 64);
  ctx.strokeStyle = 'rgba(232,197,120,0.55)'; ctx.lineWidth = 2;
  ctx.strokeRect(90, 268, 780, 64);
  // moonlight pools (shadow patches read as dark alcoves)
  for (const [x, y, w, h] of level.shadows) {
    ctx.fillStyle = 'rgba(2,6,18,0.72)'; rr(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(110,140,220,0.25)'; ctx.stroke();
  }
  // outer walls
  ctx.fillStyle = '#2c3a5f'; ctx.fillRect(0, 0, WORLD.w, 16); ctx.fillRect(0, WORLD.h - 16, WORLD.w, 16);
  ctx.fillRect(0, 0, 16, WORLD.h); ctx.fillRect(WORLD.w - 16, 0, 16, WORLD.h);
  ctx.fillStyle = 'rgba(232,197,120,0.8)';
  ctx.fillRect(0, 16, WORLD.w, 2); ctx.fillRect(0, WORLD.h - 18, WORLD.w, 2);
  // inner walls: marble blocks with gold trim
  for (const [x, y, w, h] of level.walls) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(x + 5, y + 7, w, h, 5); ctx.fill();
    const g2 = ctx.createLinearGradient(x, y, x, y + h);
    g2.addColorStop(0, '#46598a'); g2.addColorStop(1, '#2a3a63');
    ctx.fillStyle = g2; rr(x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(232,197,120,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // crates: wooden cover
  for (const [x, y, w, h] of level.crates) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(x + 4, y + 6, w, h, 4); ctx.fill();
    ctx.fillStyle = '#7a5230'; rr(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = '#4c3018'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
    ctx.strokeStyle = 'rgba(60,38,18,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,160,0.18)'; ctx.fillRect(x, y, w, 5);
  }
}

function drawExitAndRelic(t) {
  const [ex, ey] = level.exit;
  const glow = hasRelic ? 0.75 + Math.sin(t * 4) * 0.25 : 0.3;
  const g = ctx.createRadialGradient(ex, ey, 4, ex, ey, 70);
  g.addColorStop(0, `rgba(90,255,190,${glow})`); g.addColorStop(1, 'rgba(90,255,190,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 70, 0, 7); ctx.fill();
  ctx.fillStyle = '#123b2e'; rr(ex - 26, ey - 34, 52, 68, 8); ctx.fill();
  ctx.strokeStyle = '#5affbe'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#b8ffe0'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey + 5);
  if (!hasRelic) {
    const [rx, ry] = level.relic;
    const bob = Math.sin(t * 2.4) * 4;
    const rg = ctx.createRadialGradient(rx, ry + bob, 2, rx, ry + bob, 64);
    rg.addColorStop(0, 'rgba(255,225,150,0.95)'); rg.addColorStop(1, 'rgba(255,225,150,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rx, ry + bob, 64, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2c14'; rr(rx - 24, ry + 16, 48, 22, 4); ctx.fill(); // pedestal
    ctx.strokeStyle = '#e8c578'; ctx.stroke();
    ctx.save(); ctx.translate(rx, ry + bob); ctx.rotate(t * 0.9);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = i % 2 ? 8 : 17;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
    ctx.restore();
  }
}

function drawGuard(g, t) {
  const range = 215;
  const danger = g.state === 'chase' ? 1 : g.detect;
  conePath(g, range);
  const cg = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, range);
  const col = danger > 0.6 ? '255,70,60' : danger > 0.25 ? '255,170,60' : '255,225,140';
  cg.addColorStop(0, `rgba(${col},${0.34 + danger * 0.3})`);
  cg.addColorStop(1, `rgba(${col},0.02)`);
  ctx.fillStyle = cg; ctx.fill();
  // body: lantern watchman
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 12, 15, 6, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
  ctx.fillStyle = '#8c2f39'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8c578'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f2c99a'; ctx.beginPath(); ctx.arc(4, 0, 7.5, 0, 7); ctx.fill(); // face
  ctx.fillStyle = '#22304f'; ctx.beginPath(); ctx.arc(1, 0, 8.5, Math.PI * 0.6, Math.PI * 1.4); ctx.fill(); // cap
  ctx.fillStyle = '#ffd873'; ctx.beginPath(); ctx.arc(17, 9, 4.5, 0, 7); ctx.fill(); // lantern
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  // alert mark + detection arc
  if (g.detect > 0.04 || g.state === 'investigate' || g.state === 'suspicious') {
    ctx.fillStyle = g.state === 'chase' ? '#ff5040' : '#ffb03a';
    ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(g.state === 'chase' ? '!' : '?', g.x, g.y - 26 + Math.sin(t * 6) * 2);
  }
  if (g.detect > 0.02) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(g.x, g.y, 21, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = g.detect > 0.6 ? '#ff5040' : '#ffb03a';
    ctx.beginPath(); ctx.arc(g.x, g.y, 21, -Math.PI / 2, -Math.PI / 2 + g.detect * Math.PI * 2); ctx.stroke();
  }
}

function drawPlayer(t) {
  const p = player;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 14, 6, 0, 0, 7); ctx.fill();
  const hidden = inShadow(p) && p.sneak;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  ctx.globalAlpha = hidden ? 0.55 : 1;
  ctx.fillStyle = '#1e4d4a'; ctx.beginPath(); ctx.arc(0, 0, p.sneak ? 11.5 : 13.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7fe8d8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#0d2b29'; ctx.beginPath(); ctx.arc(2, 0, 9, 0, 7); ctx.fill(); // hood
  ctx.fillStyle = '#f2c99a'; ctx.beginPath(); ctx.arc(5, 0, 6, 0, 7); ctx.fill(); // face
  ctx.fillStyle = '#123'; ctx.fillRect(7, -4.5, 4, 9); // mask band
  if (hasRelic) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(-10, 8, 5, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (hidden) {
    ctx.fillStyle = 'rgba(160,220,255,0.9)'; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('hidden', p.x, p.y - 24);
  }
}

function drawHUD() {
  ctx.fillStyle = 'rgba(5,10,24,0.72)'; rr(18, 18, 430, 64, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,120,0.5)'; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`🌙 Moonlight Relic · ${level.name}`, 34, 44);
  ctx.fillStyle = '#cfe0ff'; ctx.font = '14px Georgia, serif';
  ctx.fillText(hasRelic ? 'Relic in hand — reach the EXIT' : 'Steal the glowing relic', 34, 68);
  ctx.fillStyle = 'rgba(5,10,24,0.72)'; rr(WORLD.w - 300, 18, 282, 64, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,120,0.5)'; ctx.stroke();
  ctx.fillStyle = '#cfe0ff'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(`🪨 Pebbles × ${pebblesLeft}   ⏱ ${timeInLevel.toFixed(0)}s   🔔 Alarms ${alarms}`, WORLD.w - 34, 44);
  ctx.fillStyle = '#8fa8d8'; ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD move · SHIFT sneak · CLICK throw pebble', WORLD.w - 34, 68);
  if (messageT > 0) {
    ctx.fillStyle = 'rgba(5,10,24,0.78)';
    const w = ctx.measureText(message).width + 90;
    rr(WORLD.w / 2 - w / 2, WORLD.h - 62, w, 40, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(232,197,120,0.6)'; ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.font = '16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(message, WORLD.w / 2, WORLD.h - 36);
  }
  if (seenFlash > 0) { ctx.fillStyle = `rgba(255,40,30,${seenFlash * 0.35})`; ctx.fillRect(0, 0, WORLD.w, WORLD.h); }
}

function drawOverlay(title, lines, hint) {
  ctx.fillStyle = 'rgba(4,8,20,0.78)'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(title, WORLD.w / 2, 215);
  ctx.fillStyle = '#cfe0ff'; ctx.font = '19px Georgia, serif';
  lines.forEach((l, i) => ctx.fillText(l, WORLD.w / 2, 272 + i * 32));
  ctx.fillStyle = '#7fe8d8'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(hint, WORLD.w / 2, 272 + lines.length * 32 + 44);
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, VW, VH);
  ctx.setTransform(SCALE, 0, 0, SCALE, OX, OY);
  if (!level) loadLevel(0);
  drawHall();
  drawExitAndRelic(t);
  for (const r of ripples) {
    ctx.strokeStyle = `rgba(200,230,255,${0.8 - r.t * 0.6})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, 8 + r.t * 46, 0, 7); ctx.stroke();
  }
  for (const g of guards) drawGuard(g, t);
  for (const p of pebbleShots) {
    const x = p.x + (p.tx - p.x) * p.t, y = p.y + (p.ty - p.y) * p.t - Math.sin(p.t * Math.PI) * 42;
    ctx.fillStyle = '#d8dee9'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  }
  drawPlayer(t);
  // aim marker
  if (screen === 'play') {
    ctx.strokeStyle = 'rgba(127,232,216,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y + 14); ctx.stroke();
  }
  drawHUD();
  if (screen === 'title') drawOverlay('🌙 Moonlight Relic', [
    'Three museum halls. One thief. No witnesses.',
    'Sneak past lantern guards — their cones are truth, shadows are mercy.',
    'WASD / arrows move · SHIFT or C sneak (crouch behind crates)',
    'CLICK throws a pebble to pull a guard away · R restarts a hall',
    'Steal each relic, then reach the glowing EXIT unseen.',
  ], 'Press SPACE or click to begin the heist');
  else if (screen === 'caught') drawOverlay('🚨 Caught!', [
    'A lantern found your face, and the bells did the rest.',
    `Hall ${levelIdx + 1} · survived ${timeInLevel.toFixed(0)}s · alarms ${alarms}`,
  ], 'Press R to try this hall again');
  else if (screen === 'levelDone') drawOverlay('✨ Clean getaway', [
    `${level.name} robbed in ${timeInLevel.toFixed(0)}s · alarms so far ${alarms}`,
    levelIdx + 1 < LEVELS.length ? `Next: ${LEVELS[levelIdx + 1].name}` : 'The last relic is yours.',
  ], 'Press SPACE to continue');
  else if (screen === 'victory') drawOverlay('🏆 Master of Moonlight', [
    `All three relics stolen in ${totalTime.toFixed(0)}s with ${alarms} alarm${alarms === 1 ? '' : 's'}.`,
    alarms === 0 ? 'A ghost story, told by guards who saw nothing.' : 'The museum will hire more lanterns tomorrow.',
  ], 'Press SPACE to play again');
}

// screenshot staging: ?shot=title|play|alarm|win freezes a representative scene
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  loadLevel(shot === 'win' ? 2 : 0);
  if (shot === 'title') screen = 'title';
  if (shot === 'play' || shot === 'alarm') {
    screen = 'play';
    player.x = 430; player.y = 452; player.sneak = true; player.angle = -0.5;
    guards[0].x = 520; guards[0].y = 160; guards[0].angle = 2.6; guards[0].detect = shot === 'alarm' ? 0.82 : 0.3;
    guards[1].x = 350; guards[1].y = 430; guards[1].angle = 0.2;
    guards[2].x = 480; guards[2].y = 330; guards[2].angle = 1.4;
    if (shot === 'alarm') { guards[1].state = 'chase'; guards[1].detect = 1; seenFlash = 0.35; hasRelic = true; }
    ripples.push({ x: 640, y: 380, t: 0.4 });
    message = shot === 'alarm' ? 'Relic stolen! Reach the glowing exit — unseen' : level.name + ' — ' + level.sub;
    messageT = 99;
  }
  if (shot === 'win') { screen = 'victory'; totalTime = 214; alarms = 1; }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
