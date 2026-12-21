// Day cycle: t is the fraction of the day, 0 = start of sunrise.
// Sunrise 0-0.10, day 0.10-0.55, sunset 0.55-0.65, night 0.65-1.
import { RGB, mix } from './world';

interface Key { t: number; top: RGB; hz: RGB; tint: RGB; dark: number }
const KEYS: Key[] = [
  { t: 0.0, top: [109, 127, 181], hz: [247, 179, 138], tint: [255, 205, 175], dark: 0.25 },
  { t: 0.08, top: [127, 179, 224], hz: [246, 216, 176], tint: [255, 232, 205], dark: 0.05 },
  { t: 0.2, top: [90, 162, 224], hz: [207, 231, 242], tint: [255, 255, 255], dark: 0 },
  { t: 0.4, top: [90, 162, 224], hz: [214, 233, 240], tint: [255, 252, 245], dark: 0 },
  { t: 0.5, top: [143, 184, 216], hz: [251, 217, 176], tint: [255, 226, 190], dark: 0 },
  { t: 0.58, top: [110, 130, 190], hz: [248, 170, 120], tint: [255, 190, 145], dark: 0.1 },
  { t: 0.64, top: [70, 80, 140], hz: [200, 120, 120], tint: [190, 150, 170], dark: 0.35 },
  { t: 0.7, top: [20, 28, 64], hz: [42, 52, 96], tint: [95, 115, 175], dark: 0.85 },
  { t: 0.93, top: [14, 20, 48], hz: [34, 46, 86], tint: [85, 105, 165], dark: 1 },
  { t: 0.98, top: [40, 50, 100], hz: [110, 100, 140], tint: [140, 140, 190], dark: 0.6 },
  { t: 1.0, top: [109, 127, 181], hz: [247, 179, 138], tint: [255, 205, 175], dark: 0.25 },
];

export interface Light { top: RGB; hz: RGB; tint: RGB; dark: number }

export function lightAt(t: number): Light {
  t = ((t % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const f = (t - a.t) / (b.t - a.t);
  const s = f * f * (3 - 2 * f);
  return { top: mix(a.top, b.top, s), hz: mix(a.hz, b.hz, s), tint: mix(a.tint, b.tint, s), dark: a.dark + (b.dark - a.dark) * s };
}

export function phaseName(t: number): string {
  if (t < 0.1) return 'Sunrise';
  if (t < 0.3) return 'Morning';
  if (t < 0.45) return 'Afternoon';
  if (t < 0.55) return 'Late afternoon';
  if (t < 0.65) return 'Sunset';
  if (t < 0.95) return 'Night';
  return 'Before dawn';
}

export function phaseDot(t: number): string {
  if (t < 0.1) return '#f7a07a';
  if (t < 0.45) return '#f6c94a';
  if (t < 0.65) return '#f09a50';
  return '#c8d2ec';
}

/** Sun: 0..1 across the sky and its height (0 at the horizon, 1 at noon). null when below the horizon. */
export function sunPos(t: number): { u: number; elev: number } | null {
  const u = (t - 0.02) / 0.6;
  if (u < -0.02 || u > 1.02) return null;
  return { u, elev: Math.sin(Math.PI * Math.min(1, Math.max(0, u))) };
}

export function moonPos(t: number): { u: number; elev: number } | null {
  let tt = t < 0.2 ? t + 1 : t;
  const u = (tt - 0.64) / 0.4;
  if (u < 0 || u > 1) return null;
  return { u, elev: Math.sin(Math.PI * u) };
}
