import * as THREE from 'three';
import { BEAST, CREST } from '../tuning';
import { clamp, rng, type Disposer } from '../util';

const MAX = 12, SEG = 44, SWEEP = 0.1, HOLD = 0.12, TEAR = 0.45;
interface Slash { on: boolean; at: THREE.Vector3; src: THREE.Vector3 | null; y: number; yaw: number; r: number; w: number; roll: number; span: number; col: THREE.Color; /** 0 a blade's crescent, 1 the boss's glass, 2 the beast's tails, 3 the rim the hero's sweep leaves. */ glass: number; seed: number; t: number; /** Seconds it is carried along whole before it tears. */ ride: number }

/** [ref UeINBNgiOGY] Enemy cuts: a flat crescent that sweeps open in 0.1 s, hangs, then tears into holes from its tail. */
export class Slashes {
  mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  private s: Slash[] = Array.from({ length: MAX }, () => ({ on: false, at: new THREE.Vector3(), src: null, y: 1.1, yaw: 0, r: 3, w: 0.7, roll: 0, span: 3, col: new THREE.Color(), glass: 0, seed: 0, t: 0, ride: 0 }));
  constructor(res: Disposer, noise: THREE.Texture) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, 0, 0, i / SEG, 1, 0); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    for (const [n, s] of [['iP', 4], ['iS', 4], ['iT', 3], ['iC', 4]] as const) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tNoise: { value: noise } },
      vertexShader: `attribute vec4 iP,iS; attribute vec3 iT; attribute vec4 iC; varying vec2 vU; varying vec3 vT; varying vec4 vC; // iP xyz yaw; iS radius width roll span; iT head tear seed
        void main(){ float u=position.x*iT.x; vU=vec2(u,position.y); vT=iT; vC=iC; float x=position.x; float w=iS.y*pow(max(sin(3.1416*pow(x,1.25)),0.),iC.w>1.5?.30:.75); float a=(u-.5)*iS.w, r=iS.x-position.y*w;
        vec3 q=vec3(sin(a)*r,0.,cos(a)*r); q=vec3(q.x*cos(iS.z),q.x*sin(iS.z),q.z); float c=cos(iP.w), s=sin(iP.w); gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c),1.); }`,
      fragmentShader: `uniform sampler2D tNoise; varying vec2 vU; varying vec3 vT; varying vec4 vC;
        void main(){ float n=texture2D(tNoise,vec2(vU.x*.9+vT.z,vU.y*.42+vT.z*3.)).r, h=texture2D(tNoise,vec2(vU.x*2.6+vT.z*5.,vU.y*.7)).a;
        float streak=smoothstep(.50,.70,n), rim=smoothstep(.20,.0,vU.y); float al=smoothstep(1.,.45,vU.y)*(.80+.15*n); float cut=vT.y*1.55-vU.x*.55; al*=smoothstep(cut-.10,cut+.08,clamp((h-.22)*1.9,0.,1.)+.02)*step(.0001,1.-vT.y);
        float lines=smoothstep(.42,.66,texture2D(tNoise,vec2(vU.x*.35+vT.z*2.,vU.y*2.3)).r); vec3 k=vC.rgb, c=k*(.10+.16*streak+.20*lines)+k*rim*(.75+n)*(1.-vT.y*.8)+vec3(.5,.34,.30)*smoothstep(.10,.02,vU.y)*step(.45,n)*(1.-vT.y); c*=1.-.55*vT.y;
        if(vC.w>.5){ // [ref 105.3 s] the boss cuts with something like glass: pale folds you can see the sea through
          float fold=smoothstep(.44,.60,texture2D(tNoise,vec2(vU.x*.9+vU.y*.5+vT.z,vU.y*.9-vU.x*.3)).r), vein=smoothstep(.88,.98,1.-abs(2.*texture2D(tNoise,vec2(vU.x*1.4+vT.z*4.,vU.y*1.1+vU.x*.6)).r-1.)); float keep=al; al=keep*(.36+.36*fold+.34*vein+.30*rim); c=k*(.32+.44*fold+.55*vein+.42*rim); }
        if(vC.w>2.5){ // [ref 70 s] like the skin of water where it breaks over a stone: a bright torn edge, and hardly anything behind it
          float slow=texture2D(tNoise,vec2(vU.x*.55+vT.z,.31)).r, quick=texture2D(tNoise,vec2(vU.x*2.1+vT.z*2.,.67)).r, edge=.15+(slow-.5)*.85+(quick-.5)*.34, d=vU.y-max(edge,.02), into=step(0.,d); float line=smoothstep(.026,.004,abs(d))*(.40+1.7*quick), glow=into*smoothstep(.20,.0,d), second=smoothstep(.018,.004,abs(d-.10-.12*slow))*smoothstep(.45,.62,quick);
          float run=smoothstep(.46,.72,texture2D(tNoise,vec2(vU.x*.42+vT.z*3.,vU.y*1.9)).r), body=into*smoothstep(.95,.30,vU.y)*(.08+.20*run)+glow*.12; float ends=smoothstep(.0,.06,vU.x)*smoothstep(1.,.90,vU.x), left=smoothstep(vT.y*1.3-.12,vT.y*1.3,quick*.55+slow*.45+.02)*step(.0001,1.-vT.y);
          al=body*ends*left; gl_FragColor=vec4(k*(al*1.1+(line*.85+second*.30+glow*.10)*ends*left*(1.-.6*vT.y)),al); return; }
        if(vC.w>1.5){ // [ref 135.15 s] the tails leave a thin red glaze, eaten into from inside, under a few loose bright threads
          float big=texture2D(tNoise,vec2(vU.x*1.5+vT.z,vU.y*.34+vT.z*2.)).r, q=texture2D(tNoise,vec2(vU.x*5.5+vT.z*3.,vU.y*1.3)).a, eat=smoothstep(.30,1.05,vU.y)*.62+vT.y*1.15; float body=smoothstep(eat-.05,eat+.05,big*.72+q*.28)*smoothstep(1.,.93,vU.y)*smoothstep(.0,.10,vU.y+(q-.5)*.16); float th=0.;
          for(int i=0;i<3;i++){ float f=float(i), w=texture2D(tNoise,vec2(vU.x*2.2+f*.37+vT.z,f*.21)).r-.5, v=texture2D(tNoise,vec2(vU.x*4.3+f*.31,f*.43+vT.z)).r-.5; th+=smoothstep(.014,.003,abs(vU.y-.035-f*.034-w*.17-v*.10))*smoothstep(.44,.58,texture2D(tNoise,vec2(vU.x*2.6+f*.53+vT.z*2.,.3+f*.17)).r)*(1.-.22*f); }
          th*=smoothstep(1.,.55,vT.y); al=max(body*(.24+.22*big)*(1.-vT.y*.6),0.); c=k*(.34+.20*streak); gl_FragColor=vec4(c*al+vec3(1.25,.42,.46)*th,al); return; }
        gl_FragColor=vec4(c*al,al); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.visible = false; this.mesh.name = 'slashes';
  }
  /** `at` is followed while the crescent opens. A negative span sweeps from right to left. */
  add(at: THREE.Vector3, yaw: number, radius: number, span: number, roll: number, col: THREE.Color, y = 1.1, glass = 0) {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((a, b) => (a.t > b.t ? a : b)); s.on = true; s.src = at; s.at.copy(at); s.yaw = yaw; s.r = radius; s.w = radius * (glass ? 0.34 : 0.26); s.glass = glass; s.span = span; s.roll = roll; s.col.copy(col); s.y = y; s.seed = rng.next(); s.t = s.ride = 0; return s;
  }
  /** [ours] A crescent that is let go and flies: it hangs together for `secs` and goes wherever `at` goes. */
  ride(at: THREE.Vector3, yaw: number, radius: number, span: number, roll: number, col: THREE.Color, y: number, secs: number) { const s = this.add(at, yaw, radius, span, roll, col, y); s.ride = Math.max(0, secs - SWEEP); s.w = radius * 0.42; }
  /** [ref 70 s] What a full breath leaves in the air after the hero's sweep. `at` is followed while it opens. */
  crest(at: THREE.Vector3, yaw: number, radius: number, span: number, y: number, col: THREE.Color) { this.add(at, yaw, radius, span, 0, col, y, 3); const s = this.s.find((q) => q.on && q.t === 0 && q.glass === 3); if (s) { s.w = radius * 0.55; s.r = radius + 0.15 * s.w; } /* the bright edge lies that far in, on average */ }
  /** [ref 135.1 to 135.7 s] The beast's tails, close to the ground and most of the way round. */
  sweep(at: THREE.Vector3, yaw: number, radius: number, span: number, col: THREE.Color) { this.add(at, yaw, radius, span, 0, col, 0.5, 2); const s = this.s.find((q) => q.on && q.t === 0 && q.glass === 2); if (s) s.w = radius - BEAST.sweep.inner; }
  update(dt: number) {
    let n = 0; const P = this.a[0]!.array as Float32Array, S = this.a[1]!.array as Float32Array, T = this.a[2]!.array as Float32Array, C = this.a[3]!.array as Float32Array;
    for (const s of this.s) {
      if (!s.on) continue; const hold = s.ride || (s.glass === 3 ? CREST.hang : s.glass === 2 ? BEAST.sweep.hold : HOLD), tear = s.glass === 3 ? CREST.tear : s.glass === 2 ? BEAST.sweep.tear : TEAR; s.t += dt; if (s.t > SWEEP + hold + tear) { s.on = false; s.src = null; continue; } if (s.src) { s.at.copy(s.src); if (s.t > SWEEP + s.ride) s.src = null; }
      const k = clamp(s.t / SWEEP); const o = n * 4, c = n++ * 3; P[o] = s.at.x; P[o + 1] = s.at.y + s.y; P[o + 2] = s.at.z; P[o + 3] = s.yaw; S[o] = s.r; S[o + 1] = s.w; S[o + 2] = s.roll; S[o + 3] = s.span; T[c] = k * (2 - k); T[c + 1] = clamp((s.t - SWEEP - hold) / tear); T[c + 2] = s.seed; C[o] = s.col.r; C[o + 1] = s.col.g; C[o + 2] = s.col.b; C[o + 3] = s.glass;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) b.needsUpdate = true;
  }
  clear() { for (const s of this.s) { s.on = false; s.src = null; } this.g.instanceCount = 0; this.mesh.visible = false; }
}
