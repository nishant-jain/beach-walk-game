import { Sound, SoundMode } from './audio';
import { Weather, WeatherKind } from './weather';
import { Life, chunkLife, crabY, drawCrab, drawStandingGull, updateBird, updateCrab, updatePerson } from './creatures';
import { lightAt, moonPos, phaseDot, phaseName, sunPos } from './sky';
import * as S from './sprites';
import {
  CHUNK_W, DEEP, GRASS, LAND_EDGE, Thing, Y0, Y1, chunkThings, hash, mix, rgb, setTide, shellColor, shoreAt, tide, tideAt, tileColor, waterEdge, wavePhase,
} from './world';

// ---- settings (URL options help testing: ?speed=20 makes a day last one minute, ?t=0.6 starts at sunset)
const params = new URLSearchParams(location.search);
const DAY_SECONDS = 20 * 60;
const SPEED = Number(params.get('speed') ?? 1) || 1;
const SEED = Number(params.get('seed') ?? 1) || 1;
let dayT = params.has('t') ? Number(params.get('t')) : 0.5;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const g = canvas.getContext('2d')!;
const sound = new Sound();
const WEATHERS: WeatherKind[] = ['clear', 'cloudy', 'drizzle', 'fog'];
const forcedWeather = params.get('weather') as WeatherKind | null;
const weather = new Weather(forcedWeather && WEATHERS.includes(forcedWeather) ? forcedWeather : null);

// ---- screen and camera
let W = 0, H = 0, DPR = 1, maxDPR = 2, TW = 80, TH = 40, K = 1, HZ = 0, AX = 0, AY = 0, CS = 1;
let camX = 0, camY = 1.2, Z = 1; // Z: camera zoom, eases out while resting
const iso = (x: number, y: number): [number, number] => [AX + ((x - camX) + (y - camY)) * TW / 2, AY + ((x - camX) - (y - camY)) * TH / 2];
const toWorld = (sx: number, sy: number): [number, number] => {
  const dx = sx - AX, dy = sy - AY;
  return [camX + dx / TW + dy / TH, camY + dx / TW - dy / TH];
};

/** Screen point (as seen, with zoom) to world. */
const screenToWorld = (sx: number, sy: number) => toWorld(AX + (sx - AX) / Z, AY + (sy - AY) / Z);

let vignette: HTMLCanvasElement | null = null;
function resize() {
  DPR = Math.min(maxDPR, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const tw = Math.round(Math.max(56, Math.min(84, Math.min(W, H) / 11)) / 2) * 2;
  const cs = Math.min(DPR, 1.5);
  if (tw !== TW || cs !== CS) chunks.clear();
  TW = tw; TH = TW / 2; K = TW / 80; CS = cs;
  HZ = H * 0.2;
  // on wide screens keep the walker left of centre so the beach meets the
  // screen edge well below the horizon, and only open sea reaches it
  AX = W < H ? W * 0.5 : Math.min(W * 0.5, H * 0.62);
  AY = H * 0.68;
  vignette = document.createElement('canvas');
  vignette.width = Math.max(1, Math.round(W / 2));
  vignette.height = Math.max(1, Math.round(H / 2));
  const v = vignette.getContext('2d')!;
  const vg = v.createRadialGradient(vignette.width / 2, vignette.height / 2, Math.min(W, H) * 0.17, vignette.width / 2, vignette.height / 2, Math.max(W, H) * 0.38);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(30,20,40,.3)');
  v.fillStyle = vg;
  v.fillRect(0, 0, vignette.width, vignette.height);
}

// ---- ground chunks: tiles are drawn once into an image per 8-tile strip, then reused
interface Chunk { img: HTMLCanvasElement; things: Thing[] }
const chunks = new Map<number, Chunk>();
function buildChunk(k: number): Chunk {
  const x0 = k * CHUNK_W;
  const span = CHUNK_W + Y1 - Y0;
  const img = document.createElement('canvas');
  img.width = Math.ceil(span * TW / 2 * CS) + 2;
  img.height = Math.ceil(span * TH / 2 * CS) + 2;
  const c = img.getContext('2d')!;
  c.scale(CS, CS);
  const L = (x: number, y: number): [number, number] => [((x - x0) + y - Y0) * TW / 2, ((x - x0) - y + Y1) * TH / 2];
  for (let x = x0; x < x0 + CHUNK_W; x++) {
    for (let y = Y0; y < Y1; y++) {
      const col = tileColor(x, y);
      const [a, b] = L(x, y), [c1, d] = L(x + 1, y), [e, f] = L(x + 1, y + 1), [h, i] = L(x, y + 1);
      c.beginPath();
      c.moveTo(a, b); c.lineTo(c1, d); c.lineTo(e, f); c.lineTo(h, i); c.closePath();
      c.fillStyle = rgb(col);
      c.fill();
      c.strokeStyle = rgb([col[0] * 0.95, col[1] * 0.95, col[2] * 0.95], 0.7);
      c.lineWidth = 1;
      c.stroke();
    }
  }
  // smooth the shoreline: a wet-sand band and a shallow-water band drawn over the tile edges
  const band = (y0f: (x: number) => number, y1f: (x: number) => number, col: string) => {
    c.beginPath();
    for (let x = x0 - 1; x <= x0 + CHUNK_W + 1; x += 0.25) { const [sx, sy] = L(x, y0f(x)); x === x0 - 1 ? c.moveTo(sx, sy) : c.lineTo(sx, sy); }
    for (let x = x0 + CHUNK_W + 1; x >= x0 - 1; x -= 0.25) { const [sx, sy] = L(x, y1f(x)); c.lineTo(sx, sy); }
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  band((x) => shoreAt(x) - 1.5, (x) => shoreAt(x) - 0.7, 'rgb(226,199,151)');
  band((x) => shoreAt(x) - 0.7, (x) => shoreAt(x), 'rgb(214,188,144)');
  band((x) => shoreAt(x), (x) => shoreAt(x) + 0.9, 'rgb(114,209,206)');
  band((x) => shoreAt(x) + 0.9, (x) => shoreAt(x) + 1.8, 'rgb(97,198,202)');
  const things = chunkThings(k, SEED);
  for (const t of things) if (t.kind === 'tuft') { const [sx, sy] = L(t.x, t.y); S.tuft(c, sx, sy, K, t.v); }
  return { img, things };
}
function getChunk(k: number): Chunk {
  let c = chunks.get(k);
  if (!c) { c = buildChunk(k); chunks.set(k, c); }
  return c;
}

// ---- player and world state
const player = { x: 0, y: 1.2, phase: 0, moving: 0, facing: 1, wet: false, still: 0, sitting: false, breathe: 0, blocked: 0 };
const life = new Map<number, Life>();
const getLife = (k: number) => { let l = life.get(k); if (!l) { l = chunkLife(k, SEED); life.set(k, l); } return l; };
let nextGull = 6, nextCricket = 1;
const footprints: { x: number; y: number; t: number; who: S.Character }[] = [];
const sparkles: { x: number; y: number; t: number }[] = [];
const collected = new Set<string>();
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
let shells = Number(store.get('beachwalk.shells') ?? 0) || 0;
const CHARACTERS: S.Character[] = ['human', 'dog', 'crab'];
const SPEEDS: Record<S.Character, number> = { human: 2.4, dog: 2.9, crab: 2.0 };
let character: S.Character = (params.get('who') ?? store.get('beachwalk.who') ?? 'human') as S.Character;
if (!CHARACTERS.includes(character)) character = 'human';
const MODES: SoundMode[] = ['all', 'sounds', 'off'];
let soundMode: SoundMode = (store.get('beachwalk.sound') ?? 'all') as SoundMode;
if (!MODES.includes(soundMode)) soundMode = 'all';
sound.setMode(soundMode);
let time = 0;

// ---- input
const keys = new Set<string>();
let target: [number, number] | null = null;
let pointerHeld = false, pointerId = -1, pointerScreen: [number, number] = [0, 0];
let interacted = false;

function firstInteraction(touch: boolean) {
  if (!interacted) {
    interacted = true;
    showHint(touch ? 'Hold anywhere to walk there' : 'Arrow keys or WASD to walk, or click where to go', 7000);
  }
  sound.start();
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (k === 'c') { firstInteraction(false); nextCharacter(); return; }
  if (k === ' ') { e.preventDefault(); firstInteraction(false); setSitting(!player.sitting); return; }
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  firstInteraction(false);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); pointerHeld = false; });

