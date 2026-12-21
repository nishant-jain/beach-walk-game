// Crabs on the wet sand and gulls on the beach. Both react when the walker comes close.
import { CHUNK_W, hash, shoreAt, tide } from './world';
import type { Look } from './sprites';

export interface Crab {
  id: string;
  x: number;
  off: number; // how far up the sand from the shoreline
  homeX: number;
  state: 'idle' | 'flee' | 'hidden';
  t: number; // when the state began
  vx: number;
  moveUntil: number;
  walk: number;
  size: number;
}

export interface Bird {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  state: 'stand' | 'fly' | 'gone';
  t: number;
  vx: number;
  vy: number;
  lift: number; // height above the sand, in tiles
  facing: number;
  seed: number;
}

/** Other people: very rare. A stroller walks the shoreline; a sunbather sits on a towel. */
export interface Person {
  id: string;
  kind: 'stroll' | 'towel';
  x: number;
  y: number;
  homeX: number;
  off: number;
  dir: number;
  speed: number;
  phase: number;
  look: Look;
  towel: string;
  shade: [string, string];
}

export interface Life { crabs: Crab[]; birds: Bird[]; people: Person[] }

const SKIN = ['#f1c7a3', '#d99a6c', '#b87a4b', '#8d5a3b', '#e8b48a'];
const SHIRT = [['#6aa6d8', '#8cc0ea'], ['#f2c14e', '#f7d77f'], ['#9ad18b', '#b8e2ab'], ['#c79ad8', '#dbb8e7'], ['#ffffff', '#e8eef4'], ['#e86a6a', '#f29090']];
const SHORTS = ['#2f4f6f', '#e8e0cc', '#6b4a2a', '#4f7f5f', '#d06a4a'];
const HAIR = ['#2a1c14', '#4a3020', '#8a5a2a', '#d9b26a', '#b0b0b0'];
const HATS = [null, null, '#f2d58c', '#ffffff', '#e86a6a'];
const TOWELS = ['#5fb0e0', '#f07a5f', '#f2c14e', '#9ad18b', '#c79ad8'];
const pick = <T,>(a: T[], v: number) => a[Math.floor(v * a.length) % a.length];
function makeLook(v: (i: number) => number): Look {
  const skin = pick(SKIN, v(1)), [shirt, stripe] = pick(SHIRT, v(2));
  return { skin, legs: skin, shirt, stripe, shorts: pick(SHORTS, v(3)), hair: pick(HAIR, v(4)), hat: pick(HATS, v(5)) };
}

export function updatePerson(p: Person, dt: number, px: number, py: number) {
  if (p.kind !== 'stroll') return;
  // a stroller waits politely if the walker is right in front of them
  const ahead = (px - p.x) * p.dir;
  if (ahead > 0 && ahead < 0.9 && Math.abs(py - p.y) < 0.55) return;
  p.x += p.dir * p.speed * dt;
  if (p.x > p.homeX + 12) p.dir = -1;
  if (p.x < p.homeX - 12) p.dir = 1;
  p.y = shoreAt(p.x) - tide - p.off;
  p.phase += dt * p.speed * 0.9;
}

