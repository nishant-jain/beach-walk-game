// Flat 2D shapes drawn in code. Each takes the screen point where the thing touches the ground
// and k = scale (1 at an 80 px tile).
type Ctx = CanvasRenderingContext2D;

export function groundShadow(g: Ctx, sx: number, sy: number, rx: number, ry: number, a = 0.22) {
  g.fillStyle = `rgba(60,40,20,${a})`;
  g.beginPath();
  g.ellipse(sx - rx * 0.1, sy + ry * 0.6, rx * 0.8, ry, 0, 0, 7);
  g.fill();
}

export function palm(g: Ctx, sx: number, sy: number, k: number, v: number, time: number) {
  k *= 0.95 + v * 0.25;
  groundShadow(g, sx, sy, 46 * k, 12 * k);
  const lean = (v - 0.5) * 30 * k;
  g.strokeStyle = '#8a6a44';
  g.lineWidth = 7 * k;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(sx, sy);
  g.quadraticCurveTo(sx + 14 * k, sy - 60 * k, sx + lean - 6 * k, sy - 118 * k);
  g.stroke();
  g.strokeStyle = '#a88458';
  g.lineWidth = 2 * k;
  for (let t = 0; t < 8; t++) {
    const f = t / 9;
    const px = sx + (14 * k) * 2 * f * (1 - f) + (lean - 6 * k) * f * f;
    const yy = sy - 14 * k - t * 13 * k;
    g.beginPath();
    g.moveTo(px - 4 * k, yy);
    g.lineTo(px + 4 * k, yy - 2 * k);
    g.stroke();
  }
  const tx = sx + lean - 6 * k, ty = sy - 118 * k;
  const cols = ['#3f8f5a', '#4fa366', '#5cb872'];
  const sway = Math.sin(time * 0.8 + v * 10) * 0.05;
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2 + 0.3 + sway;
    const L = (48 + ((f * 37 + v * 100) % 16)) * k;
    g.strokeStyle = cols[f % 3];
    g.lineWidth = 9 * k;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.3 - 18 * k, tx + Math.cos(a) * L, ty + Math.sin(a) * L * 0.45 + 10 * k);
    g.stroke();
  }
  g.fillStyle = '#6b4a2a';
  for (let q = 0; q < 3; q++) {
    g.beginPath();
    g.arc(tx - 4 * k + q * 5 * k, ty + 5 * k, 4 * k, 0, 7);
    g.fill();
  }
}

export function tuft(g: Ctx, sx: number, sy: number, k: number, v: number) {
  g.strokeStyle = v > 0.5 ? '#7aa35c' : '#8fb26a';
  g.lineWidth = 2 * k;
  g.lineCap = 'round';
  for (let t = -3; t <= 3; t++) {
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(sx + t * 3 * k, sy - 10 * k, sx + t * 5 * k, sy - (16 + ((t + 3) * 13 * v) % 8) * k);
    g.stroke();
  }
}

export function fanShell(g: Ctx, sx: number, sy: number, k: number, col: string) {
  g.save();
  g.translate(sx, sy);
  g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.12)';
  g.beginPath();
  g.ellipse(2, 2, 9, 4, 0, 0, 7);
  g.fill();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, 4);
  g.arc(0, 2, 9, Math.PI * 1.1, Math.PI * 1.9);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(120,60,60,.35)';
  g.lineWidth = 1;
  for (let r = -2; r <= 2; r++) {
    g.beginPath();
    g.moveTo(0, 4);
    g.lineTo(r * 3.6, -5);
    g.stroke();
  }
  g.restore();
}

export function spiralShell(g: Ctx, sx: number, sy: number, k: number) {
  g.save();
  g.translate(sx, sy);
  g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.12)';
  g.beginPath();
  g.ellipse(2, 2, 8, 3.5, 0, 0, 7);
  g.fill();
  g.fillStyle = '#f4e6d4';
  g.beginPath();
  g.ellipse(0, -3, 8, 5, -0.4, 0, 7);
  g.fill();
  g.strokeStyle = '#c49a7a';
  g.lineWidth = 1.3;
  g.beginPath();
  for (let t = 0; t < 12; t += 0.3) {
    const r = 6 - t * 0.45;
    g.lineTo(-1 + Math.cos(t) * r, -3 + Math.sin(t) * r * 0.6);
  }
  g.stroke();
  g.restore();
}