canvas.addEventListener('pointerdown', (e) => {
  firstInteraction(e.pointerType === 'touch');
  pointerHeld = true;
  pointerId = e.pointerId;
  pointerScreen = [e.clientX, e.clientY];
  // tapping the walker sits down (or stands up)
  const [px, py] = iso(player.x, player.y);
  const hx = AX + (px - AX) * Z, hy = AY + (py - 30 * K - AY) * Z;
  if (Math.hypot(e.clientX - hx, e.clientY - hy) < 40 * K * Z) {
    pointerHeld = false;
    setSitting(!player.sitting);
    return;
  }
  target = screenToWorld(e.clientX, e.clientY);
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointerHeld || e.pointerId !== pointerId) return;
  pointerScreen = [e.clientX, e.clientY];
});
const release = (e: PointerEvent) => { if (e.pointerId === pointerId) pointerHeld = false; };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- HUD
const shellEl = document.getElementById('shellCount')!;
const timeLabel = document.getElementById('timeLabel')!;
const timeDot = document.getElementById('timeDot') as HTMLElement;
const muteBtn = document.getElementById('mute')!;
const hintEl = document.getElementById('hint')!;
let hintTimer = 0;
function showHint(text: string, ms: number) {
  hintEl.textContent = text;
  hintEl.classList.remove('hide');
  clearTimeout(hintTimer);
  if (ms > 0) hintTimer = window.setTimeout(() => hintEl.classList.add('hide'), ms);
}
function setSitting(s: boolean) {
  player.sitting = s;
  player.still = 0;
  if (s) target = null;
  document.body.classList.toggle('resting', s);
}
const ICONS = {
  all: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 18.5a3 2.4 -20 1 1 -1-2.2V4l11-2v12.5a3 2.4 -20 1 1 -1-2.2V6.2L10 7.6V18.5z" fill="currentColor"/></svg>',
  sounds: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  off: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  human: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7" ry="2" fill="currentColor"/><circle cx="12" cy="8" r="3" fill="currentColor"/><path d="M8 13a4 4 0 0 1 8 0v4H8z" fill="currentColor"/><path d="M10 17v5M14 17v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  dog: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><ellipse cx="12" cy="15.5" rx="5" ry="4.2" fill="currentColor"/><ellipse cx="5.5" cy="10" rx="2" ry="2.6" fill="currentColor"/><ellipse cx="9.5" cy="6.5" rx="2" ry="2.6" fill="currentColor"/><ellipse cx="14.5" cy="6.5" rx="2" ry="2.6" fill="currentColor"/><ellipse cx="18.5" cy="10" rx="2" ry="2.6" fill="currentColor"/></svg>',
  crab: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><ellipse cx="12" cy="14" rx="6.5" ry="4.2" fill="currentColor"/><circle cx="4.5" cy="8" r="2.6" fill="currentColor"/><circle cx="19.5" cy="8" r="2.6" fill="currentColor"/><path d="M6.5 15l-4 2M6.5 17l-3 3.5M17.5 15l4 2M17.5 17l3 3.5M7 11L5 9.5M17 11l2-1.5M10 10V8M14 10V8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
const LABELS: Record<SoundMode, string> = { all: 'Sound and music on', sounds: 'Music off, sounds on', off: 'Sound off' };
const whoBtn = document.getElementById('who')!;
function renderButtons() {
  muteBtn.innerHTML = ICONS[soundMode];
  muteBtn.setAttribute('aria-label', LABELS[soundMode] + '. Tap to change');
  muteBtn.title = LABELS[soundMode] + ' (M)';
  muteBtn.classList.toggle('off', soundMode === 'off');
  whoBtn.innerHTML = ICONS[character];
  whoBtn.setAttribute('aria-label', `Walking as the ${character}. Tap to change`);
}
function toggleMute() {
  sound.start();
  soundMode = MODES[(MODES.indexOf(soundMode) + 1) % MODES.length];
  sound.setMode(soundMode);
  store.set('beachwalk.sound', soundMode);
  renderButtons();
  showHint(LABELS[soundMode], 2000);
}
function nextCharacter() {
  character = CHARACTERS[(CHARACTERS.indexOf(character) + 1) % CHARACTERS.length];
  store.set('beachwalk.who', character);
  renderButtons();
  setSitting(false);
}
renderButtons();
muteBtn.addEventListener('click', (e) => { e.stopPropagation(); interacted = true; toggleMute(); });
whoBtn.addEventListener('click', (e) => { e.stopPropagation(); firstInteraction(false); nextCharacter(); });
shellEl.textContent = String(shells);
showHint('Tap anywhere to start, sound on', 0);

document.addEventListener('visibilitychange', () => sound.suspend(document.hidden));

// ---- solid things: the walker slides around rocks, sandcastles, driftwood and people
const PLAYER_R = 0.22;
function obstacles(): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  const k = Math.floor(player.x / CHUNK_W);
  for (let kk = k - 1; kk <= k + 1; kk++) {
    const ch = chunks.get(kk);
    if (ch) for (const t of ch.things) {
      if (t.kind === 'rock') out.push({ x: t.x, y: t.y, r: 0.42 * (0.6 + t.v * 0.7) * (0.8 + ((t.v * 7.3) % 1) * 0.5) });
      else if (t.kind === 'castle') out.push({ x: t.x, y: t.y, r: 0.45 });
      else if (t.kind === 'drift') { out.push({ x: t.x - 0.45, y: t.y, r: 0.22 }, { x: t.x, y: t.y, r: 0.22 }, { x: t.x + 0.45, y: t.y, r: 0.22 }); }
    }
    const l = life.get(kk);
    if (l) for (const p of l.people) {
      if (p.kind === 'towel') { out.push({ x: p.x, y: p.y, r: 0.6 }, { x: p.x - 0.5, y: p.y + 0.4, r: 0.15 }); }
      else out.push({ x: p.x, y: p.y, r: 0.25 });
    }
  }
  return out;
}
function collide() {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of obstacles()) {
      const dx = player.x - o.x, dy = player.y - o.y, d = Math.hypot(dx, dy), min = o.r + PLAYER_R;
      if (d >= min) continue;
      if (d < 1e-4) { player.y -= min; continue; }
      player.x = o.x + (dx / d) * min;
      player.y = o.y + (dy / d) * min;
    }
  }
}

