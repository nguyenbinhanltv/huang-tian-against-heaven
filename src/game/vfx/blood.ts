import * as THREE from 'three';
import { clamp, rng, type Disposer } from '../util';

const NEEDLES = 420, BEND = 5, SLOTS = 3, STROKES = 32, SEG = 30, OUT = 0.22;
interface Slot { mesh: THREE.Mesh; u: { uAt: THREE.IUniform<THREE.Vector3>; uK: THREE.IUniform<number>; uOut: THREE.IUniform<number>; uSeed: THREE.IUniform<number> }; src: THREE.Vector3 | null; t: number; life: number; stop: number }
interface Stroke { on: boolean; p: Float32Array; w: number; seed: number; t: number; draw: number; hold: number; dry: number }
const D = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();

/** A strip that is `n` quads long: x runs along it, y is the side, -1 or 1. */
function strip(g: THREE.InstancedBufferGeometry, n: number) {
  const pos: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { pos.push(i / n, -1, 0, i / n, 1, 0); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const INK = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/** [ref 77.4 s] The captain's blood art: needles rush in from all around and close over him, then he moves as brush strokes of ink and blood. */
export class Blood {
  group = new THREE.Group(); private slots: Slot[] = []; private mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  private s: Stroke[] = Array.from({ length: STROKES }, () => ({ on: false, p: new Float32Array(12), w: 0.1, seed: 0, t: 0, draw: 0.1, hold: 0.1, dry: 0.3 }));
  constructor(res: Disposer, noise: THREE.Texture) {
    const n = strip(res.add(new THREE.InstancedBufferGeometry()), BEND), r = new Float32Array(NEEDLES * 4); for (let i = 0; i < r.length; i += 4) { r[i] = (i / 4 + rng.next()) / NEEDLES; r[i + 1] = rng.next(); r[i + 2] = rng.next(); r[i + 3] = rng.next(); }
    n.setAttribute('iR', new THREE.InstancedBufferAttribute(r, 4)); n.instanceCount = NEEDLES;
    for (let i = 0; i < SLOTS; i++) {
      const u = { uAt: { value: new THREE.Vector3() }, uK: { value: 0 }, uOut: { value: 0 }, uSeed: { value: 0 } };
      const m = new THREE.Mesh(n, res.add(new THREE.ShaderMaterial({ ...INK, uniforms: u,
        vertexShader: `attribute vec4 iR; uniform vec3 uAt; uniform float uK,uOut,uSeed; varying vec4 vC; // iR azimuth height delay size
          float T,E,L,R; vec3 dir;
          vec3 at(float y){ float a=y*L*.24*(iR.z-.25), c=cos(a), s=sin(a); vec3 d=vec3(dir.x*c-dir.z*s,dir.y,dir.x*s+dir.z*c); vec3 p=uAt+d*(R+y*L); p.y-=.26*y*y*L*L*E; p.y=max(p.y,.04); return p; }
          void main(){ T=clamp((uK-iR.z*.38)/.62,0.,1.); E=T*T*(3.-2.*T); float az=6.2832*(iR.x+uSeed), el=mix(-.30,1.05,iR.y); dir=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
          R=mix(mix(2.4,4.6,iR.w),.16,E); L=mix(.30,1.25+.75*iR.w,smoothstep(.05,.7,T))*(1.-.45*uOut);
          float y=position.x; vec4 a=viewMatrix*vec4(at(y),1.), b=viewMatrix*vec4(at(y+.06),1.); vec2 q=b.xy-a.xy; q=normalize(vec2(-q.y,q.x)+1e-5); float w=mix(.005,.015,iR.w)*pow(max(sin(3.1416*clamp(y*.94+.03,0.,1.)),0.),.7)*(1.+.6*E); a.xy+=q*w*position.y; gl_Position=projectionMatrix*a;
          float shade=fract(iR.z*7.+iR.w*3.); vec3 c=mix(vec3(.018,.007,.012),mix(vec3(.050,.004,.009),vec3(.27,.012,.018),shade),smoothstep(.35,.9,T)); c+=vec3(.55,.07,.055)*smoothstep(.75,1.,T)*shade*shade*(1.-.7*y); vC=vec4(c,smoothstep(0.,.14,T)*(1.-uOut)*(.75+.25*iR.y)); }`,
        fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb*vC.a,vC.a); }' })));
      m.frustumCulled = false; m.renderOrder = 20; m.visible = false; m.name = 'needles'; this.slots.push({ mesh: m, u, src: null, t: 0, life: 1, stop: -1 }); this.group.add(m);
    }
    this.g = strip(res.add(new THREE.InstancedBufferGeometry()), SEG); for (const k of ['iA', 'iB', 'iC', 'iD', 'iE']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(STROKES * 4), 4); b.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(k, b); this.a.push(b); }
    this.mesh = new THREE.Mesh(this.g, res.add(new THREE.ShaderMaterial({ ...INK, uniforms: { tNoise: { value: noise } },
      vertexShader: `attribute vec4 iA,iB,iC,iD,iE; varying vec2 vU; varying vec3 vS; // iA iB iC iD are bezier points; w: width seed head tail. iE.x dryness
        vec3 at(float t){ float k=1.-t; return k*k*k*iA.xyz+3.*k*k*t*iB.xyz+3.*k*t*t*iC.xyz+t*t*t*iD.xyz; }
        void main(){ float x=position.x, t=mix(iD.w,iC.w,x); vU=vec2(t,position.y); vS=vec3(x,iB.w,iE.x); vec4 a=viewMatrix*vec4(at(t),1.), b=viewMatrix*vec4(at(t+.02),1.); vec2 q=b.xy-a.xy; q=normalize(vec2(-q.y,q.x)+1e-5);
        float w=iA.w*1.35*pow(max(sin(3.1416*pow(clamp(x,0.,1.),1.35)),0.),.65)*(.50+.50*sin(t*19.+iB.w*40.)*sin(t*8.3+iB.w*19.))*(1.-.35*iE.x); a.xy+=q*w*position.y; gl_Position=projectionMatrix*a; }`,
      fragmentShader: `uniform sampler2D tNoise; varying vec2 vU; varying vec3 vS;
        void main(){ float n=texture2D(tNoise,vec2(vU.x*.55+vS.y*7.,vU.y*.42+vS.y)).r, h=texture2D(tNoise,vec2(vU.x*3.1+vS.y*3.,vU.y*.34)).a, e=1.-abs(vU.y);
        float al=smoothstep(.0,.16,e-smoothstep(.62,.36,n)*(.35+.65*abs(vU.y))+.02); al*=smoothstep(vS.z*1.25-.12,vS.z*1.25+.06,clamp((h-.2)*1.8,0.,1.)+.03); float head=smoothstep(.55,1.,vS.x)*(1.-vS.z), fib=smoothstep(.48,.64,n);
        vec3 c=vec3(.020,.004,.007)+vec3(.26,.010,.018)*fib+vec3(.60,.085,.075)*smoothstep(.56,.70,n)*(.25+.75*head)+vec3(.80,.20,.17)*head*head*fib; gl_FragColor=vec4(c*al,al); }` })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 23; this.mesh.visible = false; this.mesh.name = 'strokes'; this.group.add(this.mesh);
  }
  /** Needles converge on `at`, which is followed, over `life` seconds. */
  gather(at: THREE.Vector3, life: number) { const s = this.slots.find((q) => !q.mesh.visible) ?? this.slots[0]!; s.src = at; s.t = 0; s.life = life; s.stop = -1; s.u.uSeed.value = rng.next(); s.mesh.visible = true; }
  /** Break off a gathering, for instance when its owner is staggered. */
  stop(at: THREE.Vector3) { for (const s of this.slots) if (s.src === at && s.stop < 0) s.stop = s.t; }
  stroke(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, w: number, draw = 0.16, hold = 0.12, dry = 0.38, delay = 0) {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((x, y) => (x.t > y.t ? x : y)); s.on = true; a.toArray(s.p, 0); b.toArray(s.p, 3); c.toArray(s.p, 6); d.toArray(s.p, 9); s.w = w; s.seed = rng.next(); s.t = -delay; s.draw = draw; s.hold = hold; s.dry = dry;
  }
  /** Four strokes whipped round a body at `p` that is about to travel along `yaw` for `reach` metres. The tall arc faces the camera, which always looks along -z. */
  whip(p: THREE.Vector3, yaw: number, reach: number, side: number) {
    D.set(Math.sin(yaw), 0, Math.cos(yaw)); S.set(D.z, 0, -D.x).multiplyScalar(side); const q = (f: number, s: number, y: number) => new THREE.Vector3(p.x + D.x * f + S.x * s, y, p.z + D.z * f + S.z * s);
    const h = (x: number, y: number, z: number) => new THREE.Vector3(p.x + x * side, y, p.z + z);
    this.stroke(q(-0.4, 0.5, 1.6), q(-0.3, 2.3, 1.3), q(1.2, 2.5, 0.2), q(2, 0.9, 0.15), 0.1); this.stroke(h(-2.2, 0.1, 0.5), h(-2.3, 3.4, 0), h(1.2, 4.3, -0.2), h(2.8, 0.7, 0.4), 0.13, 0.2, 0.14, 0.42, 0.08); this.stroke(h(-1.3, 1.5, 0.2), h(-0.8, 2.3, 0), h(0.3, 2.2, 0), h(0.6, 1.4, 0.3), 0.09, 0.12, 0.2, 0.3, 0.02);
    this.stroke(q(-1.1, 0.2, 1.1), q(reach * 0.25, 0.9, 1.9), q(reach * 0.6, -0.8, 0.8), q(reach, 0.1, 1.3), 0.14, 0.26, 0.1, 0.4, 0.2);
  }
  /** Stringy spray thrown from a wound along `dir`. */
  splash(at: THREE.Vector3, dir: THREE.Vector3, k = 1) {
    for (let i = 0; i < 9; i++) { const l = rng.range(0.9, 2.3) * k; D.set(dir.x + rng.range(-0.7, 0.7), rng.range(-0.25, 0.75), dir.z + rng.range(-0.7, 0.7)).normalize(); const q = (f: number, up: number) => P.copy(at).addScaledVector(D, l * f).add(S.set(rng.range(-0.14, 0.14), up, rng.range(-0.14, 0.14))).clone(); const d = q(1, rng.range(-0.75, -0.1)); d.y = Math.max(0.05, d.y); this.stroke(q(0, 0), q(0.38, 0.25), q(0.75, 0.12), d, rng.range(0.03, 0.085) * k, 0.07, 0.06, 0.34, rng.range(0, 0.04)); }
  }
  update(dt: number) {
    for (const s of this.slots) { if (!s.mesh.visible) continue; s.t += dt; if (s.src) s.u.uAt.value.copy(s.src).setY(s.src.y + 1.25); const end = s.stop >= 0 ? s.stop : s.life; s.u.uK.value = clamp(Math.min(s.t, end) / s.life); s.u.uOut.value = clamp((s.t - end) / OUT); if (s.t > end + OUT) { s.mesh.visible = false; s.src = null; } }
    let n = 0; const A = this.a[0]!.array as Float32Array, B = this.a[1]!.array as Float32Array, C = this.a[2]!.array as Float32Array, E = this.a[3]!.array as Float32Array, F = this.a[4]!.array as Float32Array;
    for (const s of this.s) {
      if (!s.on) continue; s.t += dt; if (s.t > s.draw + s.hold + s.dry) { s.on = false; continue; } if (s.t <= 0) continue; const k = clamp(s.t / s.draw), dry = clamp((s.t - s.draw - s.hold) / s.dry), o = n * 4;
      for (let j = 0; j < 3; j++) { A[o + j] = s.p[j]!; B[o + j] = s.p[3 + j]!; C[o + j] = s.p[6 + j]!; E[o + j] = s.p[9 + j]!; } A[o + 3] = s.w; B[o + 3] = s.seed; C[o + 3] = k * (2 - k); E[o + 3] = dry * dry * 0.6; F[o] = dry; n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) b.needsUpdate = true;
  }
  clear() { for (const s of this.slots) { s.mesh.visible = false; s.src = null; } for (const s of this.s) s.on = false; this.g.instanceCount = 0; this.mesh.visible = false; }
}
