import * as THREE from 'three';
import { COIL } from '../tuning';
import { Rng, TAU, clamp, lerp, smooth } from '../util';

const W = 2048, H = 128, M = H / 2;
/** Where the middle of its body runs, metres from the middle of the meadow, for each direction. */
export const coilMid = (a: number) => COIL.mid + COIL.sway.reduce((s, [n, p, k]) => s + Math.sin(a * n + p) * k, 0);
/** How far along the body a direction lies: 0 behind the tail, 1 before the head. */
export const coilAlong = (x: number, z: number) => Math.atan2(z, x) / TAU + 0.5;
/** 1 on the body, 0 a step beside it. */
export const coilBed = (x: number, z: number) => smooth(COIL.half + 0.35, COIL.half - 0.3, Math.abs(Math.hypot(x, z) - coilMid(Math.atan2(z, x))));

/** [ref X-ExsgwHKQ8 126 to 130 s] The dragon that lies in the ground, laid out straight, from the tail on the left to the head on the right: a band of pale plates between double lines, hooks and curls off its back, and one round eye. White is stone. */
export function makeDragonTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, r = new Rng(88), neck = W * 0.915; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
  const thick = (u: number) => 27 * Math.pow(clamp((u - 0.012) * 6), 0.7) * lerp(1, 0.74, smooth(0.80, 0.915, u)), sway = (u: number) => M + Math.sin(u * 95) * 7 * smooth(0, 0.1, u) * smooth(0.915, 0.86, u), grey = (v: number) => `rgb(${v} ${v} ${v})`;
  const line = (p: [number, number][], w: number, v = 235) => { x.strokeStyle = grey(v); x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  /** A hook off the back: out, over, and back into itself. */
  const curl = (px: number, py: number, side: number, s: number, lean: number, w: number) => { const p: [number, number][] = []; for (let i = 0; i <= 16; i++) { const k = i / 16, a = lean + k * 4.4, q = s * (1 - 0.72 * k); p.push([px + s * 0.6 + (Math.sin(a) - 0.6) * q, py + side * (s * 0.95 - Math.cos(a) * q * 0.95)]); } for (let i = 1; i < p.length; i++) line([p[i - 1]!, p[i]!], w * (1.2 - 0.8 * (i / p.length))); };
  for (let px = W * 0.02, i = 0; px < neck; i++) { // the plates, each a little bowed toward the head, and the ribs on either side of them
    const u = px / W, h = thick(u), y = sway(u), l = 7 + h * 0.52, q = h * 0.46, b = 2 + h * 0.16; x.beginPath(); x.moveTo(px, y - q); x.quadraticCurveTo(px + b, y, px, y + q); x.lineTo(px + l, y + q); x.quadraticCurveTo(px + l + b, y, px + l, y - q); x.closePath(); x.fillStyle = grey(r.range(165, 245)); x.fill();
    if (h > 14) { x.strokeStyle = '#000'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px + l * 0.32, y - q * 0.62); x.quadraticCurveTo(px + l * 0.32 + b, y, px + l * 0.32, y + q * 0.62); x.stroke(); for (const s of [-1, 1]) line([[px + l * 0.95, y + s * (q + 4)], [px + l * 0.55, y + s * h * 0.74], [px + l * 0.05, y + s * h * 0.9]], 3, r.range(170, 235)); }
    px += l + 3.4;
  }
  for (const s of [-1, 1]) for (const [k, w] of [[1, 2.6], [1.22, 1.7]] as const) { const p: [number, number][] = []; for (let u = 0.05; u < 0.915; u += 0.003) p.push([u * W, sway(u) + s * thick(u) * k]); line(p, w, k > 1 ? 180 : 235); }
  for (let u = 0.09, i = 0; u < 0.88; i++) { const s = i % 2 ? 1 : -1, z = r.range(9, 14); curl(u * W, sway(u) + s * thick(u) * 1.22, s, z, 0.5, 3.6); u += r.range(0.022, 0.044); }
  for (const u of [0.27, 0.40, 0.63, 0.76]) for (const s of [-1, 1]) { const px = u * W, py = sway(u) + s * 47; x.fillStyle = grey(235); x.beginPath(); x.arc(px, py, 5, 0, TAU); x.fill(); for (const d of [-0.9, 0, 0.9]) line([[px, py], [px + 13 + d * 3, py + s * 4 + d * 9], [px + 21, py - s * 1 + d * 13]], 2.8); } // four feet
  // the head: a brow, a jaw that opens, two horns laid back over the neck, whiskers in front, the eye
  x.fillStyle = grey(225); x.beginPath(); x.moveTo(neck, M - 19); x.bezierCurveTo(neck + 30, M - 36, neck + 62, M - 28, neck + 78, M - 15); x.quadraticCurveTo(neck + 100, M - 13, neck + 104, M - 2); x.quadraticCurveTo(neck + 74, M - 1, neck + 60, M + 6); x.quadraticCurveTo(neck + 82, M + 9, neck + 92, M + 18); x.quadraticCurveTo(neck + 56, M + 34, neck, M + 19); x.closePath(); x.fill();
  x.fillStyle = '#000'; x.beginPath(); x.arc(neck + 42, M - 11, 11.5, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(neck + 42, M - 11, 7.4, 0, TAU); x.fill(); line([[neck + 12, M - 12], [neck + 20, M + 4], [neck + 14, M + 15]], 2.4, 0); line([[neck + 24, M + 8], [neck + 46, M + 17], [neck + 74, M + 14]], 2.4, 0);
  for (const s of [-1, 1]) { line([[neck + 28, M + s * 28], [neck + 2, M + s * 44], [neck - 34, M + s * 50], [neck - 62, M + s * 46]], 4.2); line([[neck - 6, M + s * 46], [neck - 20, M + s * 58]], 3); const p: [number, number][] = []; for (let i = 0; i <= 20; i++) p.push([neck + 88 + i * 2.6, M + s * (12 + i * 1.5 + Math.sin(i * 0.5) * 5)]); line(p, 2.4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.name = 'dragon'; return t;
}