/** foam < 0 means the rock is on dry sand (no foam ring). */
export function rock(g: Ctx, sx: number, sy: number, k: number, v: number, foam: number) {
  k *= 0.6 + v * 0.7;
  const wide = 0.8 + ((v * 7.3) % 1) * 0.5, tall = 0.7 + ((v * 3.1) % 1) * 0.5;
  const dry = foam < 0;
  g.fillStyle = dry ? 'rgba(80,60,30,.22)' : 'rgba(20,60,80,.25)';
  g.beginPath();
  g.ellipse(sx + 4 * k, sy + 4 * k, 28 * k * wide, 9 * k, 0, 0, 7);
  g.fill();
  const body = dry ? '#9a9a96' : '#8c95a0', light = dry ? '#b8b6ae' : '#aab3bd';
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(sx - 26 * k * wide, sy + 2 * k);
  g.quadraticCurveTo(sx - 20 * k * wide, sy - 24 * k * tall, sx - 2 * k, sy - 26 * k * tall);
  g.quadraticCurveTo(sx + 24 * k * wide, sy - 20 * k * tall, sx + 26 * k * wide, sy + 2 * k);
  g.closePath();
  g.fill();
  g.fillStyle = light;
  g.beginPath();
  g.moveTo(sx - 18 * k * wide, sy - 8 * k * tall);
  g.quadraticCurveTo(sx - 12 * k * wide, sy - 22 * k * tall, sx, sy - 23 * k * tall);
  g.quadraticCurveTo(sx - 4 * k * wide, sy - 12 * k * tall, sx - 18 * k * wide, sy - 8 * k * tall);
  g.fill();
  if (dry) return;
  g.strokeStyle = `rgba(255,255,255,${0.5 + foam * 0.4})`;
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(sx, sy + 2 * k, (28 * wide + foam * 5) * k, (8 + foam * 2) * k, 0, 0.1, Math.PI - 0.1);
  g.stroke();
}

export function driftwood(g: Ctx, sx: number, sy: number, k: number) {
  g.save();
  g.translate(sx, sy);
  g.scale(k, k);
  g.rotate(-0.46);
  g.fillStyle = 'rgba(60,40,20,.2)';
  g.beginPath();
  g.ellipse(4, 6, 48, 7, 0, 0, 7);
  g.fill();
  g.fillStyle = '#b9a184';
  g.beginPath();
  g.roundRect(-46, -8, 92, 13, 6);
  g.fill();
  g.fillStyle = '#cbb698';
  g.fillRect(-40, -6, 80, 3);
  g.strokeStyle = '#9c8466';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(20, -6);
  g.lineTo(32, -20);
  g.stroke();
  g.restore();
}

export function sandcastle(g: Ctx, sx: number, sy: number, k: number, time: number) {
  groundShadow(g, sx + 8 * k, sy, 30 * k, 9 * k, 0.2);
  g.fillStyle = '#dcb987';
  g.beginPath();
  g.ellipse(sx, sy - 4 * k, 26 * k, 9 * k, 0, 0, 7);
  g.fill();
  g.fillStyle = '#e6c592';
  g.fillRect(sx - 14 * k, sy - 24 * k, 28 * k, 20 * k);
  g.fillStyle = '#d2ad78';
  g.fillRect(sx + 4 * k, sy - 24 * k, 10 * k, 20 * k);
  g.fillStyle = '#e6c592';
  g.fillRect(sx - 6 * k, sy - 36 * k, 12 * k, 14 * k);
  g.fillStyle = '#d2ad78';
  g.fillRect(sx, sy - 36 * k, 6 * k, 14 * k);
  g.strokeStyle = '#8a6a44';
  g.lineWidth = 1.5 * k;
  g.beginPath();
  g.moveTo(sx, sy - 36 * k);
  g.lineTo(sx, sy - 48 * k);
  g.stroke();
  const flap = Math.sin(time * 4) * 1.5 * k;
  g.fillStyle = '#f07a5f';
  g.beginPath();
  g.moveTo(sx, sy - 48 * k);
  g.lineTo(sx + 9 * k, sy - 45 * k + flap);
  g.lineTo(sx, sy - 42 * k);
  g.fill();
}

/** The walker. phase drives the legs; facing is 1 (screen right) or -1. */
export interface Look { skin: string; legs: string; shirt: string; stripe: string; shorts: string; hair: string; hat: string | null }
export const PLAYER_LOOK: Look = { skin: '#d99a6c', legs: '#c98b5f', shirt: '#f07a5f', stripe: '#ff9a80', shorts: '#3f6f8f', hair: '#4a3020', hat: '#f2d58c' };

