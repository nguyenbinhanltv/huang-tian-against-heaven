import * as THREE from 'three';
import { FORMATION } from '../tuning';
import { clamp, hyp, rng, TAU, type Disposer } from '../util';

const N = FORMATION.count, P = new THREE.Vector3();
/** One sword of the formation, point up, its guard at the origin: a blade of diamond section, a guard, a grip, and a thin flat flare for when it glints. */
export function sword(): THREE.BufferGeometry {
  const pos: number[] = [], part: number[] = [], idx: number[] = []; const put = (k: number, ...v: number[]) => { for (let i = 0; i < v.length; i += 3) { pos.push(v[i]!, v[i + 1]!, v[i + 2]!); part.push(k); } return part.length - v.length / 3; };
  const w = 0.04, t = 0.013; let o = put(0, -w, 0.02, 0, 0, 0.02, t, w, 0.02, 0, 0, 0.02, -t, -w * 0.8, 0.72, 0, 0, 0.72, t * 0.8, w * 0.8, 0.72, 0, 0, 0.72, -t * 0.8, 0, 0.88, 0); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(o + i, o + j, o + 4 + i, o + j, o + 4 + j, o + 4 + i, o + 4 + i, o + 4 + j, o + 8); }
  const box = (k: number, x: number, y0: number, y1: number, z: number, ends: boolean) => { o = put(k, -x, y0, -z, x, y0, -z, x, y0, z, -x, y0, z, -x, y1, -z, x, y1, -z, x, y1, z, -x, y1, z); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(o + i, o + 4 + i, o + j, o + j, o + 4 + i, o + 4 + j); } if (ends) idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 4, o + 6, o + 5, o + 4, o + 7, o + 6); };
  box(1, 0.085, -0.02, 0.02, 0.022, true); box(2, 0.014, -0.2, -0.02, 0.014, false); o = put(3, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0); idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
}

