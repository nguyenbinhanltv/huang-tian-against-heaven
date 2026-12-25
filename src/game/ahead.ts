import type * as THREE from 'three';
import { breath } from './unpack';
import type { Disposer } from './util';
import { meadow } from './world/field';
import { plantTrees, type Spot } from './world/flora';
import { makeMaskTexture, makeNoiseTexture } from './world/noise';
import { makeSigilTexture } from './world/sigil';

/** Milliseconds at a stretch. Models that arrive meanwhile are unpacked in between. */
const SPELL = 8;
async function easily<T>(job: Generator<void, T>): Promise<T> { for (let from = performance.now(); ; ) { const step = job.next(); if (step.done) return step.value; if (performance.now() - from > SPELL) { await breath(); from = performance.now(); } } }

/** What the meadow is made of that needs no model. */
export interface Ahead { noise: THREE.Texture; lean: THREE.Texture; sigil: THREE.Texture; trees: Spot[]; mask: THREE.Texture; turf: readonly number[] }
/** Works all that out while the models are still on their way, when the processor has nothing else to do. Trees join the `stones`: nothing grows where they stand. `thick` is how much of the grass is sown. */
export async function ahead(stones: number[][], thick: number, res: Disposer): Promise<Ahead> {
  const { noise, lean } = await easily(makeNoiseTexture()); res.add(noise); res.add(lean); const trees = plantTrees(stones), mask = res.add(await easily(makeMaskTexture(stones))), turf = await easily(meadow(stones, thick)); return { noise, lean, sigil: res.add(makeSigilTexture()), trees, mask, turf };
}
