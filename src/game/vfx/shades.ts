import * as THREE from 'three';
import type { Disposer } from '../util';

/** Width and height, in metres, of the window each body is seen through. */
const WIDE = 5.2, HIGH = 3.6, C = new THREE.Vector3(), CLEAR = new THREE.Color();

/** Who stands on still water throws a shadow with a shape. Both fighters are drawn once more, flat and white, as the lens would see them from the water's edge; the sea lays that picture down at their feet, as often as it needs it. Costs nothing until the sea lies still. */
export class Shades {
  /** A stage of its own, with one body on it at a time and no lamps. On the great stage a picture without lamps would leave the next shadow pass believing they had all gone out, and it would build its programs again for that. */
  readonly rt: THREE.WebGLRenderTarget; private stage = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, HIGH, 0, 0.1, 16); private flat: THREE.MeshBasicMaterial;
  static readonly glsl = `const vec2 SHADE_WIN=vec2(${WIDE.toFixed(1)},${HIGH.toFixed(1)});`;
  constructor(res: Disposer) {
    this.rt = res.add(new THREE.WebGLRenderTarget(512, 256, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }));
    this.flat = res.add(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.stage.overrideMaterial = this.flat; this.stage.matrixWorldAutoUpdate = false;
  }
  /** `bodies` in the order of the tiles: the hero on the left, the boss on the right. */
  render(r: THREE.WebGLRenderer, lens: THREE.Vector3, bodies: { root: THREE.Object3D; pos: THREE.Vector3 }[]) {
    const clear = r.autoClear, alpha = r.getClearAlpha(), target = r.getRenderTarget(); r.getClearColor(CLEAR); r.autoClear = false; r.setClearColor(0x000000, 0);
    try {
      this.rt.viewport.set(0, 0, 512, 256); r.setRenderTarget(this.rt); r.clear();
      for (const [i, b] of bodies.entries()) {
        const seen = b.root.visible; b.root.visible = true; b.root.updateMatrixWorld(true); this.stage.children[0] = b.root; /* lent, not moved: his place is still the world */ C.copy(lens).sub(b.pos).setY(0).normalize(); this.cam.position.copy(b.pos).addScaledVector(C, 8).setY(0); this.cam.lookAt(b.pos.x, 0, b.pos.z); this.cam.updateMatrixWorld();
        this.rt.viewport.set(i * 256, 0, 256, 256); r.setRenderTarget(this.rt); r.render(this.stage, this.cam); b.root.visible = seen;
      }
    } finally { this.stage.children.length = 0; r.autoClear = clear; r.setClearColor(CLEAR, alpha); r.setRenderTarget(target); }
  }
}