/** Hundreds of swords out of the ground, drawn in one go; every one of them is moved by the vertex shader. [ref X-ExsgwHKQ8 72.9 to 75.9 s] They rise point up in deep rows round the foes, gold runs through them, and they all go for the middle. */
export class Swords {
  mesh: THREE.Mesh; /** Seconds since they were called, or more than they last. */ t = 99; private g: THREE.InstancedBufferGeometry; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute;
  private u = { uT: { value: 99 }, uAt: { value: new THREE.Vector3() }, uGold: { value: 0 }, uSpin: { value: 0 }, uHeat: { value: new THREE.Vector4(1.1, 0.64, 0.17, 0) }, uEnd: { value: 0 }, tNoise: { value: null as THREE.Texture | null } };
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const s = res.add(sword()), g = (this.g = res.add(new THREE.InstancedBufferGeometry())); g.setAttribute('position', s.getAttribute('position')); g.setAttribute('part', s.getAttribute('part')); g.setIndex(s.getIndex()); const mk = (n: string) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.A = mk('iA'); this.B = mk('iB'); this.C = mk('iC'); g.instanceCount = N;
    const m = res.add(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the swords cover, their flares only add light
      vertexShader: `attribute float part; attribute vec4 iA,iB,iC; uniform float uT,uGold,uSpin,uEnd; uniform vec3 uAt; uniform sampler2D tNoise; varying vec3 vP; varying vec4 vS; varying vec2 vU; varying float vK; // iA angle, radius, rises at, seed. iB goal, goes at. iC flight, how far off it turns, lean, length
        void main(){ float s=iA.w, up=clamp((uT-iA.z)/.26,0.,1.); up=1.-(1.-up)*(1.-up)*(1.-up); float f=clamp((uT-iB.w)/iC.x,0.,1.), sink=smoothstep(uEnd,uEnd+.35,uT);
          float a=iA.x+uSpin; vec2 r=vec2(cos(a),sin(a)); vec3 p0=uAt+vec3(r.x*iA.y,mix(-1.15,.24+.30*fract(s*7.31),up*(1.-sink))+.035*sin(uT*3.1+s*40.),r.y*iA.y), d0=normalize(vec3(-r.x*iC.z+(fract(s*31.7)-.5)*.16,1.,-r.y*iC.z+(fract(s*17.3)-.5)*.16));
          float u=min(f/.34,1.), g2=max(f-.34,0.)/.66, side=a+(fract(s*91.3)-.5)*1.5, wide=.22+1.05*fract(s*57.7); vec3 fall=-normalize(vec3(cos(side)*wide,1.,sin(side)*wide)); bool down=f>.34; vec3 p=down?iB.xyz-fall*iC.y*(1.-g2*(.45+.55*g2)):p0+d0*7.5*u*u, d=down?fall:d0; // half of them go straight up, then out of the sky at the foe, from every side
          if(fract(s*23.17)<.5){ float h=smoothstep(0.,.3,f), q=pow(f,1.7); p=mix(p0,iB.xyz,q)+vec3(0.,1.1*h*(1.-q),0.); d=normalize(mix(d0,normalize(iB.xyz-p0-vec3(0.,.9*q,0.)),h)); down=true; g2=1.; } // the others straight from their place
          float wave=texture2D(tNoise,vec2(a*.42+uT*.16,iA.y*.09+uT*.22)).r+(fract(s*13.7)-.5)*.3, fly=smoothstep(0.,.2,f), g=uGold*smoothstep(.57,.7,wave)*(1.-fly), len=iC.w*(1.+2.6*fly), y=.88*iC.w+(position.y-.88)*len; vec3 x=normalize(cross(d,vec3(sin(s*50.),.15,cos(s*50.)))), z=cross(x,d);
          vS=vec4(part,g,fly,position.y); vK=down?smoothstep(0.,.35,g2):1.-smoothstep(.55,1.,u); vU=position.xy; float thin=part>.5?1.-fly:mix(1.,.3+.5*position.y,fly); vec3 w=p+(x*position.x+z*position.z)*iC.w*thin+d*y; vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
          if(part>2.5){ vec4 c=viewMatrix*vec4(p+d*.42*iC.w,1.); float k=max(0.,g-.35)*step(.55,fract(s*91.7)); c.xy+=position.xy*vec2(1.25*k,.013); gl_Position=projectionMatrix*c; if(k<=0.) gl_Position=vec4(2.,2.,2.,1.); }
          if(up<=0.||f>=1.||sink>=1.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec4 uHeat; varying vec3 vP; varying vec4 vS; varying vec2 vU; varying float vK;
        void main(){ if(vS.x>2.5){ float e=pow(max(0.,1.-abs(vU.x)),2.6)*(1.-vU.y*vU.y); if(e<.02) discard; gl_FragColor=vec4(uHeat.rgb*e*1.5,0.); return; }
          vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; float l=max(0.,dot(n,normalize(vec3(-.45,.75,.48)))), h=pow(max(0.,dot(n,normalize(v+vec3(-.45,.75,.48)))),24.);
          float blade=step(vS.x,.5); vec3 c=mix(vec3(.018,.020,.030)*(1.+3.*l),vec3(.045,.078,.135)+vec3(.19,.275,.38)*l+vec3(.75,.85,1.)*h,blade); c+=vec3(.05,.035,.20)*blade*smoothstep(.6,-.1,vS.w);
          c=mix(c,uHeat.rgb*(.42+1.3*l+1.4*h),clamp(vS.y,0.,1.)*mix(.35,1.,blade)); float tail=clamp(vS.w/.88,0.,1.); float air=vS.z*blade; c=mix(c,vec3(.86,.84,1.36)*tail*tail,air)*mix(1.,vK,vS.z); gl_FragColor=vec4(c,(1.-.9*vS.z)*mix(1.,vK,vS.z)); }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'swords';
  }
  get on() { return this.t < this.u.uEnd.value + 0.4; }
  /** Calls them up round `at`. The ring stays open towards `gate`, an angle on the ground, where the hero stands. */
  call(at: THREE.Vector3, gate: number, /** Moves a point to where there is ground to stand on. */ keep?: (p: THREE.Vector3) => void) {
    const F = FORMATION, A = this.A.array as Float32Array, B = this.B.array as Float32Array, C = this.C.array as Float32Array, span = TAU - F.gate; this.t = 0; this.u.uAt.value.copy(at).setY(0); this.u.uEnd.value = 99; this.u.uSpin.value = 0; this.u.uHeat.value.set(1.1, 0.64, 0.17, 0);
    for (let i = 0; i < N; i++) { const k = (i + rng.next()) / N, row = Math.pow(rng.next(), 1.5), a = gate + F.gate / 2 + k * span, j = i * 4; const r = F.inner + (F.outer - F.inner) * row * (0.4 + 0.6 * Math.abs(Math.cos(k * Math.PI))); // deepest in its two arms, thin on the far side
      P.set(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); keep?.(P); const x = P.x - at.x, z = P.z - at.z; A[j] = Math.atan2(z, x); A[j + 1] = hyp(x, z); A[j + 2] = 0.3 * k + 0.22 * row + rng.range(0, 0.1); A[j + 3] = rng.next(); B[j] = at.x; B[j + 1] = 1; B[j + 2] = at.z; B[j + 3] = 99; C[j] = F.fly; C[j + 1] = rng.range(5, 9); C[j + 2] = rng.range(0.28, 0.55); C[j + 3] = rng.range(0.9, 1.2); }
    this.order = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j]!, this.order[i]!]; } this.sent = 0; this.touch(); this.set(0);
  }
  private order: number[] = []; private sent = 0;
  /** How many still stand. */ get left() { return N - this.sent; }
  /** The next `n` leave their places for `goals`, all within `spread` seconds, and arrive `FORMATION.fly` after they left. */
  send(n: number, goals: readonly THREE.Vector3[], spread: number, scatter = 0.55) {
    const B = this.B.array as Float32Array; for (let k = 0; k < n && this.sent < N; k++, this.sent++) { const j = this.order[this.sent]! * 4, q = goals[k % goals.length]!; B[j] = q.x + rng.range(-scatter, scatter); B[j + 1] = q.y + rng.range(-0.45, 0.5); B[j + 2] = q.z + rng.range(-scatter, scatter); B[j + 3] = this.t + rng.next() * spread; } this.B.needsUpdate = true;
  }
  /** The gold that runs through them, or another colour of light. */
  glow(k: number, c?: THREE.Color) { this.u.uGold.value = k; if (c) this.u.uHeat.value.set(c.r, c.g, c.b, 0); }
  turn(rad: number) { this.u.uSpin.value += rad; }
  private touch() { this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; }
  private set(t: number) { this.t = t; this.u.uT.value = t; this.mesh.visible = this.on; }
  update(dt: number) { if (!this.mesh.visible && this.t >= 90) return; this.set(this.t + dt); if (this.t > FORMATION.rise + 0.1 && this.sent >= N) { this.u.uEnd.value = Math.min(this.u.uEnd.value, this.t + FORMATION.fly + 0.1); } if (!this.on) this.clear(); this.u.uGold.value = clamp(this.u.uGold.value); }
  clear() { this.t = 99; this.u.uT.value = 99; this.u.uEnd.value = 0; this.mesh.visible = false; this.g.instanceCount = N; }
}