export function human(g: Ctx, sx: number, sy: number, k: number, phase: number, moving: number, facing: number, wet: boolean, sit = 0, look: Look = PLAYER_LOOK) {
  k *= 1.45;
  if (sit > 0.5) { humanSitting(g, sx, sy, k, facing, phase, look); return; }
  groundShadow(g, sx + 4 * k, sy, 20 * k, 6.5 * k, 0.28);
  g.save();
  g.translate(sx, sy);
  g.scale(facing * k, k);
  const swing = Math.sin(phase * Math.PI * 2) * 7 * moving;
  const bob = Math.abs(Math.cos(phase * Math.PI * 2)) * 1.5 * moving;
  g.lineCap = 'round';
  // legs
  g.strokeStyle = look.legs;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-3, -22 - bob);
  g.lineTo(-3 - swing, -2);
  g.stroke();
  g.beginPath();
  g.moveTo(3, -22 - bob);
  g.lineTo(3 + swing, -2);
  g.stroke();
  if (wet) {
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(0, -1, 13, 4, 0, 0, 7);
    g.stroke();
  }
  // shorts, shirt
  g.fillStyle = look.shorts;
  g.beginPath();
  g.roundRect(-7, -30 - bob, 14, 11, 3);
  g.fill();
  g.fillStyle = look.shirt;
  g.beginPath();
  g.roundRect(-8, -50 - bob, 16, 22, 6);
  g.fill();
  g.fillStyle = look.stripe;
  g.fillRect(-8, -44 - bob, 16, 3);
  // arms
  g.strokeStyle = look.skin;
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(-8, -46 - bob);
  g.lineTo(-11 + swing * 0.6, -30 - bob);
  g.stroke();
  g.beginPath();
  g.moveTo(8, -46 - bob);
  g.lineTo(11 - swing * 0.6, -31 - bob);
  g.stroke();
  // head, hair, hat
  g.fillStyle = look.skin;
  g.beginPath();
  g.arc(0, -58 - bob, 8, 0, 7);
  g.fill();
  g.fillStyle = look.hair;
  g.beginPath();
  g.arc(-1, -60 - bob, 8, Math.PI * 0.95, Math.PI * 2.05);
  g.fill();
  if (look.hat) {
    g.fillStyle = look.hat;
    g.beginPath();
    g.ellipse(0, -63 - bob, 15, 4.5, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(0, -67 - bob, 8, 6, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#e07a5f';
    g.fillRect(-8, -65 - bob, 16, 2.2);
  }
  g.restore();
}

export function gull(g: Ctx, x: number, y: number, s: number, flap: number, color = 'rgba(255,255,255,.95)') {
  const w = Math.sin(flap) * 4 * s;
  g.strokeStyle = color;
  g.lineWidth = 2.4 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 12 * s, y - 4 * s + w);
  g.quadraticCurveTo(x - 6 * s, y - 9 * s - w * 0.5, x, y);
  g.quadraticCurveTo(x + 6 * s, y - 9 * s - w * 0.5, x + 12 * s, y - 4 * s + w);
  g.stroke();
}

export function sailboat(g: Ctx, sx: number, sy: number, s: number) {
  g.save();
  g.translate(sx, sy);
  g.scale(s, s);
  g.fillStyle = 'rgba(20,60,90,.25)';
  g.beginPath();
  g.ellipse(0, 2, 26, 6, 0, 0, 7);
  g.fill();
  g.fillStyle = '#f6f1e8';
  g.beginPath();
  g.moveTo(-24, -4);
  g.lineTo(24, -4);
  g.lineTo(16, 4);
  g.lineTo(-16, 4);
  g.fill();
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.moveTo(-2, -6);
  g.lineTo(-2, -48);
  g.lineTo(20, -8);
  g.fill();
  g.fillStyle = '#f6c7a0';
  g.beginPath();
  g.moveTo(-5, -8);
  g.lineTo(-5, -38);
  g.lineTo(-20, -8);
  g.fill();
  g.restore();
}

