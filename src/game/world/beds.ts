import type * as THREE from 'three';
import { Sown } from './sown';

/** Grass and small plants are sown at random, so any first part of a bed is an even sample of it. While the camera stands far back, where a blade covers next to nothing, only that part is drawn. */
export class Beds {
  private all: Sown[] = []; private k = 1;
  add(root: THREE.Object3D) { root.traverse((o) => { if (o instanceof Sown) { this.all.push(o); o.share = this.k; } }); }
  /** Every list anew: showing a bed to the graphics card before its first picture leaves it out of order. */
  again() { for (const b of this.all) b.again(); }
  /** Draws the share `k` of every bed. */
  thin(k: number) { if (k > 0.99) k = 1; if (k === this.k || (k < 1 && Math.abs(k - this.k) < 0.02)) return; this.k = k; for (const b of this.all) b.share = k; }
}
