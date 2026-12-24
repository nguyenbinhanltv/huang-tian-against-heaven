import type * as THREE from 'three';

/** Grass and small plants are sown at random, so any first part of a bed is an even sample of it. While the camera stands far back, where a blade covers next to nothing, only that part is drawn. */
export class Beds {
  private all: { m: THREE.InstancedMesh; n: number }[] = []; private k = 1;
  add(root: THREE.Object3D) { root.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || m.castShadow) return; const b = { m, n: m.count }; this.all.push(b); m.count = Math.ceil(b.n * this.k); }); }
  /** Draws the share `k` of every bed. */
  thin(k: number) { if (k > 0.99) k = 1; if (k === this.k || (k < 1 && Math.abs(k - this.k) < 0.02)) return; this.k = k; for (const b of this.all) b.m.count = Math.ceil(b.n * k); }
}
