import * as THREE from 'three';
import { rng, type Disposer } from '../util';

export const SHAPE = { dot: 0, spark: 1, smoke: 2, petal: 3, shard: 4, /** [ref c3yhmKDMYcw 75.28 s] a small upright flame that hangs in the air */ flame: 5, /** and a short bent stroke of gold */ curl: 6 } as const;
export interface Emit {
  n: number; at: THREE.Vector3; spread?: number; dir?: THREE.Vector3; cone?: number; speed: [number, number]; up?: number; size: [number, number]; life: [number, number]; color: THREE.Color; color2?: THREE.Color;
  shape: keyof typeof SHAPE; add?: number; drag?: number; grav?: number; stretch?: number; grow?: number;
}
const MAX = 2600;
/** CPU-simulated billboards in a single instanced draw. Premultiplied output lets sparks (additive) and smoke (alpha) share it. */
export class Particles {
  mesh: THREE.Mesh; count = 0;
  private g: THREE.InstancedBufferGeometry; private P = new Float32Array(MAX * 3); private V = new Float32Array(MAX * 3); private C = new Float32Array(MAX * 4); private A = new Float32Array(MAX * 4);
  private life = new Float32Array(MAX); private max = new Float32Array(MAX); private drag = new Float32Array(MAX); private grav = new Float32Array(MAX); private size = new Float32Array(MAX); private grow = new Float32Array(MAX); private stretch = new Float32Array(MAX);
  private attrs: THREE.InstancedBufferAttribute[];
  constructor(res: Disposer, noise: THREE.Texture) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = ([['iP', this.P, 3], ['iV', this.V, 3], ['iC', this.C, 4], ['iA', this.A, 4]] as const).map(([n, a, s]) => { const b = new THREE.InstancedBufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }); g.instanceCount = 0;
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tNoise: { value: noise } },
      vertexShader: `attribute vec3 iP,iV; attribute vec4 iC,iA; varying vec2 vU; varying vec4 vC; varying vec3 vA; varying float vY; // iA: size, stretch, shape, alpha
        void main(){ vU=position.xy; vC=iC; vA=vec3(iA.z,iA.w,fract(iA.z)*2.5); vec4 c=viewMatrix*vec4(iP,1.); vec3 v=mat3(viewMatrix)*iV; vec2 d=length(v.xy)>.01?normalize(v.xy):vec2(1.,0.); float s=1.+iA.y*length(v)*.1;
        vec2 q=iA.y>0.?d*position.x*iA.x*s+vec2(-d.y,d.x)*position.y*iA.x*.5:position.xy*iA.x; c.xy+=q; vY=dot(viewMatrix[1].xyz,c.xyz-viewMatrix[3].xyz)/iA.x; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D tNoise; varying vec2 vU; varying vec4 vC; varying vec3 vA; varying float vY; void main(){ float r=length(vU), a; vec3 col=vC.rgb;
        if(vA.x<.5) a=pow(max(1.-r,0.),2.2);
        else if(vA.x<1.5){ float y=abs(vU.y), x=vU.x*.5+.5; a=smoothstep(1.,0.,y/(x*.9+.05))*smoothstep(1.,.86,abs(vU.x)); a*=a; col=mix(col,vec3(max(max(col.r,col.g),col.b)),smoothstep(.55,1.,a)); }
        else if(vA.x<2.5){ float n=texture2D(tNoise,vU*.17+vA.z).r; a=smoothstep(1.,.15,r+(n-.5)*1.1)*.8*smoothstep(1.,.8,r)*smoothstep(0.,.45,vY); /* fades before the edge of its card and toward the ground, so neither can slice it */ }
        else if(vA.x<3.5){ float x=vU.x*.5+.5, n=texture2D(tNoise,vec2(x*.4+vA.z,vU.y*.22+vA.z*3.)).r; float w=sin(x*3.14)*(1.-x*.45); a=smoothstep(w,w*.35,abs(vU.y)+(n-.5)*.75); col=mix(col,vec3(1.9,1.1,.45)*max(col.r,.4),smoothstep(.55,.05,x)*.7); }
        else if(vA.x<4.5){ a=step(abs(vU.x)*.8+abs(vU.y)*1.3,.8); col*=.6+.6*vU.x; }
        else if(vA.x<5.5){ float d=length(vec2(max(abs(vU.x)-.45,0.)*1.8,vU.y)); a=smoothstep(.52,.34,d)+.45*pow(max(1.-d,0.),1.6); col=mix(vec3(1.6,.55,.18)*col.r*.55,col,smoothstep(.56,.36,d)); }
        else { float w=sin(vU.x*(2.2+vA.z*2.6)+vA.z*6.)*.5; a=smoothstep(.24,.08,abs(vU.y-w))*smoothstep(1.,.75,abs(vU.x)); }
        a*=vA.y; if(a<.003) discard; gl_FragColor=vec4(col*a,a*(1.-vC.a)); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.name = 'particles';
  }
  emit(e: Emit) {
    for (let k = 0; k < e.n; k++) {
      if (this.count >= MAX) return; const i = this.count++, j = i * 3, q = i * 4, sp = rng.range(e.speed[0], e.speed[1]);
      let x = rng.range(-1, 1), y = rng.range(-1, 1), z = rng.range(-1, 1); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (e.dir) { const c = e.cone ?? 0.4; x = e.dir.x + x * c; y = e.dir.y + y * c; z = e.dir.z + z * c; }
      const s = e.spread ?? 0; this.P[j] = e.at.x + rng.range(-s, s); this.P[j + 1] = e.at.y + rng.range(-s, s) * 0.6; this.P[j + 2] = e.at.z + rng.range(-s, s);
      this.V[j] = x * sp; this.V[j + 1] = y * sp + (e.up ?? 0); this.V[j + 2] = z * sp;
      const t = rng.next(), c = e.color, d = e.color2 ?? c; this.C[q] = c.r + (d.r - c.r) * t; this.C[q + 1] = c.g + (d.g - c.g) * t; this.C[q + 2] = c.b + (d.b - c.b) * t; this.C[q + 3] = e.add ?? 1;
      this.life[i] = this.max[i] = rng.range(e.life[0], e.life[1]); this.size[i] = rng.range(e.size[0], e.size[1]); this.grow[i] = e.grow ?? 0; this.drag[i] = e.drag ?? 1.5; this.grav[i] = e.grav ?? 0; this.stretch[i] = e.stretch ?? 0; this.A[q + 2] = SHAPE[e.shape] + rng.next() * 0.4;
    }
  }
  private move(a: number, b: number) {
    const { P, V, C, A } = this; for (let k = 0; k < 3; k++) { P[b * 3 + k] = P[a * 3 + k]!; V[b * 3 + k] = V[a * 3 + k]!; } for (let k = 0; k < 4; k++) { C[b * 4 + k] = C[a * 4 + k]!; A[b * 4 + k] = A[a * 4 + k]!; }
    this.life[b] = this.life[a]!; this.max[b] = this.max[a]!; this.drag[b] = this.drag[a]!; this.grav[b] = this.grav[a]!; this.size[b] = this.size[a]!; this.grow[b] = this.grow[a]!; this.stretch[b] = this.stretch[a]!;
  }
  update(dt: number) {
    for (let i = 0; i < this.count; i++) {
      this.life[i]! -= dt; if (this.life[i]! <= 0) { this.move(--this.count, i); i--; continue; }
      const j = i * 3, f = Math.exp(-this.drag[i]! * dt); this.V[j]! *= f; this.V[j + 1] = this.V[j + 1]! * f - this.grav[i]! * dt; this.V[j + 2]! *= f;
      this.P[j]! += this.V[j]! * dt; this.P[j + 1]! += this.V[j + 1]! * dt; this.P[j + 2]! += this.V[j + 2]! * dt; if (this.P[j + 1]! < 0.03 && this.grav[i]! > 0) { this.P[j + 1] = 0.03; this.V[j + 1]! *= -0.3; this.V[j]! *= 0.6; this.V[j + 2]! *= 0.6; }
      const t = 1 - this.life[i]! / this.max[i]!, q = i * 4; this.A[q] = this.size[i]! * (1 + this.grow[i]! * t); this.A[q + 1] = this.stretch[i]!; this.A[q + 3] = Math.min(1, t * 14) * (1 - t) * (1 - t * 0.3);
    }
    this.g.instanceCount = this.count; this.mesh.visible = this.count > 0;
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true; }
  }
  clear() { this.count = 0; }
}
