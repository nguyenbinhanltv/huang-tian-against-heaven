import * as THREE from 'three';
import { rng, type Disposer } from '../util';

const BOLTS = 22, SEG = 40, BR = 4, BSEG = 7, V = (SEG + 1) * 2 + BR * (BSEG + 1) * 2, CORNERS = (SEG + BR * BSEG) * 6, HOT = [0.31, 0.57, 0.83] as const;
/** The way the last long ribbon took, and the one being drawn: written over each time, for a storm makes a hundred of them a second. */
const MAIN = new Float64Array((SEG + 1) * 3), WAY = new Float64Array((SEG + 1) * 3);
interface Bolt { on: boolean; t: number; life: number; a: THREE.Vector3; b: THREE.Vector3; w: number; col: THREE.Color; amp: number; branch: number; bead: number; next: number; seed: number }
/** Pooled jagged bolts with branches. One dynamic geometry; ribbons are expanded toward the camera in the vertex shader. */
export class Lightning {
  mesh: THREE.Mesh; private bolts: Bolt[] = []; private P = new Float32Array(BOLTS * V * 3); private T = new Float32Array(BOLTS * V * 4); private C = new Float32Array(BOLTS * V * 4); private attrs: THREE.BufferAttribute[];
  constructor(res: Disposer) {
    const g = res.add(new THREE.BufferGeometry()), idx: number[] = [];
    for (let b = 0; b < BOLTS; b++) { let o = b * V; const strip = (n: number) => { for (let i = 0; i < n; i++) { const k = o + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } o += (n + 1) * 2; }; strip(SEG); for (let i = 0; i < BR; i++) strip(BSEG); this.bolts.push({ on: false, t: 0, life: 1, a: new THREE.Vector3(), b: new THREE.Vector3(), w: 1, col: new THREE.Color(), amp: 1, branch: 0, bead: 0, next: 0, seed: 0 }); }
    this.attrs = ([['position', this.P, 3], ['aT', this.T, 4], ['aC', this.C, 4]] as const).map(([n, a, s]) => { const q = new THREE.BufferAttribute(a, s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }); g.setIndex(idx);
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aT,aC; varying float vS; varying vec4 vC; void main(){ vC=aC; vS=sign(aT.w); vec4 p=modelViewMatrix*vec4(position,1.); vec3 t=mat3(modelViewMatrix)*aT.xyz; vec2 n=normalize(vec2(-t.y,t.x)+1e-5); p.xy+=n*aT.w; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying float vS; varying vec4 vC; void main(){ float d=abs(vS); float core=smoothstep(.30,.08,d), halo=pow(max(1.-d,0.),2.4); float red=smoothstep(3.,9.,vC.r/(vC.b+.02)); vec3 hot=mix(vec3(1.25),vec3(2.1,1.05,.34),red); core=mix(core,smoothstep(.17,.05,d),red); halo*=1.+1.1*red; /* red bolts burn yellow inside */ gl_FragColor=vec4((hot*core*1.5+vC.rgb*halo*1.5)*vC.a,1.); }',
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 25; this.mesh.name = 'lightning';
  }
  strike(a: THREE.Vector3, b: THREE.Vector3, col: THREE.Color, o: { width?: number; life?: number; amp?: number; branch?: number; /** How much some of its lengths swell and burn. */ bead?: number } = {}) {
    const q = this.bolts.find((x) => !x.on) ?? this.bolts.reduce((x, y) => (x.t / x.life > y.t / y.life ? x : y)); q.on = true; q.t = 0; q.next = 0; q.life = o.life ?? 0.38; q.a.copy(a); q.b.copy(b); q.w = o.width ?? 0.28; q.col.copy(col); q.amp = o.amp ?? 0.55; q.branch = o.branch ?? BR; q.bead = o.bead ?? 0; q.seed = rng.next();
  }
  /** One jagged ribbon of `n` lengths from a to b. The long one (`main`) keeps its way for the branches and swells where it burns. */
  private strip(o: number, n: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, amp: number, w: number, main: Bolt | null) {
    const W = main ? MAIN : WAY, { P, T } = this, L = Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by) + (az - bz) * (az - bz)); let dx = 0, dz = 0;
    for (let i = 0; i <= n; i++) { const t = i / n, e = Math.sin(Math.PI * Math.min(1, t * 1.02)) * 0.8 + 0.2 * (i > 0 && i < n ? 1 : 0), k = i * 3; dx = dx * 0.8 + rng.range(-1, 1) * amp * (L / 14) * 1.2; dz = dz * 0.8 + rng.range(-1, 1) * amp * (L / 14) * 1.2; W[k] = ax + (bx - ax) * t + dx * e; W[k + 1] = ay + (by - ay) * t + rng.range(-0.1, 0.1) * amp * e; W[k + 2] = az + (bz - az) * t + dz * e; }
    for (let i = 0; i <= n; i++) {
      const p = i * 3, q = Math.min(i + 1, n) * 3, r = Math.max(i - 1, 0) * 3, ww = w * (main ? 0.75 + 0.5 * rng.next() : 1 - i / n) * (main?.bead ? this.swell(main, i / n) : 1);
      for (let s = 0; s < 2; s++) { const k = o + i * 2 + s, c = k * 3, d = k * 4; P[c] = W[p]!; P[c + 1] = W[p + 1]!; P[c + 2] = W[p + 2]!; T[d] = W[q]! - W[r]!; T[d + 1] = W[q + 1]! - W[r + 1]!; T[d + 2] = W[q + 2]! - W[r + 2]!; T[d + 3] = s ? ww : -ww; }
    }
  }
  /** [ref 190.6 s] Thin, and thick where it burns brightest: at two or three places that stay where they are. */
  private swell(b: Bolt, t: number) { let s = 0; for (let k = 0; k < HOT.length; k++) { const c = HOT[k]! + 0.12 * Math.sin(b.seed * 40 + k * 2.4); s += (1.5 - 0.35 * k) * Math.exp(-(((t - c) / 0.035) ** 2)); } return 0.72 + b.bead * s; }
  update(dt: number) {
    let last = 0; const { C, T } = this;
    for (let i = 0; i < BOLTS; i++) {
      const b = this.bolts[i]!, o = i * V; if (!b.on) continue; b.t += dt; if (b.t >= b.life) { b.on = false; C.fill(0, o * 4, (o + V) * 4); T.fill(0, o * 4, (o + V) * 4); continue; } last = i + 1;
      if (b.t >= b.next) { b.next = b.t + 0.05; this.strip(o, SEG, b.a.x, b.a.y, b.a.z, b.b.x, b.b.y, b.b.z, b.amp, b.w, b); let q = o + (SEG + 1) * 2; const L = b.a.distanceTo(b.b) * (b.bead ? 0.08 : 0.2);
        for (let k = 0; k < BR; k++) { const m = rng.int(8, SEG - 6) * 3, x = MAIN[m]!, y = MAIN[m + 1]!, z = MAIN[m + 2]!, X = rng.range(-1, 1), Y = rng.range(-1.1, -0.1), Z = rng.range(-1, 1), on = k < b.branch; this.strip(q, BSEG, x, y, z, on ? x + X * L : x, on ? y + Y * L : y, on ? z + Z * L : z, b.amp * 0.8, on ? b.w * 0.5 : 0, null); q += (BSEG + 1) * 2; } }
      const t = b.t / b.life, f = Math.pow(1 - t, 1.3) * (0.65 + 0.35 * Math.sin(b.t * 95 + b.seed * 9)); for (let k = 0; k < V; k++) { const c = (o + k) * 4; C[c] = b.col.r; C[c + 1] = b.col.g; C[c + 2] = b.col.b; C[c + 3] = f * (k < (SEG + 1) * 2 ? 1 : 0.6); }
    }
    this.mesh.visible = last > 0; if (!last) return; this.mesh.geometry.setDrawRange(0, last * CORNERS); for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, last * V * a.itemSize); a.needsUpdate = true; } // a new one takes the first free place, so what is alight stands at the front
  }
  clear() { for (const b of this.bolts) b.on = false; this.C.fill(0); this.T.fill(0); this.mesh.visible = false; }
}