function humanSitting(g: Ctx, sx: number, sy: number, k: number, facing: number, breathe: number, look: Look) {
  groundShadow(g, sx + 6 * k, sy, 20 * k, 6 * k, 0.28);
  const b = Math.sin(breathe) * 0.6;
  g.save();
  g.translate(sx, sy);
  g.scale(facing * k, k);
  g.lineCap = 'round';
  // legs stretched toward the sea, knees up a little
  g.strokeStyle = look.legs;
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(-1, -6); g.lineTo(8, -12); g.lineTo(16, -3); g.stroke();
  g.beginPath(); g.moveTo(2, -5); g.lineTo(11, -9); g.lineTo(18, -1); g.stroke();
  g.fillStyle = look.shorts;
  g.beginPath(); g.roundRect(-8, -12, 13, 10, 3); g.fill();
  // leaning back on the arms
  g.strokeStyle = look.skin;
  g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(-6, -28 + b); g.lineTo(-13, -4); g.stroke();
  g.fillStyle = look.shirt;
  g.save();
  g.translate(-3, -10);
  g.rotate(-0.18);
  g.beginPath(); g.roundRect(-8, -22 + b, 16, 22, 6); g.fill();
  g.fillStyle = look.stripe;
  g.fillRect(-8, -16 + b, 16, 3);
  g.restore();
  g.strokeStyle = look.skin;
  g.beginPath(); g.moveTo(2, -28 + b); g.lineTo(-8, -4); g.stroke();
  g.fillStyle = look.skin;
  g.beginPath(); g.arc(-2, -38 + b, 8, 0, 7); g.fill();
  g.fillStyle = look.hair;
  g.beginPath(); g.arc(-3, -40 + b, 8, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  if (look.hat) {
    g.fillStyle = look.hat;
    g.beginPath(); g.ellipse(-2, -43 + b, 15, 4.5, -0.1, 0, 7); g.fill();
    g.beginPath(); g.ellipse(-2, -47 + b, 8, 6, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#e07a5f';
    g.fillRect(-10, -45 + b, 16, 2.2);
  }
  g.restore();
}

export type Character = 'human' | 'dog' | 'crab';

export function dog(g: Ctx, sx: number, sy: number, k: number, phase: number, moving: number, facing: number, sit: number, time: number) {
  k *= 1.4;
  groundShadow(g, sx + 4 * k, sy, 20 * k, 6 * k, 0.25);
  g.save();
  g.translate(sx, sy);
  g.scale(facing * k, k);
  const fur = '#d9a45a', dark = '#b8843f';
  const wag = Math.sin(time * (sit > 0.5 ? 3 : 10)) * 0.35;
  g.lineCap = 'round';
  if (sit > 0.5) {
    // lying down, head up, watching the sea
    const br = Math.sin(phase) * 0.6;
    g.strokeStyle = dark; g.lineWidth = 4;
    g.beginPath(); g.moveTo(8, -4); g.lineTo(18, -2); g.moveTo(10, -3); g.lineTo(19, 0); g.stroke();
    g.fillStyle = fur;
    g.beginPath(); g.ellipse(-2, -8 + br * 0.3, 15, 7 + br * 0.4, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(13, -18, 7.5, 7, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(19, -16, 5, 3.5, 0.2, 0, 7); g.fill();
    g.fillStyle = '#8a5a2a'; g.beginPath(); g.ellipse(9, -20, 3.5, 6, 0.5, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(23, -17, 1.6, 0, 7); g.fill(); g.beginPath(); g.arc(15, -20, 1.3, 0, 7); g.fill();
    g.strokeStyle = fur; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(-16, -8); g.quadraticCurveTo(-24, -6 + wag * 6, -26, -2 + wag * 8); g.stroke();
    g.restore();
    return;
  }
  const sw = Math.sin(phase * Math.PI * 2) * 4 * moving;
  const bob = Math.abs(Math.cos(phase * Math.PI * 2)) * 1.2 * moving;
  g.strokeStyle = dark; g.lineWidth = 4;
  for (const [dx, s] of [[-10, 1], [-5, -1], [6, -1], [11, 1]]) {
    g.beginPath(); g.moveTo(dx, -12 - bob); g.lineTo(dx + sw * s, -1); g.stroke();
  }
  g.fillStyle = fur;
  g.beginPath(); g.ellipse(0, -16 - bob, 15, 8, 0.1, 0, 7); g.fill();
  g.beginPath(); g.ellipse(15, -25 - bob, 7.5, 7, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(21, -23 - bob, 5, 3.5, 0.2, 0, 7); g.fill();
  g.fillStyle = '#8a5a2a'; g.beginPath(); g.ellipse(11, -27 - bob, 3.5, 6, 0.5 + sw * 0.03, 0, 7); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(25, -24 - bob, 1.6, 0, 7); g.fill(); g.beginPath(); g.arc(17, -27 - bob, 1.3, 0, 7); g.fill();
  g.fillStyle = '#e07a5f'; g.fillRect(9, -22 - bob, 3, 6);
  g.strokeStyle = fur; g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(-14, -18 - bob); g.quadraticCurveTo(-22, -28 + wag * 4, -18 + wag * 6, -34); g.stroke();
  g.restore();
}

export function crabWalker(g: Ctx, sx: number, sy: number, k: number, phase: number, moving: number, sit: number, time: number) {
  k *= 1.9;
  const sink = sit > 0.5 ? 0.45 : 0;
  g.fillStyle = 'rgba(60,40,20,.25)';
  g.beginPath(); g.ellipse(sx + 3, sy + 3, 15 * k, 5 * k, 0, 0, 7); g.fill();
  g.save();
  g.beginPath(); g.rect(sx - 30 * k, sy - 40 * k, 60 * k, 40 * k + 1); g.clip();
  const y = sy + sink * 10 * k;
  const leg = Math.sin(phase * Math.PI * 4) * 2 * k * moving;
  g.strokeStyle = '#d0502f'; g.lineWidth = 2.2 * k; g.lineCap = 'round';
  for (const s of [-1, 1]) for (let l = 0; l < 3; l++) {
    const lw = l % 2 ? leg : -leg;
    g.beginPath();
    g.moveTo(sx + s * 6 * k, y - 5 * k + l * 2.5 * k);
    g.lineTo(sx + s * 15 * k, y - 3 * k + l * 3 * k + lw);
    g.lineTo(sx + s * 17 * k, y + 2 * k + l * 2 * k + lw);
    g.stroke();
  }
  g.fillStyle = '#e8603a'; g.beginPath(); g.ellipse(sx, y - 7 * k, 11 * k, 7 * k, 0, 0, 7); g.fill();
  g.fillStyle = '#f2805a'; g.beginPath(); g.ellipse(sx - 2 * k, y - 9 * k, 6 * k, 3 * k, 0, 0, 7); g.fill();
  const claw = Math.sin(time * 1.3) * 1.5 * k;
  for (const s of [-1, 1]) {
    g.fillStyle = '#e8603a'; g.beginPath(); g.ellipse(sx + s * 14 * k, y - 14 * k - claw * s, 5 * k, 4 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(sx + s * 3.5 * k, y - 15 * k, 1.8 * k, 0, 7); g.fill();
    g.strokeStyle = '#d0502f'; g.lineWidth = 1.5 * k;
    g.beginPath(); g.moveTo(sx + s * 3.5 * k, y - 13 * k); g.lineTo(sx + s * 3 * k, y - 10 * k); g.stroke();
  }
  g.restore();
}

/** A beach towel with an umbrella, for the rare sunbather. */
export function towel(g: Ctx, sx: number, sy: number, k: number, col: string) {
  g.save();
  g.translate(sx, sy);
  g.scale(k, k);
  g.fillStyle = col;
  g.beginPath(); g.moveTo(-34, 0); g.lineTo(0, -17); g.lineTo(34, 0); g.lineTo(0, 17); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-20, -7); g.lineTo(14, 10); g.moveTo(-14, -10); g.lineTo(20, 7); g.stroke();
  g.restore();
}
export function umbrella(g: Ctx, sx: number, sy: number, k: number, a: string, b: string) {
  g.save();
  g.translate(sx, sy);
  g.scale(k, k);
  g.fillStyle = 'rgba(60,40,20,.16)';
  g.beginPath(); g.ellipse(-4, 10, 52, 18, 0, 0, 7); g.fill();
  g.strokeStyle = '#7a6a5a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -86); g.stroke();
  for (let i = 0; i < 6; i++) {
    const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
    g.fillStyle = i % 2 ? a : b;
    g.beginPath(); g.moveTo(-4, -92);
    g.lineTo(-4 + Math.cos(a0) * 46, -80 + Math.sin(a0) * -8 + 6);
    g.lineTo(-4 + Math.cos(a1) * 46, -80 + Math.sin(a1) * -8 + 6);
    g.closePath(); g.fill();
  }
  g.restore();
}