// ---- update
function update(dt: number) {
  time += dt;
  dayT = (dayT + dt * SPEED / DAY_SECONDS) % 1;
  setTide(tideAt(dayT));
  weather.update(dt, dt * SPEED);
  sound.setRain(weather.rain);

  if (pointerHeld) target = screenToWorld(pointerScreen[0], pointerScreen[1]);

  let mx = 0, my = 0;
  const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
  const ky = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
  if (kx || ky) {
    target = null;
    mx = kx; my = ky;
  } else if (target) {
    const vx = target[0] - player.x, vy = target[1] - player.y;
    const d = Math.hypot(vx, vy);
    if (d < 0.08) { if (!pointerHeld) target = null; }
    else { mx = vx / d; my = vy / d; if (d < 0.4) { mx *= d / 0.4; my *= d / 0.4; } }
  }
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  if (player.sitting && len > 0.05) setSitting(false);
  if (player.sitting) { mx = 0; my = 0; }
  player.still = len > 0.05 ? 0 : player.still + dt;
  if (!player.sitting && interacted && player.still > 4 && !player.wet) setSitting(true);
  player.breathe += dt * 1.3;
  Z += ((player.sitting ? 0.8 : 1) - Z) * Math.min(1, dt * 0.7);

  player.wet = player.y > waterEdge(player.x, time) - 0.05;
  const speed = SPEEDS[character] * (player.wet ? 0.62 : 1);
  const want = Math.min(1, Math.hypot(mx, my));
  player.moving += (want - player.moving) * Math.min(1, dt * 10);
  const bx = player.x, by = player.y;
  player.x += mx * speed * dt;
  player.y = Math.max(LAND_EDGE, Math.min(shoreAt(player.x) - tide + 1.1, player.y + my * speed * dt));
  collide();
  // walking into something that can't be passed: give up on a tapped spot after a moment
  const moved = Math.hypot(player.x - bx, player.y - by);
  if (len > 0.3 && moved < speed * dt * 0.2) { player.blocked += dt; if (player.blocked > 0.6 && !pointerHeld) target = null; }
  else player.blocked = 0;
  const screenDx = mx + my;
  if (Math.abs(screenDx) > 0.15) player.facing = screenDx > 0 ? 1 : -1;

  // steps: two per walk cycle, each leaves a footprint
  const before = Math.floor(player.phase * 2);
  player.phase += dt * speed * 0.9 * player.moving;
  if (Math.floor(player.phase * 2) !== before && player.moving > 0.3) {
    sound.step(player.wet);
    if (!player.wet) {
      const side = Math.floor(player.phase * 2) % 2 ? 1 : -1;
      footprints.push({ x: player.x + side * 0.07, y: player.y - side * 0.07, t: time, who: character });
      if (footprints.length > 120) footprints.shift();
    }
  }
  for (let i = footprints.length - 1; i >= 0; i--) {
    const f = footprints[i];
    if (time - f.t > 50 || f.y > waterEdge(f.x, time) - 0.02) footprints.splice(i, 1);
  }

  // shells
  const k = Math.floor(player.x / CHUNK_W);
  for (let kk = k - 1; kk <= k + 1; kk++) {
    const ch = chunks.get(kk);
    if (!ch) continue;
    for (const t of ch.things) {
      if (t.kind !== 'shell' || collected.has(t.id)) continue;
      if (Math.hypot(t.x - player.x, t.y - player.y) < 0.5) {
        collected.add(t.id);
        shells++;
        store.set('beachwalk.shells', String(shells));
        shellEl.textContent = String(shells);
        sparkles.push({ x: t.x, y: t.y, t: time });
        sound.pickup();
      }
    }
  }

  // crabs and gulls nearby
  for (let kk = k - 4; kk <= k + 4; kk++) {
    const l = getLife(kk);
    for (const c of l.crabs) updateCrab(c, dt, time, player.x, player.y, character !== 'crab');
    for (const p of l.people) updatePerson(p, dt, player.x, player.y);
    for (const b of l.birds) if (updateBird(b, dt, time, player.x, player.y)) { sound.flap(); sound.gullCall(0.9, Math.sign(b.vx) * 0.4); }
  }
  for (const key of life.keys()) if (Math.abs(key - k) > 20) life.delete(key);

  // ambient wildlife: gulls by day, crickets from the dunes at night
  const L = lightAt(dayT);
  sound.updateMusic(L.dark);
  if (time > nextGull) {
    if (L.dark < 0.4 && weather.rain < 0.5) sound.gullCall(0.35 + Math.random() * 0.4, Math.random() * 1.6 - 0.8);
    nextGull = time + 7 + Math.random() * 14;
  }
  if (time > nextCricket) {
    const landward = Math.max(0, Math.min(1, (shoreAt(player.x) - player.y) / 8 + 0.3));
    sound.cricket(Math.max(0, L.dark - 0.3) * 1.4 * landward, Math.random() * 1.2 - 0.6);
    nextCricket = time + 0.35 + Math.random() * 0.9;
  }

  const follow = Math.min(1, dt * 2.5);
  camX += (player.x - camX) * follow;
  // never let the shoreline climb into the horizon band: if the walker heads
  // inland, the camera stays seaward and the walker moves down the screen
  const camYmin = shoreAt(player.x) - tide + 1.1 - (AY - HZ - AX / 2 - 0.12 * H) / (Z * TH);
  camY += (Math.max(player.y, camYmin) - camY) * follow;

  const wave = 0.5 - 0.5 * Math.cos(wavePhase(player.x, time) * Math.PI * 2);
  const near = Math.max(0, Math.min(1, 1 - (shoreAt(player.x) - tide - player.y) / 10));
  sound.update(wave, near, time);

  // forget strips far behind
  for (const key of chunks.keys()) if (Math.abs(key - k) > 14) chunks.delete(key);
}

