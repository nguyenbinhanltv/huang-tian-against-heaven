import * as THREE from 'three';

/** Lighting and grading presets, picked against the reference palettes and blended at runtime. */
export interface Mood {
  sun: THREE.Color; sunI: number; sunDir: THREE.Vector3; sky: THREE.Color; gnd: THREE.Color; hemiI: number; fog: THREE.Color; fogD: number; mist: THREE.Color; low: number;
  top: THREE.Color; hor: THREE.Color; ember: THREE.Color; storm: number; cloudA: THREE.Color; cloudB: THREE.Color; gobo: number; rain: number; motes: number; mote: THREE.Color; wind: number;
  exposure: number; tint: THREE.Color; sat: number; contrast: number; vignette: number; bloom: number;
}
const C = (h: string) => new THREE.Color(h);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
export const MOODS = {
  field: { sun: C('#ffe2bd'), sunI: 3.4, sunDir: V(-0.55, 1, -0.45), sky: C('#b0b2dc'), gnd: C('#4a4250'), hemiI: 1.55, fog: C('#6d6b7c'), fogD: 0.0135, mist: C('#6f7284'), low: 0.85, top: C('#4d5266'), hor: C('#8b8b99'), ember: C('#c9a68c'), storm: 0.3, cloudA: C('#5c6074'), cloudB: C('#b3b5c4'), gobo: 1, rain: 0, motes: 1, mote: C('#cdc6ff'), wind: 1, exposure: 1.14, tint: C('#f4f4fb'), sat: 0.66, contrast: 1.08, vignette: 0.55, bloom: 0.55 },
  tribulation: { sun: C('#e6e8ee'), sunI: 2.9, sunDir: V(0.75, 1, 0.12), sky: C('#a9afbf'), gnd: C('#45424a'), hemiI: 1.35, fog: C('#4d546a'), fogD: 0.0135, mist: C('#626a82'), low: 0.9, top: C('#2b3042'), hor: C('#7c859c'), ember: C('#7f7fb4'), storm: 1, cloudA: C('#474d62'), cloudB: C('#a9b0c4'), gobo: 0.5, rain: 0.45, motes: 0.5, mote: C('#8f86ff'), wind: 2.3, exposure: 1.17, tint: C('#f0f1f8'), sat: 0.42, contrast: 1.13, vignette: 0.7, bloom: 0.7 },
  // [ours] the meadow by moonlight, for the practice ground: silver from the side, blue in the shade, fireflies
  moon: { sun: C('#d2dcfa'), sunI: 4.6, sunDir: V(0.72, 1, -0.2), sky: C('#7f8cb8'), gnd: C('#2b2d3e'), hemiI: 1.35, fog: C('#232c4a'), fogD: 0.0175, mist: C('#2a3558'), low: 0.85, top: C('#131a33'), hor: C('#37456f'), ember: C('#7f97d8'), storm: 0.15, cloudA: C('#1e2743'), cloudB: C('#566696'), gobo: 0.9, rain: 0, motes: 1.5, mote: C('#ffcf82'), wind: 0.7, exposure: 1.14, tint: C('#eef1fb'), sat: 0.66, contrast: 1.1, vignette: 0.68, bloom: 0.7 },
  // [ref 179 to 184 s] the sealed valley: hard sun through leaves, everything else sunk in brown-gold gloom
  dell: { sun: C('#fffaf0'), sunI: 5.0, sunDir: V(-0.5, 1, -0.42), sky: C('#8f7d5c'), gnd: C('#3c2a16'), hemiI: 0.95, fog: C('#5a4322'), fogD: 0.037, mist: C('#5a4322'), low: 0.6, top: C('#4a3a18'), hor: C('#5a4720'), ember: C('#a98a4a'), storm: 0.2, cloudA: C('#4a3c1e'), cloudB: C('#8c7a4e'), gobo: 1.2, rain: 0.6, motes: 0.7, mote: C('#e8dba4'), wind: 0.8, exposure: 1.06, tint: C('#fdfaf3'), sat: 0.84, contrast: 1.12, vignette: 0.75, bloom: 0.6 },
  // [ref 130.5 to 136.5 s] the broken ledge at dusk: everything within a few steps of the same dark grey, sand warm, scrub cold
  ledge: { sun: C('#ffe9d8'), sunI: 1.5, sunDir: V(-0.62, 1, -0.30), sky: C('#a3a9b4'), gnd: C('#3a3330'), hemiI: 1.45, fog: C('#45474c'), fogD: 0.036, mist: C('#45474c'), low: 0.7, top: C('#45474c'), hor: C('#45474c'), ember: C('#6a6460'), storm: 0.1, cloudA: C('#45474c'), cloudB: C('#5c5e64'), gobo: 0.9, rain: 0.35, motes: 0.8, mote: C('#e0913f'), wind: 1.3, exposure: 1.06, tint: C('#fbf7f6'), sat: 0.86, contrast: 1.0, vignette: 0.5, bloom: 0.6 },
  // [ref 205 to 208.6 s] the cloud court: lilac-grey haze, a white bank burning behind it, the near stone sunk in blue-black
  court: { sun: C('#f1efff'), sunI: 2.7, sunDir: V(-0.42, 1, -0.62), sky: C('#b2b2c2'), gnd: C('#3c3b48'), hemiI: 1.4, fog: C('#7a7a8b'), fogD: 0.018, mist: C('#767688'), low: 0, top: C('#7a7a8b'), hor: C('#7a7a8b'), ember: C('#9c9cb4'), storm: 0.1, cloudA: C('#7c7d92'), cloudB: C('#9a9bb0'), gobo: 0.35, rain: 0.25, motes: 0.9, mote: C('#f2f3ff'), wind: 0.8, exposure: 1.17, tint: C('#fafbf8'), sat: 0.86, contrast: 1.06, vignette: 0.55, bloom: 0.5 },
  // [ref] meditation: violet storm light, warm rock
  rite: { sun: C('#d9d2f2'), sunI: 2.0, sunDir: V(0.28, 1, -0.34), sky: C('#ac9c98'), gnd: C('#8a5e48'), hemiI: 1.2, fog: C('#767cbc'), fogD: 0.0128, mist: C('#7177b6'), low: 0.85, top: C('#666dba'), hor: C('#8087cf'), ember: C('#9c90e6'), storm: 0.3, cloudA: C('#47436a'), cloudB: C('#9a94c2'), gobo: 0.25, rain: 0, motes: 1.4, mote: C('#a99cff'), wind: 1.2, exposure: 1.0, tint: C('#faf3f3'), sat: 0.76, contrast: 1.1, vignette: 0.5, bloom: 0.8 },
  boss: { sun: C('#fff6ea'), sunI: 5.0, sunDir: V(-0.16, 0.46, -1), sky: C('#b9b6b2'), gnd: C('#3a3836'), hemiI: 0.95, fog: C('#8f8c88'), fogD: 0.021, mist: C('#a09d98'), low: 0.0, top: C('#63625f'), hor: C('#96938e'), ember: C('#ffb27a'), storm: 0.75, cloudA: C('#77746f'), cloudB: C('#aaa6a0'), gobo: 0, rain: 1, motes: 0, mote: C('#ffffff'), wind: 1.5, exposure: 1.62, tint: C('#f8f6f3'), sat: 0.40, contrast: 1.12, vignette: 0.6, bloom: 0.55 },
  // [ours] the hour between day and night, when Liezi says the shadow of Chengying can be seen
  bossStill: { sun: C('#ffe6cc'), sunI: 4.2, sunDir: V(-0.12, 0.34, -1), sky: C('#c4bfcf'), gnd: C('#4a4652'), hemiI: 1.1, fog: C('#a08f86'), fogD: 0.0105, mist: C('#a89a94'), low: 0.0, top: C('#6d6a7c'), hor: C('#c9b09c'), ember: C('#ffc79a'), storm: 0.2, cloudA: C('#8d899a'), cloudB: C('#d5cccb'), gobo: 0, rain: 0, motes: 0, mote: C('#ffffff'), wind: 0.35, exposure: 1.2, tint: C('#fbf5f0'), sat: 0.85, contrast: 1.16, vignette: 0.6, bloom: 0.55 },
  bossEmber: { sun: C('#ffbd78'), sunI: 6.6, sunDir: V(-0.10, 0.30, -1), sky: C('#b59e8b'), gnd: C('#3e2c22'), hemiI: 0.8, fog: C('#676c71'), fogD: 0.0165, mist: C('#676c71'), low: 0.0, top: C('#6a6662'), hor: C('#676c71'), ember: C('#ff9a55'), storm: 0.85, cloudA: C('#77746f'), cloudB: C('#aaa6a0'), gobo: 0, rain: 0.42, motes: 0, mote: C('#ffffff'), wind: 1.8, exposure: 1.2, tint: C('#f8f4f1'), sat: 0.86, contrast: 1.16, vignette: 0.55, bloom: 0.65 },
  // [ref 209 to 218 s] the meridian well carries its light in its picture; only the grade is used
  well: { sun: C('#d9d2f2'), sunI: 2.0, sunDir: V(0.28, 1, -0.34), sky: C('#ac9c98'), gnd: C('#8a5e48'), hemiI: 1.2, fog: C('#767cbc'), fogD: 0.0128, mist: C('#7177b6'), low: 0.85, top: C('#666dba'), hor: C('#8087cf'), ember: C('#9c90e6'), storm: 0.3, cloudA: C('#47436a'), cloudB: C('#9a94c2'), gobo: 0.25, rain: 0, motes: 1.4, mote: C('#a99cff'), wind: 1.2, exposure: 3, tint: C('#ffffff'), sat: 1, contrast: 1, vignette: 0.42, bloom: 0.12 },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;
export function cloneMood(m: Mood): Mood { const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(m)) o[k] = typeof v === 'number' ? v : (v as THREE.Color).clone(); return o as unknown as Mood; }
export function blendMood(a: Mood, b: Mood, t: number) {
  const x = a as unknown as Record<string, number | THREE.Color | THREE.Vector3>, y = b as unknown as typeof x;
  for (const k in x) { const v = x[k]!, w = y[k]!; if (typeof v === 'number') x[k] = v + ((w as number) - v) * t; else if (v instanceof THREE.Color) v.lerp(w as THREE.Color, t); else v.lerp(w as THREE.Vector3, t).normalize(); }
}