export function chunkLife(k: number, seed: number): Life {
  const r = (i: number, j: number) => hash(k * 7.31 + i + seed * 0.53, j + seed * 2.11);
  const x0 = k * CHUNK_W;
  const crabs: Crab[] = [];
  const nC = r(1, 1) > 0.55 ? 1 + Math.floor(r(2, 1) * 1.6) : 0;
  for (let i = 0; i < nC; i++) {
    const x = x0 + r(3, i) * CHUNK_W;
    crabs.push({ id: `cr${k}.${i}`, x, homeX: x, off: 0.5 + r(4, i) * 1.1, state: 'idle', t: 0, vx: 0, moveUntil: 0, walk: 0, size: 0.8 + r(5, i) * 0.4 });
  }
  const birds: Bird[] = [];
  if (r(6, 1) > 0.5) {
    const n = 1 + Math.floor(r(7, 1) * 3);
    const cx = x0 + r(8, 1) * CHUNK_W;
    for (let i = 0; i < n; i++) {
      const x = cx + (r(9, i) - 0.5) * 2.5, y = -2.5 + r(10, i) * (shoreAt(cx) + 0.5);
      birds.push({ id: `b${k}.${i}`, x, y, homeX: x, homeY: y, state: 'stand', t: 0, vx: 0, vy: 0, lift: 0, facing: r(11, i) > 0.5 ? 1 : -1, seed: r(12, i) * 10 });
    }
  }
  // people are very rare: about one stroller and one sunbather every 250 to 300 tiles of beach
  const people: Person[] = [];
  const v = (j: number) => r(40 + j, 7);
  if (r(14, 3) > 0.965) {
    const x = x0 + r(15, 3) * CHUNK_W, off = 0.7 + r(16, 3) * 1.2;
    people.push({ id: `ps${k}`, kind: 'stroll', x, y: shoreAt(x) - off, homeX: x, off, dir: r(17, 3) > 0.5 ? 1 : -1, speed: 0.8 + r(18, 3) * 0.5, phase: 0, look: makeLook(v), towel: '', shade: ['', ''] });
  }
  if (r(19, 3) > 0.97) {
    const x = x0 + r(20, 3) * CHUNK_W, y = -4 + r(21, 3) * 2;
    const u = pick(TOWELS, r(22, 3));
    people.push({ id: `pt${k}`, kind: 'towel', x, y, homeX: x, off: 0, dir: 1, speed: 0, phase: r(23, 3) * 6, look: makeLook((j) => r(50 + j, 9)), towel: u, shade: [pick(TOWELS, r(24, 3) + 0.2), '#ffffff'] });
  }
  return { crabs, birds, people };
}

export const crabY = (c: Crab) => shoreAt(c.x) - tide - c.off;

export function updateCrab(c: Crab, dt: number, time: number, px: number, py: number, scary = true) {
  const d = Math.hypot(c.x - px, crabY(c) - py);
  if (c.state === 'idle') {
    if (scary && d < 2.2) {
      c.state = 'flee';
      c.t = time;
      c.vx = (c.x >= px ? 1 : -1) * 3.2;
    } else if (time > c.moveUntil + 1.5 + hash(c.homeX, time | 0) * 3) {
      const dir = c.x > c.homeX + 1 ? -1 : c.x < c.homeX - 1 ? 1 : hash(time, c.homeX) > 0.5 ? 1 : -1;
      c.vx = dir * (0.35 + hash(c.homeX, time) * 0.3);
      c.moveUntil = time + 0.4 + hash(time, 3) * 0.6;
    }
    if (time > c.moveUntil) c.vx = 0;
  } else if (c.state === 'flee') {
    if (time - c.t > 1.1) { c.state = 'hidden'; c.t = time; c.vx = 0; }
  } else if (time - c.t > 12 && d > 4.5) {
    c.state = 'idle';
    c.t = time;
  }
  c.x += c.vx * dt;
  c.walk += Math.abs(c.vx) * dt * 6;
}

/** Returns true the moment a gull takes off. */
export function updateBird(b: Bird, dt: number, time: number, px: number, py: number): boolean {
  const d = Math.hypot(b.x - px, b.y - py);
  if (b.state === 'stand') {
    if (d < 2.6) {
      b.state = 'fly';
      b.t = time;
      b.vx = (b.x >= px ? 1 : -1) * (2 + (b.seed % 1));
      b.vy = 1.2;
      b.facing = b.vx > 0 ? 1 : -1;
      return true;
    }
  } else if (b.state === 'fly') {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.lift += dt * (1.2 + (time - b.t) * 0.8);
    if (time - b.t > 7) b.state = 'gone';
  } else if (time - b.t > 45 && Math.hypot(b.homeX - px, b.homeY - py) > 10) {
    b.state = 'stand';
    b.x = b.homeX; b.y = b.homeY; b.lift = 0;
  }
  return false;
}

type Ctx = CanvasRenderingContext2D;

