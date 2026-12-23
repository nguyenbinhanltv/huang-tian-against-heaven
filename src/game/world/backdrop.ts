import * as THREE from 'three';
import type { Kit } from '../assets';
import { rng, type Disposer } from '../util';
import type { Shared } from './surface';

/** Hazy silhouettes: karst towers and the heavenly host over the field; near sea stacks round the summit; pagoda, colossus and drowned trees on the flood. */
export class Backdrop {
  field = new THREE.Group(); peak = new THREE.Group(); flood = new THREE.Group(); private haze = { value: new THREE.Color() }; private lit = { value: new THREE.Color() }; private movers: { o: THREE.Object3D; x: number; y: number; k: number }[] = []; private mats = new Map<string, THREE.Material>();
  constructor(private kit: Kit, private shared: Shared, private res: Disposer) {
    rng.seed(99);
    for (let i = 0; i < 15; i++) { const a = -Math.PI * 0.98 + (i / 14) * Math.PI * 1.12, r = rng.range(52, 118), s = rng.range(0.6, 1.25); this.put(this.field, 'karst_' + (1 + (i % 3)), Math.cos(a) * r, -30 * s + rng.range(-8, 4), Math.sin(a) * r, s, rng.range(0, 6), 0.42 + (r - 52) / 150); }
    this.put(this.field, 'colossus', 6, -6, -128, 2.1, 0, 0.66); for (const [x, y, z, ry, s] of [[-46, 24, -96, 0.9, 1.25], [52, 33, -110, -0.7, 1.4], [-86, 40, -122, 1.2, 1.3], [96, 22, -92, -1.1, 1.1], [22, 46, -140, 0.4, 1.1]] as const) this.put(this.field, 'army_ship', x, y, z, s, ry, 0.6 + (z + 92) / -220, true);
    for (let i = 0; i < 7; i++) this.put(this.field, 'army_rank', (i - 3) * 23 + rng.range(-3, 3), 7 + Math.abs(i - 3) * 2.2, -74 - (i % 2) * 14, 1.35, (3 - i) * 0.13, 0.6, true);
    // [ref] Dark stacks close behind the summit, paler ones further out, open cloud to the right.
    for (const [n, x, y, z, s, ry, k] of [[2, -8, -17, -38, 0.95, 0.4, 0.22], [1, 5, -21, -44, 0.9, 2.1, 0.30], [3, -21, -22, -48, 1.0, 1.2, 0.34], [1, -42, -20, -60, 1.3, 3.3, 0.46], [3, 17, -27, -78, 1.0, 0.9, 0.56], [2, 40, -26, -92, 1.3, 2.7, 0.68], [2, -70, -22, -104, 1.7, 4.0, 0.68], [3, 25, -19, -16, 0.42, 1.0, 0.10], [1, 32, -20, -29, 0.5, 3.0, 0.20], [2, -31, -19, -6, 0.75, 2.0, 0.10]] as const) this.put(this.peak, 'stack_' + n, x, y, z, s, ry, k, false, 'peak');
    for (const [x, y, z, ry, s] of [[-52, 30, -128, 0.9, 1.3], [60, 38, -140, -0.7, 1.5]] as const) this.put(this.peak, 'army_ship', x, y, z, s, ry, 0.8, true);
    this.put(this.flood, 'pagoda', -1, -2.2, -74, 1.5, 0.35, 0.70); this.put(this.flood, 'colossus', -78, -16, -170, 2.4, 0.18, 0.88); this.put(this.flood, 'drowned_tree', -27, -1, -42, 1.7, 0.6, 0.66); this.put(this.flood, 'drowned_tree', 38, -1, -36, 1.2, 2.4, 0.62); this.put(this.flood, 'drowned_tree', -44, -1, -70, 2.2, 4.1, 0.78); this.put(this.flood, 'pagoda', -70, -9, -110, 1.3, 1.1, 0.86);
    for (const [x, y, z, ry] of [[-58, 38, -130, 0.9], [84, 46, -140, -0.8], [-104, 62, -165, 0.2]] as const) this.put(this.flood, 'army_ship', x, y, z, 1.4, ry, 0.86, true);
  }
  private mat(k: number, glow: boolean) {
    const key = `${k.toFixed(1)}${glow}`; let m = this.mats.get(key); if (m) return m;
    m = this.res.add(glow ? new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(2.6,1.5,.6,1.); }' }) : new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uHaze: this.haze, uLit: this.lit, uK: { value: k }, tNoise: this.shared.tNoise, uTime: this.shared.uTime },
      vertexShader: 'attribute vec3 color; varying vec3 vC,vN,vW; void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform vec3 uHaze,uLit; uniform float uK,uTime; uniform sampler2D tNoise; varying vec3 vC,vN,vW; void main(){ float l=.42+.58*max(dot(normalize(vN),normalize(vec3(-.3,.8,.35))),0.); float n=texture2D(tNoise,vec2(vW.x+vW.z,vW.y)*.03).g; vec3 c=vC*(.5+n)*l*uLit*3.2; float m=texture2D(tNoise,vW.xz*.004+vec2(uTime*.004,vW.y*.006)).r; float k=clamp(uK+(m-.5)*.35+smoothstep(4.,-16.,vW.y)*.5,0.,.985); gl_FragColor=vec4(mix(c,uHaze,k),1.); }',
    })); this.mats.set(key, m); return m;
  }
  private put(g: THREE.Group, name: string, x: number, y: number, z: number, s: number, ry: number, k: number, drift = false, kit = 'backdrop') {
    const src = this.kit.gltf[kit]!.scene.getObjectByName(name); if (!src) throw new Error('backdrop node missing: ' + name); const holder = new THREE.Group(), o = src.clone(true); o.visible = true; o.position.set(0, 0, 0); holder.add(o); holder.position.set(x, y, z); holder.scale.setScalar(s); holder.rotation.y = ry;
    o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { m.material = this.mat(k, (m.material as THREE.Material).name === 'lamp'); m.castShadow = m.receiveShadow = false; } }); g.add(holder); if (drift) this.movers.push({ o: holder, x, y, k: rng.range(0.5, 1.5) });
  }
  update(t: number, haze: THREE.Color, lit: THREE.Color) { this.haze.value.copy(haze); this.lit.value.copy(lit); for (const m of this.movers) { m.o.position.y = m.y + Math.sin(t * 0.25 * m.k + m.x) * 0.8; m.o.position.x = m.x + Math.sin(t * 0.05 * m.k + m.y) * 3; } }
}
