// World layout: x runs along the shore (endless), y runs from land (negative) to sea (positive).

export const hash = (a: number, b: number): number => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

/** y position where the sea starts, at a given x. */
export function shoreAt(x: number): number {
  return 3.4 + 0.35 * Math.sin(x * 0.55) + 0.15 * Math.sin(x * 1.7) + 0.6 * Math.sin(x * 0.07);
}

export const WAVE_PERIOD = 8; // seconds per wave

/** How far (in tiles) the current wave has washed up onto the sand, at x. */
export function washAt(x: number, time: number): number {
  const p = (time / WAVE_PERIOD) * Math.PI * 2 - x * 0.12;
  return 0.15 + 0.6 * (0.5 - 0.5 * Math.cos(p));
}

/** 0..1 position in the wave cycle at x (0.5 = wave at its highest). */
export function wavePhase(x: number, time: number): number {
  const p = time / WAVE_PERIOD - (x * 0.12) / (Math.PI * 2);
  return p - Math.floor(p);
}

/** Tide, in tiles: positive = high tide (water further up the sand). Set once per frame. */
export let tide = 0;
export function setTide(t: number) { tide = t; }
/** Two tides a day. dayT is the fraction of the day. */
export const tideAt = (dayT: number) => 0.65 * Math.sin(dayT * Math.PI * 4 + 0.6);

/** y of the water's edge right now (sea side is larger y). */
export function waterEdge(x: number, time: number): number {
  return shoreAt(x) - tide - washAt(x, time);
}

export type RGB = [number, number, number];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export const DEEP: RGB = [34, 118, 168];
export const GRASS: RGB = [134, 180, 106];
export const LAND_EDGE = -7.5; // furthest inland the walker goes

export function tileColor(x: number, y: number): RGB {
  const n = hash(x, y) * 0.06 - 0.03;
  const s = shoreAt(x + 0.5);
  let c: RGB;
  if (y < -7) c = mix([124, 176, 104], [150, 192, 112], hash(x * 3, y));
  else if (y < -5.5) c = hash(x, y) > 0.5 ? [214, 206, 150] : [160, 190, 110];
  else if (y < -4) c = [241, 222, 176];
  else if (y < s - 1.2) c = [240, 214, 164];
  else if (y < s) c = mix([228, 200, 152], [212, 186, 142], (y - (s - 1.2)) / 1.2);
  else if (y < s + 3) c = mix([118, 212, 208], [70, 180, 196], (y - s) / 3);
  else c = mix([70, 180, 196], DEEP, Math.min(1, (y - s - 3) / 8));
  return [c[0] * (1 + n), c[1] * (1 + n), c[2] * (1 + n)];
}

export type Kind = 'palm' | 'rock' | 'shell' | 'castle' | 'drift' | 'tuft';
export interface Thing {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  v: number; // variant / size, 0..1
}

export const CHUNK_W = 8;
export const Y0 = -16;
export const Y1 = 14;

const SHELL_COLORS = ['#f4b6b0', '#f7d1a8', '#f2c4d8', '#f4e6d4'];
export const shellColor = (v: number) => SHELL_COLORS[Math.floor(v * SHELL_COLORS.length) % SHELL_COLORS.length];

/** Objects that live in chunk k, made the same way every time from the seed. */
export function chunkThings(k: number, seed: number): Thing[] {
  const out: Thing[] = [];
  const x0 = k * CHUNK_W;
  const r = (i: number, j: number) => hash(k * 13.17 + i + seed * 0.731, j + seed * 1.37);
  const nPalms = 1 + Math.floor(r(1, 1) * 3);
  for (let i = 0; i < nPalms; i++) out.push({ id: `p${k}.${i}`, kind: 'palm', x: x0 + r(2, i) * CHUNK_W, y: -9 - r(3, i) * 6, v: r(4, i) });
  for (let i = 0; i < 9; i++) out.push({ id: `t${k}.${i}`, kind: 'tuft', x: x0 + r(5, i) * CHUNK_W, y: -5.2 - r(6, i) * 3, v: r(7, i) });
  const nShells = 2 + Math.floor(r(8, 1) * 3);
  for (let i = 0; i < nShells; i++) {
    const x = x0 + r(9, i) * CHUNK_W;
    out.push({ id: `s${k}.${i}`, kind: 'shell', x, y: -3.5 + r(10, i) * (shoreAt(x) + 3.1), v: r(11, i) });
  }
  // rocks: out at sea, in the surf, and a few on the sand
  const nSea = r(12, 1) > 0.3 ? 1 + Math.floor(r(12, 2) * 2.5) : 0;
  for (let i = 0; i < nSea; i++) {
    const x = x0 + r(13, i) * CHUNK_W;
    out.push({ id: `r${k}.${i}`, kind: 'rock', x, y: shoreAt(x) + 2 + r(14, i) * 8, v: r(15, i) });
  }
  if (r(24, 1) > 0.6) {
    const x = x0 + r(25, 1) * CHUNK_W, n = 1 + Math.floor(r(26, 1) * 3);
    for (let i = 0; i < n; i++) out.push({ id: `rs${k}.${i}`, kind: 'rock', x: x + (r(27, i) - 0.5) * 1.6, y: shoreAt(x) + 0.2 + r(28, i) * 1.2, v: r(29, i) * 0.6 });
  }
  if (r(30, 1) > 0.55) {
    const n = 1 + Math.floor(r(31, 1) * 2);
    for (let i = 0; i < n; i++) {
      const x = x0 + r(32, i) * CHUNK_W;
      out.push({ id: `rb${k}.${i}`, kind: 'rock', x, y: -4.5 + r(33, i) * (shoreAt(x) + 2.5), v: r(34, i) * 0.55 });
    }
  }
  if (r(16, 1) > 0.75) out.push({ id: `d${k}`, kind: 'drift', x: x0 + r(17, 1) * CHUNK_W, y: -2 + r(18, 1) * 3, v: r(19, 1) });
  if (r(20, 1) > 0.85) out.push({ id: `c${k}`, kind: 'castle', x: x0 + r(21, 1) * CHUNK_W, y: -3 + r(22, 1) * 2, v: r(23, 1) });
  return out;
}