// ---- draw
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), s: 0.6 + hash(i, 3) * 1.4, p: hash(i, 4) * 6 }));
const CLOUDS = [[0.12, 0.35, 0.14], [0.3, 0.55, 0.1], [0.62, 0.25, 0.16], [0.85, 0.45, 0.12], [1.05, 0.6, 0.08], [0.48, 0.7, 0.07]];

function lightPath(cx: number, strength: number, col: string, wl: number) {
  if (strength <= 0.01) return;
  for (let i = 0; i < 150; i++) {
    const t = hash(i, 2);
    const sy = HZ + 4 + t * t * H * 0.5;
    const spread = 10 + t * H * 0.13;
    const wob = Math.sin(time * (0.8 + hash(i, 7)) + i) * 6;
    const sx = cx + (hash(i, 1) - 0.5) * 2 * spread + wob;
    const a = (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7))) * (1 - t * 0.6) * strength;
    g.fillStyle = col.replace('A', a.toFixed(3));
    g.fillRect(sx, sy, (8 + hash(i, 5) * 18) * (0.5 + t) * wl, 1.4 + t * 1.4);
  }
}

function draw() {
  const light = lightAt(dayT);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.globalCompositeOperation = 'source-over';

  // far sea
  g.fillStyle = rgb(DEEP);
  g.fillRect(0, 0, W, H);

  // the world is drawn zoomed around the walker's anchor point
  g.setTransform(DPR * Z, 0, 0, DPR * Z, DPR * AX * (1 - Z), DPR * AY * (1 - Z));
  const vx0 = AX - AX / Z, vx1 = AX + (W - AX) / Z, vy0 = AY - AY / Z, vy1 = AY + (H - AY) / Z;
  const hzw = AY + (HZ - AY) / Z;
  const xs = [toWorld(vx0, vy0)[0], toWorld(vx1, vy0)[0], toWorld(vx0, vy1)[0], toWorld(vx1, vy1)[0]];
  const xmin = Math.min(...xs) - 3, xmax = Math.max(...xs) + 3;
  g.fillStyle = rgb(GRASS);
  g.beginPath();
  const pts = [iso(xmin, Y0 + 1), iso(xmax, Y0 + 1), iso(xmax, -300), iso(xmin, -300)];
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();

  // tiles
  for (let k = Math.floor((xmin - 24) / CHUNK_W); k <= Math.floor((xmax + 24) / CHUNK_W); k++) {
    const x0 = k * CHUNK_W;
    const span = CHUNK_W + Y1 - Y0;
    const [ox, oy] = iso(x0, 0);
    const left = ox + Y0 * TW / 2, top = oy - Y1 * TH / 2;
    const w = span * TW / 2, h = span * TH / 2;
    if (left > vx1 || left + w < vx0 || top > vy1 || top + h < hzw - 10) continue;
    const ch = getChunk(k);
    g.drawImage(ch.img, left, top, ch.img.width / CS, ch.img.height / CS);
  }

  // waves
  const step = 0.25;
  const edge = (x: number) => waterEdge(x, time);
  // incoming crests
  g.lineCap = 'round';
  for (const off of [0, 0.5]) {
    g.lineWidth = 2.5;
    let prevF = -1;
    let started = false;
    let segA = 0;
    for (let x = xmin; x <= xmax; x += step) {
      const f = (((0.5 - wavePhase(x, time) + off) % 1) + 1) % 1;
      const y = shoreAt(x) - tide + 0.25 + 3.8 * f + 0.08 * Math.sin(x * 2.3);
      const [sx, sy] = iso(x, y);
      if (!started || Math.abs(f - prevF) > 0.5) {
        if (started) g.stroke();
        g.beginPath();
        g.moveTo(sx, sy);
        started = true;
        segA = 0;
      } else g.lineTo(sx, sy);
      if (++segA % 8 === 0) {
        g.strokeStyle = `rgba(255,255,255,${(0.45 * Math.sin(Math.PI * (1 - f))).toFixed(3)})`;
        g.stroke();
        g.beginPath();
        g.moveTo(sx, sy);
      }
      prevF = f;
    }
    if (started) g.stroke();
  }
  // far swell lines
  for (const [o, a] of [[6, 0.22], [9.5, 0.15]] as const) {
    g.beginPath();
    for (let x = xmin; x <= xmax; x += step * 2) {
      const [sx, sy] = iso(x, shoreAt(x) + o + 0.15 * Math.sin(x * 0.9 + time * 0.4));
      x === xmin ? g.moveTo(sx, sy) : g.lineTo(sx, sy);
    }
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = 2;
    g.stroke();
  }
  // tide: at high tide the sea covers the wet sand, at low tide wet sand shows past the usual shoreline
  if (Math.abs(tide) > 0.02) {
    g.beginPath();
    for (let x = xmin; x <= xmax; x += step * 2) { const [sx, sy] = iso(x, shoreAt(x)); x === xmin ? g.moveTo(sx, sy) : g.lineTo(sx, sy); }
    for (let x = xmax; x >= xmin - 0.01; x -= step * 2) { const [sx, sy] = iso(x, shoreAt(x) - tide); g.lineTo(sx, sy); }
    g.closePath();
    g.fillStyle = tide > 0 ? 'rgb(114,209,206)' : 'rgb(208,180,136)';
    g.fill();
  }
  // wash running up the sand
  g.beginPath();
  for (let x = xmin; x <= xmax; x += step) { const [sx, sy] = iso(x, edge(x)); x === xmin ? g.moveTo(sx, sy) : g.lineTo(sx, sy); }
  for (let x = xmax; x >= xmin; x -= step) { const [sx, sy] = iso(x, shoreAt(x) + Math.max(0, -tide) + 0.5); g.lineTo(sx, sy); }
  g.closePath();
  g.fillStyle = 'rgba(140,222,214,.55)';
  g.fill();
  // foam edge
  for (const [o, a, w] of [[0, 0.95, 4.5], [0.18, 0.45, 8]] as const) {
    g.beginPath();
    for (let x = xmin; x <= xmax; x += step) {
      const [sx, sy] = iso(x, edge(x) + o + 0.05 * Math.sin(x * 3 + time));
      x === xmin ? g.moveTo(sx, sy) : g.lineTo(sx, sy);
    }
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = w * K;
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.7)';
  for (let x = Math.floor(xmin * 3) / 3; x < xmax; x += 0.33) {
    const [sx, sy] = iso(x, edge(x) + 0.12 + hash(x, 9) * 0.4);
    g.beginPath();
    g.arc(sx, sy, (1 + hash(x, 3) * 2) * K, 0, 7);
    g.fill();
  }

  // sun or moon reflection on the water
  g.save();
  g.beginPath();
  for (let x = xmin; x <= xmax; x += step * 2) { const [sx, sy] = iso(x, edge(x) + 0.3); x === xmin ? g.moveTo(sx, sy) : g.lineTo(sx, sy); }
  const [fx1, fy1] = iso(xmax, 200), [fx2, fy2] = iso(xmin, 200);
  g.lineTo(fx1, fy1); g.lineTo(fx2, fy2);
  g.closePath();
  g.clip();
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sun = sunPos(dayT), moon = moonPos(dayT);
  const clear = 1 - weather.cloud * 0.75;
  if (sun) lightPath(W * (0.12 + 0.76 * sun.u), (Math.max(0, 1 - sun.elev * 1.2) * 0.9 + 0.12) * clear, 'rgba(255,236,190,A)', 1);
  if (moon && light.dark > 0.4) lightPath(W * (0.88 - 0.76 * moon.u), 0.55 * light.dark * clear, 'rgba(225,232,255,A)', 0.7);
  g.restore();
  g.setTransform(DPR * Z, 0, 0, DPR * Z, DPR * AX * (1 - Z), DPR * AY * (1 - Z));

  // footprints
  for (const f of footprints) {
    const a = Math.max(0, 0.3 * (1 - (time - f.t) / 50));
    const [sx, sy] = iso(f.x, f.y);
    g.fillStyle = `rgba(150,115,70,${a})`;
    g.beginPath();
    if (f.who === 'human') g.ellipse(sx, sy, 4 * K, 2.4 * K, 0.46, 0, 7);
    else if (f.who === 'dog') { for (const [dx, dy] of [[0, 0], [-2.5, -2.5], [0, -3.4], [2.5, -2.5]]) g.ellipse(sx + dx * K, sy + dy * K, (dx || dy ? 1 : 2) * K, (dx || dy ? 0.9 : 1.5) * K, 0, 0, 7); }
    else for (const d of [-5, -2, 2, 5]) g.ellipse(sx + d * K, sy + Math.abs(d) * 0.3 * K, 0.9 * K, 0.7 * K, 0, 0, 7);
    g.fill();
  }

  // things, back to front
  const things: { d: number; f: () => void }[] = [];
  const flying: { sx: number; sy: number; b: import('./creatures').Bird }[] = [];
  for (let k = Math.floor((xmin - 16) / CHUNK_W); k <= Math.floor((xmax + 16) / CHUNK_W); k++) {
    const ch = chunks.get(k);
    if (!ch) continue;
    for (const t of ch.things) {
      if (t.kind === 'tuft' || (t.kind === 'shell' && collected.has(t.id))) continue;
      const [sx, sy] = iso(t.x, t.y);
      if (sx < vx0 - 150 || sx > vx1 + 150 || sy < hzw - 40 || sy > vy1 + 200) continue;
      let f: () => void;
      switch (t.kind) {
        case 'palm': f = () => S.palm(g, sx, sy, K, t.v, time); break;
        case 'rock': f = () => S.rock(g, sx, sy, K, t.v, t.y > waterEdge(t.x, time) - 0.15 ? 0.5 - 0.5 * Math.cos(wavePhase(t.x, time) * Math.PI * 2) : -1); break;
        case 'drift': f = () => S.driftwood(g, sx, sy, K); break;
        case 'castle': f = () => S.sandcastle(g, sx, sy, K, time); break;
        default: f = () => (t.v > 0.75 ? S.spiralShell(g, sx, sy, K) : S.fanShell(g, sx, sy, K, shellColor(t.v)));
      }
      things.push({ d: t.x - t.y, f });
    }
  }
  for (let k = Math.floor((xmin - 16) / CHUNK_W); k <= Math.floor((xmax + 16) / CHUNK_W); k++) {
    const l = life.get(k);
    if (!l) continue;
    for (const c of l.crabs) {
      const cy = crabY(c);
      const [sx, sy] = iso(c.x, cy);
      if (sx < vx0 - 60 || sx > vx1 + 60 || sy < hzw || sy > vy1 + 60) continue;
      things.push({ d: c.x - cy, f: () => drawCrab(g, sx, sy, K, c, time) });
    }
    for (const p of l.people) {
      const [sx, sy] = iso(p.x, p.y);
      if (sx < vx0 - 120 || sx > vx1 + 120 || sy < hzw - 40 || sy > vy1 + 120) continue;
      if (p.kind === 'towel') {
        const [ux, uy] = iso(p.x - 0.5, p.y + 0.4);
        things.push({ d: p.x - p.y - 0.6, f: () => S.towel(g, sx, sy, K, p.towel) });
        things.push({ d: p.x - p.y - 0.3, f: () => S.umbrella(g, ux, uy, K, p.shade[0], p.shade[1]) });
        things.push({ d: p.x - p.y, f: () => S.human(g, sx, sy, K, time * 1.3 + p.phase, 0, 1, false, 1, p.look) });
      } else {
        things.push({ d: p.x - p.y, f: () => S.human(g, sx, sy, K, p.phase, 1, p.dir, p.y > waterEdge(p.x, time) - 0.05, 0, p.look) });
      }
    }
    for (const b of l.birds) {
      if (b.state === 'gone') continue;
      const [sx, sy] = iso(b.x, b.y);
      if (sx < vx0 - 100 || sx > vx1 + 100 || sy < hzw - 200 || sy > vy1 + 60) continue;
      if (b.state === 'stand') things.push({ d: b.x - b.y, f: () => drawStandingGull(g, sx, sy, K, b, time) });
      else flying.push({ sx, sy, b });
    }
  }
  const [px, py] = iso(player.x, player.y);
  const sitV = player.sitting ? 1 : 0;
  things.push({ d: player.x - player.y, f: () => {
    if (character === 'dog') S.dog(g, px, py, K, player.sitting ? player.breathe : player.phase, player.moving, player.facing, sitV, time);
    else if (character === 'crab') S.crabWalker(g, px, py, K, player.phase, player.moving, sitV, time);
    else S.human(g, px, py, K, player.sitting ? player.breathe : player.phase, player.moving, player.facing, player.wet, sitV);
  } });
  things.sort((a, b) => a.d - b.d).forEach((t) => t.f());

  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i], age = time - s.t;
    if (age > 0.9) { sparkles.splice(i, 1); continue; }
    const [sx, sy] = iso(s.x, s.y);
    g.strokeStyle = `rgba(255,255,255,${1 - age / 0.9})`;
    g.lineWidth = 2;
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2, d1 = 6 + age * 30, d2 = d1 + 6;
      g.beginPath();
      g.moveTo(sx + Math.cos(a) * d1, sy - 10 + Math.sin(a) * d1 * 0.7);
      g.lineTo(sx + Math.cos(a) * d2, sy - 10 + Math.sin(a) * d2 * 0.7);
      g.stroke();
    }
  }

  // gulls in the air, with their shadows on the sand
  for (const { sx, sy, b } of flying) {
    const a = Math.max(0, 1 - (time - b.t) / 7);
    const h = b.lift * TH * 1.6;
    g.fillStyle = `rgba(60,40,20,${(0.2 * a / (1 + b.lift * 0.3)).toFixed(3)})`;
    g.beginPath(); g.ellipse(sx, sy, 10 * K, 3 * K, 0, 0, 7); g.fill();
    S.gull(g, sx, sy - 16 * K - h, 1.1 * K, time * 9 + b.seed, `rgba(255,255,255,${a.toFixed(3)})`);
  }

  // raindrop rings
  if (weather.rain > 0.05) {
    g.lineWidth = 1;
    const n = Math.floor(40 * weather.rain);
    for (let i = 0; i < n; i++) {
      const ph = time * 1.4 + hash(i, 3);
      const cyc = Math.floor(ph), age = ph - cyc;
      const [sx, sy] = iso(camX + (hash(i, cyc) - 0.5) * 26, camY + (hash(cyc, i) - 0.5) * 22);
      g.strokeStyle = `rgba(255,255,255,${(0.35 * (1 - age)).toFixed(3)})`;
      g.beginPath(); g.ellipse(sx, sy, (2 + age * 7) * K, (1 + age * 3.5) * K, 0, 0, 7); g.stroke();
    }
  }

  // open sea in the distance: blend the tiles into one smooth deep colour
  // toward the horizon, so the far water reads as a surface, not a grid
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const far = g.createLinearGradient(0, HZ, 0, HZ + H * 0.16);
  far.addColorStop(0, rgb(mix(DEEP, [150, 196, 214], 0.35)));
  far.addColorStop(0.3, rgb(mix(DEEP, [150, 196, 214], 0.12), 0.75));
  far.addColorStop(0.65, rgb(DEEP, 0.3));
  far.addColorStop(1, rgb(DEEP, 0));
  g.fillStyle = far;
  g.fillRect(0, HZ, W, H * 0.16);

  // time of day colour over the whole world, greyer under cloud
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = rgb(light.tint);
  g.fillRect(0, 0, W, H);
  const grey = weather.cloud * 0.4 + weather.rain * 0.15;
  if (grey > 0.02) {
    g.fillStyle = rgb(mix([255, 255, 255], [196, 202, 214], grey));
    g.fillRect(0, 0, W, H);
  }
  g.globalCompositeOperation = 'source-over';

  const dull = Math.min(1, weather.cloud * 0.45 + weather.fog * 0.45);
  const skyGrey: [number, number, number] = light.dark > 0.5 ? [40, 46, 62] : [188, 194, 204];
  drawSky({ ...light, top: mix(light.top, skyGrey, dull), hz: mix(light.hz, skyGrey, dull * 0.8) }, sun, moon);

  if (weather.fog > 0.02) {
    const fc = mix(light.hz, light.dark > 0.5 ? [60, 70, 95] : [235, 238, 242], 0.5);
    const fg = g.createLinearGradient(0, 0, 0, H);
    fg.addColorStop(0, rgb(fc, 0.75 * weather.fog));
    fg.addColorStop(0.35, rgb(fc, 0.55 * weather.fog));
    fg.addColorStop(1, rgb(fc, 0.3 * weather.fog));
    g.fillStyle = fg;
    g.fillRect(0, 0, W, H);
  }
  if (weather.rain > 0.05) {
    g.strokeStyle = `rgba(235,240,248,${(0.5 * weather.rain).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    const n = Math.floor(220 * weather.rain);
    for (let i = 0; i < n; i++) {
      const sp = 480 + hash(i, 5) * 220;
      const x = (((hash(i, 1) * W * 1.2 + time * sp * 0.18) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
      const y = ((hash(i, 2) * H + time * sp) % (H + 40)) - 20;
      g.moveTo(x, y);
      g.lineTo(x - 3, y - 14);
    }
    g.stroke();
  }

  if (vignette) g.drawImage(vignette, 0, 0, W, H);

  if (pointerHeld) {
    const [rx, ry] = pointerScreen;
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(rx, ry, 26, 0, 7);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fill();
  }
}

function drawSky(light: ReturnType<typeof lightAt>, sun: ReturnType<typeof sunPos>, moon: ReturnType<typeof moonPos>) {
  // haze where the sea meets the sky
  const hz = g.createLinearGradient(0, HZ, 0, HZ + H * 0.05);
  hz.addColorStop(0, rgb(light.hz, 0.45));
  hz.addColorStop(1, rgb(light.hz, 0));
  g.fillStyle = hz;
  g.fillRect(0, HZ, W, H * 0.05);

  const sk = g.createLinearGradient(0, 0, 0, HZ);
  sk.addColorStop(0, rgb(light.top));
  sk.addColorStop(0.55, rgb([(light.top[0] + light.hz[0] * 1.5) / 2.5, (light.top[1] + light.hz[1] * 1.5) / 2.5, (light.top[2] + light.hz[2] * 1.5) / 2.5]));
  sk.addColorStop(1, rgb(light.hz));
  g.fillStyle = sk;
  g.fillRect(0, 0, W, HZ);

  if (light.dark > 0.25) {
    const a = Math.min(1, (light.dark - 0.25) / 0.5);
    for (const s of STARS) {
      g.fillStyle = `rgba(255,255,240,${(a * (0.5 + 0.5 * Math.sin(time * 1.5 + s.p))).toFixed(3)})`;
      g.fillRect(s.x * W, s.y * HZ * 0.95, s.s, s.s);
    }
  }

  g.save();
  g.beginPath();
  g.rect(0, 0, W, HZ);
  g.clip();
  if (sun) {
    const sx = W * (0.12 + 0.76 * sun.u), sy = HZ + 18 * K - sun.elev * HZ * 1.7;
    const glow = g.createRadialGradient(sx, sy, 5, sx, sy, H * 0.35);
    glow.addColorStop(0, `rgba(255,236,190,${0.9 - sun.elev * 0.4})`);
    glow.addColorStop(0.25, 'rgba(255,210,150,.3)');
    glow.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, HZ);
    g.globalAlpha = 1 - weather.cloud * 0.65;
    g.fillStyle = rgb([255, 214 + 36 * sun.elev, 160 + 80 * sun.elev]);
    g.beginPath();
    g.arc(sx, sy, 30 * K, 0, 7);
    g.fill();
    g.globalAlpha = 1;
  }
  if (moon) {
    const mx = W * (0.88 - 0.76 * moon.u), my = HZ + 10 * K - moon.elev * HZ * 0.75;
    const glow = g.createRadialGradient(mx, my, 3, mx, my, 120 * K);
    glow.addColorStop(0, `rgba(220,230,255,${0.35 * light.dark})`);
    glow.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, HZ);
    g.fillStyle = `rgba(240,242,250,${0.3 + 0.7 * light.dark})`;
    g.beginPath();
    g.arc(mx, my, 18 * K, 0, 7);
    g.fill();
    g.fillStyle = `rgba(200,206,225,${0.6 * light.dark})`;
    g.beginPath(); g.arc(mx - 5 * K, my - 4 * K, 4 * K, 0, 7); g.fill();
    g.beginPath(); g.arc(mx + 6 * K, my + 5 * K, 3 * K, 0, 7); g.fill();
  }
  g.restore();

  // clouds drift slowly
  const cc = [255 * 0.6 + light.hz[0] * 0.4, 255 * 0.6 + light.hz[1] * 0.4, 255 * 0.6 + light.hz[2] * 0.4] as [number, number, number];
  g.fillStyle = rgb(mix(cc, [170, 176, 188], weather.cloud * 0.5), (0.5 - light.dark * 0.35) * (1 + weather.cloud * 0.8));
  const nClouds = Math.round(CLOUDS.length * (0.5 + weather.cloud * 1.5));
  for (let i = 0; i < nClouds; i++) {
    const [cx0, cy0, cw0] = CLOUDS[i % CLOUDS.length];
    const cx = cx0 + Math.floor(i / CLOUDS.length) * 0.37, cy = (cy0 + Math.floor(i / CLOUDS.length) * 0.31) % 0.8 + 0.1, cw = cw0 * (1 + weather.cloud * 0.5);
    const x = ((cx * W + time * 4 - camX * 2) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15;
    g.beginPath(); g.ellipse(x, HZ * cy, W * cw, HZ * 0.07, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + W * cw * 0.3, HZ * cy - HZ * 0.05, W * cw * 0.5, HZ * 0.07, 0, 0, 7); g.fill();
  }

  // a sailboat far out, and gulls by day
  const bx = (((W * 0.3 - camX * 3 + time * 3) % (W + 200)) + W + 200) % (W + 200) - 100;
  g.globalAlpha = 1 - light.dark * 0.6;
  S.sailboat(g, bx, HZ + 20 * K, 0.55 * K);
  g.globalAlpha = 1;
  const day = 1 - light.dark;
  if (day > 0.05) {
    for (let i = 0; i < 4; i++) {
      const sp = 18 + i * 7;
      const x = (((hash(i, 8) * W + time * sp - camX * 10) % (W + 300)) + W + 300) % (W + 300) - 150;
      const y = (i === 3 ? H * 0.45 : HZ * (0.35 + 0.18 * i)) + Math.sin(time * 0.5 + i) * 10;
      S.gull(g, x, y, (i === 3 ? 1.1 : 0.8 + 0.2 * i) * K, time * 6 + i * 2, `rgba(255,255,255,${(0.95 * day).toFixed(2)})`);
    }
  }
}

// ---- main loop, with a simple quality drop if the device is struggling
let last = performance.now();
let slow = 0, hudTimer = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  if (dt > 1 / 40) slow += dt; else slow = Math.max(0, slow - dt);
  if (slow > 3 && maxDPR > 1) { maxDPR = 1; resize(); slow = 0; }
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.5;
    timeLabel.textContent = phaseName(dayT);
    timeDot.style.background = phaseDot(dayT);
    document.body.classList.toggle('night', lightAt(dayT).dark > 0.5);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

// for automated checks
(window as unknown as { beach: object }).beach = { player, weather, get dayT() { return dayT; }, get shells() { return shells; }, get character() { return character; }, get tide() { return tide; }, obstacles };
