import * as THREE from 'three';
import { clamp, rng, type Disposer } from '../util';

const MAX = 12, SEG = 44, SWEEP = 0.1, HOLD = 0.12, TEAR = 0.45;
interface Slash { on: boolean; at: THREE.Vector3; src: THREE.Vector3 | null; y: number; yaw: number; r: number; w: number; roll: number; span: number; col: THREE.Color; glass: number; seed: number; t: number }

/** [ref UeINBNgiOGY] Enemy cuts: a flat crescent that sweeps open in 0.1 s, hangs, then tears into holes from its tail. */
export class Slashes {
  mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  private s: Slash[] = Array.from({ length: MAX }, () => ({ on: false, at: new THREE.Vector3(), src: null, y: 1.1, yaw: 0, r: 3, w: 0.7, roll: 0, span: 3, col: new THREE.Color(), glass: 0, seed: 0, t: 0 }));
  constructor(res: Disposer, noise: THREE.Texture) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, 0, 0, i / SEG, 1, 0); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    for (const [n, s] of [['iP', 4], ['iS', 4], ['iT', 3], ['iC', 4]] as const) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tNoise: { value: noise } },
      vertexShader: `attribute vec4 iP,iS; attribute vec3 iT; attribute vec4 iC; varying vec2 vU; varying vec3 vT; varying vec4 vC; // iP xyz yaw; iS radius width roll span; iT head tear seed
        void main(){ float u=position.x*iT.x; vU=vec2(u,position.y); vT=iT; vC=iC; float x=position.x; float w=iS.y*pow(max(sin(3.1416*pow(x,1.25)),0.),.75); float a=(u-.5)*iS.w, r=iS.x-position.y*w;
        vec3 q=vec3(sin(a)*r,0.,cos(a)*r); q=vec3(q.x*cos(iS.z),q.x*sin(iS.z),q.z); float c=cos(iP.w), s=sin(iP.w); gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c),1.); }`,
      fragmentShader: `uniform sampler2D tNoise; varying vec2 vU; varying vec3 vT; varying vec4 vC;
        void main(){ float n=texture2D(tNoise,vec2(vU.x*.9+vT.z,vU.y*.42+vT.z*3.)).r, h=texture2D(tNoise,vec2(vU.x*2.6+vT.z*5.,vU.y*.7)).a;
        float streak=smoothstep(.50,.70,n), rim=smoothstep(.20,.0,vU.y); float al=smoothstep(1.,.45,vU.y)*(.80+.15*n); float cut=vT.y*1.55-vU.x*.55; al*=smoothstep(cut-.10,cut+.08,clamp((h-.22)*1.9,0.,1.)+.02)*step(.0001,1.-vT.y);
        float lines=smoothstep(.42,.66,texture2D(tNoise,vec2(vU.x*.35+vT.z*2.,vU.y*2.3)).r); vec3 k=vC.rgb, c=k*(.10+.16*streak+.20*lines)+k*rim*(.75+n)*(1.-vT.y*.8)+vec3(.5,.34,.30)*smoothstep(.10,.02,vU.y)*step(.45,n)*(1.-vT.y); c*=1.-.55*vT.y;
        if(vC.w>.5){ // [ref 105.3 s] the boss cuts with something like glass: pale folds you can see the sea through
          float fold=smoothstep(.44,.60,texture2D(tNoise,vec2(vU.x*.9+vU.y*.5+vT.z,vU.y*.9-vU.x*.3)).r), vein=smoothstep(.88,.98,1.-abs(2.*texture2D(tNoise,vec2(vU.x*1.4+vT.z*4.,vU.y*1.1+vU.x*.6)).r-1.)); float keep=al; al=keep*(.36+.36*fold+.34*vein+.30*rim); c=k*(.32+.44*fold+.55*vein+.42*rim); }
        gl_FragColor=vec4(c*al,al); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.visible = false; this.mesh.name = 'slashes';
  }
  /** `at` is followed while the crescent opens. A negative span sweeps from right to left. */
  add(at: THREE.Vector3, yaw: number, radius: number, span: number, roll: number, col: THREE.Color, y = 1.1, glass = 0) {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((a, b) => (a.t > b.t ? a : b)); s.on = true; s.src = at; s.at.copy(at); s.yaw = yaw; s.r = radius; s.w = radius * (glass ? 0.34 : 0.26); s.glass = glass; s.span = span; s.roll = roll; s.col.copy(col); s.y = y; s.seed = rng.next(); s.t = 0;
  }
  update(dt: number) {
    let n = 0; const [P, S, T, C] = this.a.map((q) => q.array as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array];
    for (const s of this.s) {
      if (!s.on) continue; s.t += dt; if (s.t > SWEEP + HOLD + TEAR) { s.on = false; s.src = null; continue; } if (s.src) { s.at.copy(s.src); if (s.t > SWEEP) s.src = null; }
      const k = clamp(s.t / SWEEP); P.set([s.at.x, s.at.y + s.y, s.at.z, s.yaw], n * 4); S.set([s.r, s.w, s.roll, s.span], n * 4); T.set([k * (2 - k), clamp((s.t - SWEEP - HOLD) / TEAR), s.seed], n * 3); C.set([s.col.r, s.col.g, s.col.b, s.glass], n * 4); n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) b.needsUpdate = true;
  }
  clear() { for (const s of this.s) { s.on = false; s.src = null; } this.g.instanceCount = 0; this.mesh.visible = false; }
}
