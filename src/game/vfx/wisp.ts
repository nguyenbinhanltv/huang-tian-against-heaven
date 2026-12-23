import * as THREE from 'three';
import type { Disposer } from '../util';

const N = 30, V = new THREE.Vector3(), A = new THREE.Vector3();
/** [ref 52 to 57 s and 201 s] The spirit out of its body: a white core with torn spikes, a blue haze round it, and smoke drawn out behind. Two draws. */
export class Wisp {
  group = new THREE.Group(); private pts = Array.from({ length: N }, () => new THREE.Vector3()); private pos: THREE.BufferAttribute; private dir: THREE.BufferAttribute; private way = new THREE.Vector3(1, 0, 0);
  private u: { tNoise: THREE.IUniform; uT: THREE.IUniform<number>; uA: THREE.IUniform<number>; uGo: THREE.IUniform<number>; uAt: THREE.IUniform<THREE.Vector3>; uWay: THREE.IUniform<THREE.Vector3> };
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u = { tNoise: { value: noise }, uT: { value: 0 }, uA: { value: 0 }, uGo: { value: 0 }, uAt: { value: new THREE.Vector3() }, uWay: { value: this.way } };
    const light = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.u } as const;
    const quad = res.add(new THREE.BufferGeometry()); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const head = new THREE.Mesh(quad, res.add(new THREE.ShaderMaterial({ ...light,
      vertexShader: `uniform vec3 uAt,uWay; varying vec2 vU; void main(){ vU=position.xy; vec4 c=viewMatrix*vec4(uAt,1.); vec2 d=(mat3(viewMatrix)*uWay).xy; d=length(d)>.02?normalize(d):vec2(1.,0.); c.xy+=(d*position.x+vec2(-d.y,d.x)*position.y)*1.5; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uA,uGo; varying vec2 vU;
        float h(float n){ return fract(sin(n*127.1)*43758.5453); }
        // Eight torn spikes, dealt anew eleven times a second, each melting from one shape into the next. The space is bent first, so that none of them is straight.
        void main(){ vec2 p=vU*1.5; float T=floor(uT*11.), f=fract(uT*11.); f=f*f*(3.-2.*f); vec4 a=mix(texture2D(tNoise,p*.19+T*.137),texture2D(tNoise,p*.19+(T+1.)*.137),f), b=texture2D(tNoise,p*.42-vec2(uT*.55,uT*.2));
          vec2 v=p+(a.ra-.5)*vec2(.40,.30)*smoothstep(.02,.45,length(p)); float r=length(v), A=atan(v.y,v.x), back=.5-.5*v.x/max(r,1e-4), R=.21+.15*a.r;
          for(int i=0;i<8;i++){ float k=float(i), l=mix(h(k*3.1+T),h(k*3.1+T+1.),f), c=mix(h(k*5.7+T+.5),h(k*5.7+T+1.5),f), d=abs(mod(A-k*.7854-(c-.5)*.8+9.4248,6.2832)-3.1416); R+=(.09+.54*l*l)*(.65+.5*back+.3*uGo*back)*pow(max(0.,1.-d/(.20+.14*c)),1.5); }
          float d=r/R, body=smoothstep(1.,.12,d)*(.30+1.15*b.r), haze=exp(-r*r*5.5)*(.25+.8*a.r);
          gl_FragColor=vec4((mix(vec3(.10,.26,.80),vec3(.50,.76,1.0),min(1.,body*1.4))*body+vec3(.42,.40,.34)*pow(min(body,1.2),4.)+vec3(.03,.075,.24)*haze)*uA*smoothstep(1.,.70,length(vU)),1.); }` })));
    const g = res.add(new THREE.BufferGeometry()), side: number[] = [], idx: number[] = []; for (let i = 0; i < N; i++) { const t = i / (N - 1); side.push(t, -1, t, 1); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    this.pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.dir = new THREE.BufferAttribute(new Float32Array(N * 6), 3); for (const a of [this.pos, this.dir]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('aDir', this.dir); g.setAttribute('aS', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
    const tail = new THREE.Mesh(g, res.add(new THREE.ShaderMaterial({ ...light, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aDir; attribute vec2 aS; varying vec2 vS; void main(){ vS=aS; vec4 c=viewMatrix*vec4(position,1.); vec2 d=(mat3(viewMatrix)*aDir).xy; d=length(d)>1e-4?normalize(d):vec2(1.,0.); c.xy+=vec2(-d.y,d.x)*aS.y*(.19+.15*sin(3.14*min(1.,aS.x*1.2))); gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uA; varying vec2 vS; void main(){ float t=clamp(vS.x,0.,1.), on=1.-t, n=texture2D(tNoise,vec2(t*.5+uT*.45,vS.y*.11+uT*.07)).r, m=texture2D(tNoise,vec2(t*.9+uT*.7,vS.y*.22)).r; float a=smoothstep(1.,.05,abs(vS.y)+(n-.5)*1.9)*smoothstep(1.,.55,abs(vS.y))*on*(.30+1.5*m*m)*smoothstep(0.,.10,t); gl_FragColor=vec4(mix(vec3(.08,.18,.52),vec3(.36,.62,1.05),on)*a*uA*1.7,1.); }` })));
    head.name = 'wisp'; tail.name = 'wake'; for (const m of [tail, head]) { m.frustumCulled = false; m.renderOrder = 28; this.group.add(m); } this.group.visible = false;
  }
  /** All of it in one place, with nothing behind. */
  gather(p: THREE.Vector3) { for (const q of this.pts) q.copy(p); }
  /** `a`: how bright. Each point of the smoke runs after the one before it. */
  update(p: THREE.Vector3, vel: THREE.Vector3, a: number, dt: number) {
    this.group.visible = a > 0.004; const u = this.u; u.uA.value = a; u.uT.value = (u.uT.value + dt) % 200; const sp = vel.length(); u.uGo.value += (Math.min(1, sp / 9) - u.uGo.value) * (1 - Math.exp(-8 * dt)); u.uAt.value.copy(p); if (sp > 0.4) this.way.lerp(V.copy(vel).divideScalar(sp), 1 - Math.exp(-14 * dt));
    const h = this.pts, P = this.pos.array as Float32Array, D = this.dir.array as Float32Array, k = 1 - Math.exp(-150 * dt), w = this.way, t = u.uT.value; h[0]!.copy(p); /* even at rest it trails off, and wavers */ for (let i = 1; i < N; i++) { const s = Math.sin(t * 2.7 - i * 0.34) * 0.014 * (i / N); h[i]!.lerp(V.copy(h[i - 1]!).addScaledVector(w, -0.036).add(A.set(-w.z * s, 0.004 + s * 0.4, w.x * s)), k); }
    for (let i = 0; i < N; i++) { const q = h[i]!, a = h[Math.max(0, i - 2)]!, b = h[Math.min(N - 1, i + 3)]!, o = i * 6; for (const e of [0, 3]) { P[o + e] = q.x; P[o + e + 1] = q.y; P[o + e + 2] = q.z; D[o + e] = a.x - b.x; D[o + e + 1] = a.y - b.y; D[o + e + 2] = a.z - b.z; } }
    this.pos.needsUpdate = this.dir.needsUpdate = true;
  }
}
