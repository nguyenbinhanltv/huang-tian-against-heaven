import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How long (x, z) is. Math.hypot would say the same, but every number handed to it is wrapped in an object first and thrown away after, hundreds of times in a frame. */
export const hyp = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const wrapAngle = (a: number) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const dampAngle = (a: number, b: number, rate: number, dt: number) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

/** Seedable RNG so scripted scenes and test captures replay identically. */
export class Rng {
  private s: number;
  constructor(seed = 1) { this.s = seed >>> 0; }
  seed(n: number) { this.s = n >>> 0; }
  next() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]!; }
}
export const rng = new Rng(20261223);

export const col = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);

/** Every GPU resource the game creates is registered here and released on teardown. */
export class Disposer {
  private items = new Set<{ dispose(): void }>();
  add<T extends { dispose(): void }>(x: T): T { this.items.add(x); return x; }
  addTree(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) this.items.add(m.geometry);
      if (m.material) for (const k of Array.isArray(m.material) ? m.material : [m.material]) {
        this.items.add(k);
        for (const v of Object.values(k)) if (v instanceof THREE.Texture) this.items.add(v);
      }
      const s = (o as THREE.SkinnedMesh).skeleton;
      if (s) this.items.add(s);
    });
    return root;
  }
  /** Done with this one before the rest. */
  drop(x: { dispose(): void }) { if (this.items.delete(x)) x.dispose(); }
  get size() { return this.items.size; }
  dispose() { for (const x of this.items) x.dispose(); this.items.clear(); }
}
