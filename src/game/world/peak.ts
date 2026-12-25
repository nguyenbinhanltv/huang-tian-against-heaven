import * as THREE from 'three';
import type { Kit } from '../assets';
import { ARENA } from '../tuning';
import { Rng, smooth } from '../util';
import type { Grass } from './grass';
import { fbm } from './noise';
import { patchDiorama, type Shared } from './surface';

/** How thickly it is grown over at a place on the summit, 0 to 1. */
export const turf = (x: number, z: number) => smooth(0.55, 0.64, fbm(x * 0.24 + 31, z * 0.24 + 12, 4096, 61, 3) + 0.10 * smooth(5, ARENA.peakRadius, Math.hypot(x, z))) * smooth(1.5, 4, Math.hypot(x + 5.6, z + 1.2));
/** [ref] The tribulation summit: cobbled rock crown, leaning crags and torn roots with the cloud sea right below the lip. */
export class Peak {
  group = new THREE.Group();
  constructor(private kit: Kit, shared: Shared) {
    const root = kit.gltf.peak!.scene;
    for (const n of ['stack_1', 'stack_2', 'stack_3']) root.getObjectByName(n)!.visible = false; // the backdrop draws hazed copies
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial; patchDiorama(mt, shared, mt.name as 'summit' | 'crag' | 'rock' | 'wood' | 'leaf' | 'stone'); m.castShadow = mt.name !== 'summit'; m.receiveShadow = true; });
    this.group.add(root);
  }
  sow(grass: Grass, quality: number) {
    const rnd = new Rng(17);
    return grass.scattering(this.group, rnd, {
      count: Math.round(13000 * quality), radius: 14.6, colliders: this.kit.peakColliders, dusk: 1,
      density: turf,
      height: (_x, _z, d) => rnd.range(0.26, 0.56) * (0.45 + 0.55 * d), rust: () => 0.05,
    });
  }
}
