import * as THREE from 'three';
import type { Disposer } from './util';

/** As it is in the file: nothing corrected, nothing multiplied in. */
export const RAW: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };

/** Pictures on their way to the graphics card. Unpacked, one takes up to sixty times the room of its file, and the card keeps a copy of its own. So the unpacked one is let go as soon as the card has it, and made again from the file if the card is ever taken away. */
export class Prints {
  private plates = new Map<THREE.Texture, { file: Blob; how: ImageBitmapOptions }>(); /** Those of which only the card has a copy. */ private bare = new Set<THREE.Texture>(); private over = false;
  constructor(private res: Disposer) { res.add(this); }

  async make(file: Blob, how: ImageBitmapOptions = {}) {
    const plate = { file, how: { ...RAW, ...how } }, b = await createImageBitmap(file, plate.how); if (this.over) b.close(); const t = this.res.add(new THREE.Texture(b)); t.flipY = false; this.plates.set(t, plate);
    t.onUpdate = () => { if (t.source.dataReady) this.shed(t); }; return t; // handed over in one piece; whoever does it in strips says so himself
  }
  /** The card has all of it. */
  shed(t: THREE.Texture) { if (!this.plates.has(t) || this.bare.has(t)) return; (t.image as ImageBitmap).close(); this.bare.add(t); }
  /** Nobody looks at this one for now. */
  drop(t: THREE.Texture) { if (!this.plates.has(t)) return; this.shed(t); this.plates.delete(t); this.bare.delete(t); this.res.drop(t); }
  /** The card has come back with nothing on it. They are handed over at once: whatever waits for its first use would lie about unpacked. */
  async again(r: THREE.WebGLRenderer) { await Promise.all([...this.bare].map(async (t) => { const { file, how } = this.plates.get(t)!, b = await createImageBitmap(file, how); if (this.over || !this.bare.delete(t)) { b.close(); return; } t.image = b; t.needsUpdate = true; r.initTexture(t); })); }
  dispose() { this.over = true; for (const t of this.plates.keys()) this.shed(t); this.plates.clear(); this.bare.clear(); }
}