export function drawCrab(g: Ctx, sx: number, sy: number, k: number, c: Crab, time: number) {
  k *= 1.2 * c.size;
  if (c.state === 'hidden') {
    g.fillStyle = 'rgba(110,80,50,.45)';
    g.beginPath();
    g.ellipse(sx, sy - 2 * k, 5 * k, 2.5 * k, 0, 0, 7);
    g.fill();
    // eyes peeking out a while after hiding
    if (time - c.t > 6) {
      g.fillStyle = '#222';
      g.fillRect(sx - 3 * k, sy - 6 * k, 1.6 * k, 3 * k);
      g.fillRect(sx + 1.5 * k, sy - 6 * k, 1.6 * k, 3 * k);
    }
    return;
  }
  let sink = 0;
  if (c.state === 'flee') sink = Math.max(0, (time - c.t - 0.7) / 0.4);
  const leg = Math.sin(c.walk * 2) * 2 * k;
  g.save();
  g.beginPath();
  g.rect(sx - 30 * k, sy - 40 * k, 60 * k, 40 * k + 1);
  g.clip();
  const y = sy + sink * 14 * k;
  g.fillStyle = 'rgba(60,40,20,.25)';
  g.beginPath();
  g.ellipse(sx + 3, sy + 3, 15 * k * (1 - sink * 0.6), 5 * k, 0, 0, 7);
  g.fill();
  g.strokeStyle = '#d0502f';
  g.lineWidth = 2.2 * k;
  g.lineCap = 'round';
  for (const s of [-1, 1]) for (let l = 0; l < 3; l++) {
    const lw = (l % 2 ? leg : -leg);
    g.beginPath();
    g.moveTo(sx + s * 6 * k, y - 5 * k + l * 2.5 * k);
    g.lineTo(sx + s * 15 * k, y - 3 * k + l * 3 * k + lw);
    g.lineTo(sx + s * 17 * k, y + 2 * k + l * 2 * k + lw);
    g.stroke();
  }
  g.fillStyle = '#e8603a';
  g.beginPath(); g.ellipse(sx, y - 7 * k, 11 * k, 7 * k, 0, 0, 7); g.fill();
  g.fillStyle = '#f2805a';
  g.beginPath(); g.ellipse(sx - 2 * k, y - 9 * k, 6 * k, 3 * k, 0, 0, 7); g.fill();
  const claw = c.state === 'flee' ? 4 * k : Math.sin(time * 1.3 + c.homeX) * 1.5 * k;
  for (const s of [-1, 1]) {
    g.fillStyle = '#e8603a';
    g.beginPath(); g.ellipse(sx + s * 14 * k, y - 14 * k - claw, 5 * k, 4 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#222';
    g.beginPath(); g.arc(sx + s * 3.5 * k, y - 15 * k, 1.8 * k, 0, 7); g.fill();
    g.strokeStyle = '#d0502f';
    g.lineWidth = 1.5 * k;
    g.beginPath(); g.moveTo(sx + s * 3.5 * k, y - 13 * k); g.lineTo(sx + s * 3 * k, y - 10 * k); g.stroke();
  }
  g.restore();
}

export function drawStandingGull(g: Ctx, sx: number, sy: number, k: number, b: Bird, time: number) {
  k *= 1.1;
  const peck = Math.max(0, Math.sin(time * 1.7 + b.seed) - 0.7) * 10 * k;
  g.save();
  g.translate(sx, sy);
  g.scale(b.facing, 1);
  g.fillStyle = 'rgba(60,40,20,.2)';
  g.beginPath(); g.ellipse(0, 1, 11 * k, 3.5 * k, 0, 0, 7); g.fill();
  g.strokeStyle = '#e8904a';
  g.lineWidth = 1.6 * k;
  g.beginPath(); g.moveTo(-2 * k, -8 * k); g.lineTo(-3 * k, 0); g.moveTo(2 * k, -8 * k); g.lineTo(2 * k, 0); g.stroke();
  g.fillStyle = '#f7f7f4';
  g.beginPath(); g.ellipse(0, -13 * k, 11 * k, 6.5 * k, -0.15, 0, 7); g.fill();
  g.fillStyle = '#9aa5b1';
  g.beginPath(); g.ellipse(-2 * k, -14 * k, 9 * k, 4 * k, -0.2, 0, 7); g.fill();
  g.fillStyle = '#333';
  g.beginPath(); g.moveTo(-9 * k, -15 * k); g.lineTo(-15 * k, -13 * k); g.lineTo(-9 * k, -12 * k); g.fill();
  g.fillStyle = '#f7f7f4';
  g.beginPath(); g.arc(9 * k, -20 * k + peck, 4.6 * k, 0, 7); g.fill();
  g.fillStyle = '#f2c14e';
  g.beginPath(); g.moveTo(13 * k, -20 * k + peck); g.lineTo(18 * k, -19 * k + peck); g.lineTo(13 * k, -18 * k + peck); g.fill();
  g.fillStyle = '#222';
  g.beginPath(); g.arc(10 * k, -21 * k + peck, 1 * k, 0, 7); g.fill();
  g.restore();
}
