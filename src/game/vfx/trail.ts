import * as THREE from 'three';
import type { Disposer } from '../util';

const N = 44, H = 22;
/** Catmull-Rom: a heavy blade turns 60 degrees between two frames, and straight joins would show. */
const cr = (a: number, b: number, c: number, d: number, k: number) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
/** Weapon ribbon between a blade's base and tip sockets. */
export class Trail {
  mesh: THREE.Mesh; private P = new Float32Array(N * 6); private hist: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = []; private attr: THREE.BufferAttribute; private u: { uC: THREE.IUniform<THREE.Color>; uA: THREE.IUniform<number>; tNoise: THREE.IUniform }; active = false; private fade = 0; private pool: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  constructor(res: Disposer, noise: THREE.Texture, color: THREE.Color) {
    const g = res.add(new THREE.BufferGeometry()), uv: number[] = [], idx: number[] = []; for (let i = 0; i < N; i++) { uv.push(i / (N - 1), 0, i / (N - 1), 1); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); if (i < H) this.pool.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0 }); }
    this.attr = new THREE.BufferAttribute(this.P, 3); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.attr); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.u = { uC: { value: color.clone() }, uA: { value: 0 }, tNoise: { value: noise } };
    this.mesh = new THREE.Mesh(g, res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uC; uniform float uA; uniform sampler2D tNoise; varying vec2 vU; void main(){ vec2 u=clamp(vU,0.,1.); float h=1.-u.x; float n=texture2D(tNoise,vec2(vU.x*.5,vU.y*.35)).r; float e=pow(u.y,2.2)*(.35+n)+smoothstep(.86,.98,vU.y)*1.2; gl_FragColor=vec4((uC*e+vec3(1.)*smoothstep(.9,1.,vU.y)*h*.7)*pow(h,1.15)*uA,1.); }' })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.visible = false; this.mesh.name = 'trail';
  }
  color(c: THREE.Color) { this.u.uC.value.copy(c); }
  push(a: THREE.Vector3, b: THREE.Vector3, dt: number) {
    this.fade = this.active ? 1 : Math.max(0, this.fade - dt * 6); for (const h of this.hist) h.t += dt; while (this.hist.length && (this.hist[this.hist.length - 1]!.t > 0.17 || this.hist.length >= H)) this.pool.push(this.hist.pop()!);
    if (this.active) { const h = this.pool.pop(); if (h) { h.a.copy(a); h.b.copy(b); h.t = 0; this.hist.unshift(h); } }
    this.mesh.visible = this.hist.length > 1 && this.fade > 0; if (!this.mesh.visible) return; const h = this.hist, n = h.length - 1, P = this.P;
    for (let i = 0; i < N; i++) {
      const s = (i / (N - 1)) * n, j = Math.min(n - 1, Math.floor(s)), k = s - j, p = h[Math.max(0, j - 1)]!, q = h[j]!, r = h[j + 1]!, t = h[Math.min(n, j + 2)]!, o = i * 6;
      P[o] = cr(p.a.x, q.a.x, r.a.x, t.a.x, k); P[o + 1] = cr(p.a.y, q.a.y, r.a.y, t.a.y, k); P[o + 2] = cr(p.a.z, q.a.z, r.a.z, t.a.z, k); P[o + 3] = cr(p.b.x, q.b.x, r.b.x, t.b.x, k); P[o + 4] = cr(p.b.y, q.b.y, r.b.y, t.b.y, k); P[o + 5] = cr(p.b.z, q.b.z, r.b.z, t.b.z, k);
    } this.attr.needsUpdate = true; this.u.uA.value = this.fade;
  }
  clear() { this.pool.push(...this.hist); this.hist = []; this.fade = 0; this.active = false; this.mesh.visible = false; }
}
