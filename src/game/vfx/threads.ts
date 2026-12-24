import * as THREE from 'three';
import { clamp, rng, smooth, type Disposer } from '../util';

const MAX = 120, SEG = 40;
/** One ribbon, set anew every frame by its own `step`. Straight from `a` to `b`; or, with a radius, part of a turn round `a` with `b` for an axis. */
export interface Ribbon {
  a: THREE.Vector3; b: THREE.Vector3; /** Half its width, in metres. */ w: number; /** Colour of the light it gives, or of the thread itself where it is solid. */ c: THREE.Color; /** 0 adds light, 1 covers what lies behind. */ solid: number; k: number;
  /** The stretch of it that is there, 0 to 1. */ from: number; to: number; /** How gently its ends fade, as a share of its length. */ soft: number; /** 1 runs out to a point at the far end. */ point: number;
  /** How far a straight one strays from its line, in metres; how fast it trembles. */ stray: number; shiver: number; /** Metres by which it counts as nearer to the camera than it is, so that a body does not hide it. */ near: number; /** How much of it is worn away. */ wear: number; /** How uneven it is, in shade and in its turns: 1 for thread, 0 for clean light. */ rough: number;
  radius: number; /** Angle it covers, where that begins, and how far its two ends part along the axis. */ sweep: number; turn: number; part: number; seed: number;
}
interface Slot extends Ribbon { on: boolean; t: number; life: number; step: (r: Ribbon, t: number) => void }

/** Threads, loops and shafts of light: thin things drawn in one go. [ref c3yhmKDMYcw 75.2 to 76.3 s] the red threads of a blow that should have killed; [37.47 to 37.73 s] a spear's light and its loops. */
export class Threads {
  mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private a: Float32Array[] = []; private at: THREE.InstancedBufferAttribute[] = []; private u = { tNoise: { value: null as THREE.Texture | null }, uTime: { value: 0 } };
  private s: Slot[] = Array.from({ length: MAX }, () => ({ on: false, t: 0, life: 1, step: () => {}, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Color(), w: 0.05, solid: 1, k: 1, from: 0, to: 1, soft: 0.05, point: 0, stray: 0, shiver: 0, wear: 0, radius: 0, sweep: 0, turn: 0, part: 0, near: 0, rough: 1, seed: 0 }));
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const g = (this.g = res.add(new THREE.InstancedBufferGeometry())), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    for (const k of ['iA', 'iB', 'iC', 'iD', 'iE', 'iF']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); this.at.push(b); this.a.push(b.array as Float32Array); } g.instanceCount = 0;
    const m = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u, // light and thread in one pass
      vertexShader: `attribute vec4 iA,iB,iC,iD,iE,iF; uniform sampler2D tNoise; uniform float uTime; varying vec4 vC,vU,vS; // iA start, half width. iB end or axis, radius. iC colour, solid. iD from to soft point. iE stray shiver | sweep turn, wear, part. iF seed strength nearer rough
        vec3 at(float t){ vec3 d=normalize(iB.w>0. ? iB.xyz : iB.xyz-iA.xyz), u=normalize(cross(d,abs(d.y)<.9 ? vec3(0.,1.,0.) : vec3(0.,0.,1.))), v=cross(u,d);
          if(iB.w>0.){ float a=iE.y+iE.x*(t-.5); return iA.xyz+(u*cos(a)+v*sin(a))*iB.w*(1.+iF.w*(.10*sin(a*2.3+iF.x*40.)+.05*sin(a*7.+iF.x*90.)))+d*iE.w*abs(t-.5)*2.; }
          float s=iF.x*17.+uTime*iE.y; vec2 n=vec2(texture2D(tNoise,vec2(t*.45+iF.x*5.,s*.07)).r,texture2D(tNoise,vec2(iF.x*3.+s*.05,t*.45)).r)-.5, f=vec2(texture2D(tNoise,vec2(t*1.6+iF.x,s*.11)).a,texture2D(tNoise,vec2(iF.x*9.,t*1.6+s*.13)).a)-.5; return mix(iA.xyz,iB.xyz,t)+(u*(n.x*2.4+f.x*.5)+v*(n.y*2.4+f.y*.5))*iE.x*sin(3.1416*min(1.,t*1.5)); }
        void main(){ float t=mix(iD.x,iD.y,position.x); vec4 a=viewMatrix*vec4(at(t),1.), b=viewMatrix*vec4(at(t+.012),1.); vec2 q=b.xy-a.xy; q=normalize(vec2(-q.y,q.x)+1e-6);
          float w=iA.w*mix(1.,pow(max(0.,1.-t),.75)*smoothstep(-.02,.10,t),iD.w); if(iB.w>0.) w*=pow(max(0.,sin(3.1416*clamp(position.x,0.,1.))),.55); a.xy+=q*w*position.y; gl_Position=projectionMatrix*a; vec4 n=projectionMatrix*vec4(a.xy,min(a.z+iF.z,-.2),1.); gl_Position.z=n.z/n.w*gl_Position.w;
          vC=iC; vU=vec4(t,position.y,position.x,iF.y); vS=vec4(iD.z,iE.z,iF.x,iF.w); }`,
      fragmentShader: `uniform sampler2D tNoise; varying vec4 vC,vU,vS;
        void main(){ float cl=step(vS.w,.01), cap=1.-min(min(vU.z,1.-vU.z)/(vS.x+.001),1.), e=mix(1.-abs(vU.y),1.-length(vec2(vU.y,cap)),cl), n=texture2D(tNoise,vec2(vU.x*1.7+vS.z*7.,vU.y*.16+vS.z*3.)).r, h=texture2D(tNoise,vec2(vU.x*2.6+vS.z*5.,vU.y*.07+vS.z)).a;
          float al=smoothstep(0.,mix(.75,.5,vC.a),e)*mix(smoothstep(0.,vS.x+.001,vU.z)*smoothstep(0.,vS.x+.001,1.-vU.z),1.,cl); al*=smoothstep(vS.y*1.2-.12,vS.y*1.2+.05,h*.7+n*.4+.02); al*=vU.w;
          vec3 c=vC.rgb*mix(vec3(1.),vec3(1.,.72,.40),cl*smoothstep(.45,.05,e))*mix(1.,(.62+.95*smoothstep(.40,.66,n))*mix(.30,1.,smoothstep(.0,.9,e)),vC.a*vS.w); gl_FragColor=vec4(c*al,al*vC.a); }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 23; this.mesh.name = 'threads';
  }
  get count() { return this.g.instanceCount; }
  /** A ribbon that lives `life` seconds (or until its `k` is negative) and is shaped by `step` at every age. */
  add(life: number, step: (r: Ribbon, t: number) => void): Ribbon {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((x, y) => (x.t / x.life > y.t / y.life ? x : y)); s.on = true; s.t = 0; s.life = life; s.step = step; s.k = 1; s.from = 0; s.to = 1; s.soft = 0.05; s.solid = 1; s.w = 0.05; s.point = s.stray = s.shiver = s.wear = s.radius = s.sweep = s.turn = s.part = s.near = 0; s.rough = 1; s.seed = rng.next(); step(s, 0); return s;
  }
  /** [ref 75.2 to 76.2 s] Five threads stand between the wound and the sky, fanned out from the one that bears him, over a knot of red that stays where the blow fell. `yaw` is the camera's. */
  snare(p: THREE.Vector3, yaw: number) {
    const o = p.clone().setY(p.y + 0.95), cx = Math.cos(yaw), cz = -Math.sin(yaw), up = 13; // lean from the vertical, half width, where it can first be seen, when it goes
    for (const [deg, w, low, gone] of [[-16.8, 0.050, 0.115, 0.72], [-1.8, 0.088, 0, 1.06], [-5.4, 0.070, 0.10, 0.85], [12, 0.046, 0.12, 0.7], [23.6, 0.048, 0.125, 0.75]] as const) {
      const a = (deg * Math.PI) / 180; this.add(gone, (r, t) => { const s = Math.sin(a) * up; r.a.copy(o); r.b.set(o.x + s * cx, o.y + Math.cos(a) * up, o.z + s * cz); r.c.setRGB(0.155, 0.010, 0.020); r.w = w * (1.15 - 0.45 * smooth(0.1, gone, t)); r.to = 1; r.near = low ? 0 : 0.7; r.from = low + (low ? 0 : 0.3 * smooth(0.78, gone, t)); r.soft = 0.05; r.solid = 0.95; r.k = 1 - smooth(gone * 0.45, gone, t) * 0.96; r.stray = 0.22; });
    }
    { const x = rng.range(-0.05, 0.05); this.add(1.15, (r, t) => { r.a.set(o.x + (x - 0.62) * cx, o.y - 0.25, o.z + (x - 0.62) * cz); r.b.set(o.x + (x + 0.62) * cx, o.y - 0.25, o.z + (x + 0.62) * cz); r.w = 0.66; r.c.setRGB(0.075, 0.003, 0.010); r.solid = 0.9; r.soft = 0.42; r.near = 0.8; r.wear = 0.12 + 0.7 * smooth(0.45, 1.1, t); r.k = 0.8 * (1 - smooth(0.7, 1.15, t)); }); } // a red dusk in the middle of it
    for (let i = 0; i < 38; i++) { // the knot
      const ax = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(), r0 = 0.12 + 0.52 * Math.sqrt(rng.next()), t0 = rng.range(0, 6.28), v = rng.range(-5, 5), sw = rng.range(2.2, 4.6), hot = rng.next() < 0.36, end = rng.range(0.85, 1.25), lean = rng.range(-0.25, 0.25);
      this.add(end, (r, t) => { r.a.copy(o).setY(o.y - 0.25); r.b.copy(ax); r.radius = r0 * (0.55 + 0.45 * clamp(t / 0.07)) * (1 + 0.12 * t); r.sweep = sw; r.turn = t0 + v * t * Math.exp(-1.6 * t); r.w = hot ? 0.017 : 0.042; if (hot) r.c.setRGB(0.85, 0.10, 0.13); else r.c.setRGB(0.17, 0.008, 0.018); r.solid = hot ? 0.7 : 0.95; r.soft = 0.25; r.part = lean; r.near = 0.9; r.wear = 0.34 + smooth(0.45, end, t) * 0.6; r.k = 1 - smooth(end * 0.7, end, t); });
    }
  }
  /** [ref X-ExsgwHKQ8 74.7 to 75.6 s] What a flight of swords throws up where it strikes: white hairs of light, outward and up, that let go from the root. `x` and `y` are the camera's right and up. */
  spray(c: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, n: number, len: number) {
    for (let i = 0; i < n; i++) { const a = rng.sign() * Math.pow(rng.next(), 1.3) * 2, l = len * rng.range(0.5, 1), end = rng.range(0.2, 0.34), w = rng.range(0.011, 0.024), o = c.clone(), e = c.clone().addScaledVector(x, Math.sin(a) * l).addScaledVector(y, Math.cos(a) * l); this.add(end, (r, t) => { r.a.copy(o); r.b.copy(e); r.w = w; r.c.setRGB(1.15, 1.12, 1.6); r.solid = 0; r.rough = 0.02; r.soft = 0.12; r.near = 0.7; r.stray = 0.16; r.to = smooth(0, 0.07, t); r.from = Math.min(r.to, 0.1 + 0.86 * smooth(0.04, end, t)); r.k = 1 - smooth(end * 0.6, end, t); }); }
  }
  /** A hair-thin red line drawn right through `c`, `len` metres to either side, at `ang` in the picture. */
  slit(c: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, ang: number, len: number) { const u = x.clone().multiplyScalar(Math.cos(ang)).addScaledVector(y, Math.sin(ang)), o = c.clone(); this.add(0.32, (r, t) => { const l = len * smooth(0, 0.05, t); r.a.copy(o).addScaledVector(u, -l); r.b.copy(o).addScaledVector(u, l); r.w = 0.045; r.c.setRGB(3.4, 0.05, 0.04); r.solid = 0; r.rough = 0.02; r.soft = 0.3; r.near = 0.9; r.k = 1 - smooth(0.12, 0.32, t); }); }
  /** [ref c3yhmKDMYcw 37.47 to 37.73 s] A long thrust from `p`, `len` metres along `f`: a blaze as wide as a man is tall, in it the tapered shaft with ink about its root, a white loop and a gold one that fly back along it over whoever thrust, and a row of glints behind him. `eye` is where the camera stands. */
  lance(p: THREE.Vector3, f: THREE.Vector3, len: number, eye: THREE.Vector3) {
    const o = p.clone().setY(p.y + 1.15), u = f.clone(), v = new THREE.Vector3(u.z, 0, -u.x), run = (r: Ribbon, from: number, to: number, off = 0, up = 0) => { r.a.copy(o).addScaledVector(u, from).addScaledVector(v, off); r.b.copy(o).addScaledVector(u, to).addScaledVector(v, off); r.a.y += up; r.b.y += up; };
    this.add(0.07, (r, t) => { run(r, -1, len + 0.8); r.w = 1.45; r.c.setRGB(0.86, 0.74, 0.5); r.solid = 0.92; r.rough = 0; r.soft = 0.165; r.near = -0.35; r.k = 1 - smooth(0.028, 0.07, t); });
    this.add(0.21, (r, t) => { run(r, 0.4, len); r.w = 0.17 * (1 - 0.45 * smooth(0.08, 0.2, t)); r.point = 1; r.c.setRGB(0.86, 0.70, 0.66); r.solid = 0.85; r.rough = 0.5; r.soft = 0.01; r.near = 0.6; r.wear = 0.85 * smooth(0.1, 0.18, t); r.k = 1 - smooth(0.15, 0.21, t); });
    for (const s of [-1, 1]) this.add(0.17, (r, t) => { run(r, 0.3, len * 0.56, s * 0.15, s * 0.05); r.w = 0.1; r.point = 1; r.c.setRGB(0.004, 0.003, 0.006); r.solid = 1; r.soft = 0.06; r.stray = 0.13; r.near = 0.9; r.wear = 0.12 + 0.7 * smooth(0.09, 0.17, t); }); // ink about its root
    for (let i = 0; i < 7; i++) { const x = rng.range(0, 0.6), y = rng.range(-0.75, 0.6), l = rng.range(0.35, 0.8); this.add(0.06, (r) => { run(r, x - l, x + l, 0, y); r.w = 0.1; r.c.setRGB(0.004, 0.003, 0.006); r.solid = 1; r.soft = 0.2; r.stray = 0.24; r.near = 1; r.wear = 0.1; }); } // for two frames he is ink on light
    const c = eye.clone().sub(o).normalize(), s = u.dot(c), tip = Math.abs(s) < 0.5 ? (s < 0 ? -0.6 : 0.6) : 0, ax = u.clone().addScaledVector(c, tip).normalize(), e1 = new THREE.Vector3(-ax.z, 0, ax.x).normalize(), e2 = e1.clone().cross(ax), way = tip + s < 0 ? -1 : 1, back = Math.atan2(e2.dot(c) * way, e1.dot(c) * way); // never quite edge-on, and closed on the side of whoever thrust
    for (const [gold, at, r0, r1, w] of [[1, 0.88, 0.7, 3.1, 0.075], [0, 0.46, 0.5, 2.6, 0.045]] as const) {
      const t0 = back + rng.range(-0.3, 0.3); this.add(0.24, (r, t) => { const k = smooth(0.045, 0.115, t); r.a.copy(o).addScaledVector(u, len * (at + ((gold ? 0.25 : 0.34) - at) * k)); r.b.copy(ax); r.radius = r0 + (r1 - r0) * smooth(0.035, 0.125, t) + 2.4 * Math.max(0, t - 0.1); r.sweep = 5.3 - 0.9 * k; r.turn = t0 + 1.2 * t; r.part = 0.15 + 0.9 * k; r.w = w * (1 - 0.6 * smooth(0.12, 0.2, t)); if (gold) r.c.setRGB(0.72, 0.50, 0.055); else r.c.setRGB(0.72, 0.62, 0.60); r.solid = 0.6; r.rough = 0.3; r.soft = 0.14; r.near = 3.4; r.wear = 0.12 + 0.75 * smooth(0.13, 0.23, t); r.k = smooth(0.012, 0.03, t) * (1 - smooth(0.17, 0.24, t)); });
    }
    this.add(0.34, (r, t) => { run(r, -0.9, -0.9 - 5.6 * smooth(0.03, 0.14, t)); r.w = 0.05; r.c.setRGB(1.7, 1.6, 1.5); r.solid = 0; r.soft = 0.1; r.near = 0.6; r.wear = 0.42 + 0.4 * smooth(0.12, 0.34, t); r.k = smooth(0.04, 0.07, t) * (1 - smooth(0.2, 0.34, t)); }); // glints behind him
    for (const s of [-1.55, 1.7]) this.add(0.42, (r, t) => { run(r, -1.5 + 5 * t, len * 1.05 + 5 * t, s, -0.75); r.w = 0.24; r.c.setRGB(0.16, 0.148, 0.136); r.solid = 0.4; r.soft = 0.35; r.stray = 0.12; r.near = 0.5; r.wear = 0.2; r.k = 0.36 * smooth(0.04, 0.09, t) * (1 - smooth(0.14, 0.42, t)); }); // dust drawn along
    for (let i = 0; i < 8; i++) { const a = rng.range(-1.6, len * 0.35), l = rng.range(1, 2.4), off = rng.range(-1.5, 1.5), y = rng.range(-0.7, 0.9), gold = i % 3 === 0, t0 = rng.range(0.05, 0.11), end = rng.range(0.24, 0.34); this.add(end, (r, t) => { run(r, a, a + l, off, y); r.b.addScaledVector(v, off * 0.5); r.w = 0.018; if (gold) r.c.setRGB(0.5, 0.36, 0.08); else r.c.setRGB(0.52, 0.47, 0.44); r.solid = 0.5; r.soft = 0.2; r.stray = 0.42; r.near = 1.4; r.wear = 0.15 + 0.6 * smooth(0.16, end, t); r.k = 0.8 * smooth(t0, t0 + 0.03, t) * (1 - smooth(end * 0.6, end, t)); }); } // and what is left of the loops
  }
  /** [ref UeINBNgiOGY 32.07 to 32.7 s] Blade on blade: a flat lens of light that swells for as long as time stands still; as it lets go a spiked star, hairs of light thrown out level to both sides and a pale ring over the ground; last, a few red sparks where they met. `x` and `y` are the camera's right and up, `wall` the time that does not stop. */
  clash(c: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, hold: number, wall: () => number) {
    const o = c.clone(), t0 = wall(), tilt = rng.range(0.03, 0.1) * rng.sign(), run = (r: Ribbon, a: number, from: number, to: number) => { const u = Math.cos(a), v = Math.sin(a); r.a.copy(o).addScaledVector(x, u * from).addScaledVector(y, v * from); r.b.copy(o).addScaledVector(x, u * to).addScaledVector(y, v * to); r.solid = 0; r.rough = 0; r.near = 1.2; }, live = (end: number, f: (r: Ribbon, t: number) => void) => this.add(9, (r) => { const t = wall() - t0; f(r, t); if (t >= end) r.k = -1; });
    for (const s of [-1, 1]) live(hold + 0.2, (r, t) => { const l = 0.92 - 0.06 * smooth(0, hold, t) + 0.78 * smooth(hold, hold + 0.16, t); run(r, tilt + s * 0.028, -l, l); r.w = 0.05 + 0.02 * smooth(0, hold, t) - 0.045 * smooth(hold, hold + 0.12, t); r.soft = 0.5; r.c.setRGB(3.4, 2.5, 1.35); r.k = 1 - smooth(hold + 0.05, hold + 0.2, t); });
    live(hold + 0.02, (r, t) => { const k = smooth(0, hold, t), l = 0.16 + 0.1 * k; run(r, tilt, -l, l); r.w = 0.08 + 0.09 * k; r.soft = 0.5; r.c.setRGB(3, 2.6, 1.9); });
    for (const [l, w, k] of [[1.15, 0.6, 0.3], [2.5, 1.6, 0.3]] as const) live(hold + 0.05, (r, t) => { const q = smooth(-0.03, hold, t); run(r, tilt * 0.5, -l * (0.55 + 0.45 * q), l * (0.55 + 0.45 * q)); r.w = w * (0.5 + 0.5 * q); r.soft = 0.5; r.near = 0.9; r.c.setRGB(1, 0.6, 0.32); r.k = k * q * (1 - smooth(hold, hold + 0.05, t)); }); // the glow about it
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI + rng.range(-0.08, 0.08), l = i % 2 ? 0.27 : 0.4; live(hold + 0.24, (r, t) => { const q = t - hold, m = l * smooth(0, 0.016, q) * (1 - 0.8 * smooth(0.08, 0.24, q)); run(r, a, -m, m); r.w = 0.026; r.soft = 0.5; r.c.setRGB(4, 3.5, 2.7); r.near = 1.4; r.k = q < 0 ? 0 : 1; }); }
    for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, a = tilt + rng.range(-0.05, 0.05) + (s > 0 ? rng.range(0, 0.1) : 0), v = rng.range(1.3, 3), l = rng.range(0.3, 1), end = rng.range(0.16, 0.3), w = rng.range(0.009, 0.017), off = rng.range(-0.1, 0.1); live(hold + end, (r, t) => { const q = t - hold, d = v * (1 - Math.exp(-Math.max(0, q) * 13)) + 0.1; run(r, a, s * Math.max(0.05, d - l * smooth(0, 0.05, q)), s * d); r.a.addScaledVector(y, off); r.b.addScaledVector(y, off); r.w = w; r.soft = 0.2; r.c.setRGB(1.9, 1.6, 1.15); r.k = q < 0 ? 0 : 1 - smooth(end * 0.55, end, q); }); }
    for (const turn of [0, Math.PI]) { const seed = rng.range(0, 6.28); live(hold + 0.26, (r, t) => { const q = t - hold; r.a.copy(o); r.a.y = 0.5; r.b.set(0, 1, 0); r.radius = 0.5 + 2.5 * smooth(0.09, 0.27, q); r.sweep = 4.2; r.turn = seed + turn; r.w = 0.1 + 0.1 * smooth(0.09, 0.26, q); r.soft = 0.2; r.solid = 0; r.rough = 0.15; r.wear = 0.12 + 0.3 * smooth(0.12, 0.26, q); r.near = 0.4; r.c.setRGB(0.3, 0.25, 0.17); r.k = 0.4 * smooth(0.09, 0.12, q) * (1 - smooth(0.17, 0.26, q)); }); }
    for (let i = 0; i < 11; i++) { const a = rng.range(0, 6.28), v = rng.range(0.22, 0.5), late = rng.range(0.27, 0.31); live(hold + 0.5, (r, t) => { const q = t - hold - late, d = v * (1 - Math.exp(-Math.max(0, q) * 16)); run(r, a, d * 0.45, d + 0.03); r.w = 0.014; r.soft = 0.2; r.c.setRGB(1.7, 0.42, 0.16); r.k = q < 0 ? 0 : 1 - smooth(0.06, 0.18, q); }); }
  }
  private hair: { left: number; beat: number; end: '' | 'snap' | 'mend'; t: number } | null = null;
  /** The one thread that is left, from the body at `p`, which it follows, up out of sight. It wears thin as his time runs out. */
  tie(p: THREE.Vector3, yaw: number) {
    const h = (this.hair = { left: 1, beat: 0, end: '', t: 0 } as NonNullable<typeof this.hair>), cx = Math.cos(yaw), cz = -Math.sin(yaw), hang = (r: Ribbon) => { r.a.copy(p); r.a.y += 1.02; r.b.set(p.x - 0.6 * cx, p.y + 14, p.z - 0.6 * cz); r.soft = 0.004; r.stray = 0.16; r.shiver = 1 + 5 * (1 - h.left); };
    this.add(1e6, (r, t) => {
      hang(r); r.w = (0.008 + 0.010 * h.left) * (1 + 0.35 * h.beat); r.c.setRGB(0.50 + 0.75 * h.beat, 0.022, 0.030); r.solid = 0.85; r.k = smooth(0.5, 1.2, t);
      if (h.end === 'mend') { const k = clamp(h.t / 0.38); r.to = 1 - 0.985 * k * k; r.w *= 1 + 1.4 * k; r.c.setRGB(1.9, 0.5 + 0.9 * k, 0.42 + 0.7 * k); if (k >= 1) r.k = -1; } // drawn back into him
      if (h.end === 'snap') { const k = clamp(h.t / 0.42); r.to = 0.075 * (1 - 0.8 * k); r.stray = 0.16 + 1.5 * k; r.shiver = 14; r.k = 1 - k; if (k >= 1) r.k = -1; } // the end that is left curls down on him
    });
    this.add(1e6, (r) => { hang(r); r.k = 0; if (h.end === 'mend') r.k = -1; if (h.end === 'snap') { const k = clamp(h.t / 0.5); r.from = 0.08 + 0.5 * k; r.w = 0.02; r.c.setRGB(1.5, 0.1, 0.11); r.solid = 0.55; r.stray = 0.16 + 2.4 * k; r.shiver = 16; r.k = k >= 1 ? -1 : 1 - k; } }); // and the other whips away
  }
  /** Every frame while it holds: how much of his time is left, and how bright the heart beats. */
  strain(left: number, beat: number) { if (this.hair) { this.hair.left = left; this.hair.beat = beat; } }
  /** It breaks, or is drawn in. */
  part(how: 'snap' | 'mend', p: THREE.Vector3) {
    if (!this.hair || this.hair.end) return; this.hair.end = how; if (how === 'mend') this.coil(p, 9);
  }
  /** Loose turns of thread close round a body and sink into it. */
  coil(p: THREE.Vector3, n: number) {
    const at = p.clone(); at.y += 0.95; for (let i = 0; i < n; i++) { const ax = new THREE.Vector3(rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)).normalize(), r0 = rng.range(0.9, 1.7), t0 = rng.range(0, 6.28), y = rng.range(-0.5, 0.7), late = rng.range(0, 0.12); this.add(0.55 + late, (r, t) => { const k = clamp((t - late) / 0.5); r.a.copy(at); r.a.y += y * (1 - k); r.b.copy(ax); r.radius = Math.max(0.02, r0 * (1 - k * k)); r.sweep = 2.6; r.turn = t0 + 7 * k; r.w = 0.026 * (1 - 0.5 * k); r.c.setRGB(1.1 + 0.9 * k, 0.12 + 0.75 * k, 0.12 + 0.6 * k); r.solid = 0.4; r.soft = 0.25; r.k = smooth(0, 0.25, k) * (1 - smooth(0.85, 1, k)); }); }
  }
  update(dt: number) {
    this.u.uTime.value += dt; if (this.hair?.end) this.hair.t += dt; let n = 0; const [A, B, C, D, E, F] = this.a as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    for (const s of this.s) {
      if (!s.on) continue; s.t += dt; if (s.t >= s.life) { s.on = false; continue; } s.step(s, s.t); if (s.k < 0) { s.on = false; continue; } if (s.k < 0.004 || s.to <= s.from) continue; const o = n++ * 4;
      A[o] = s.a.x; A[o + 1] = s.a.y; A[o + 2] = s.a.z; A[o + 3] = s.w; B[o] = s.b.x; B[o + 1] = s.b.y; B[o + 2] = s.b.z; B[o + 3] = s.radius; C[o] = s.c.r; C[o + 1] = s.c.g; C[o + 2] = s.c.b; C[o + 3] = s.solid; D[o] = s.from; D[o + 1] = s.to; D[o + 2] = s.soft; D[o + 3] = s.point;
      if (s.radius > 0) { E[o] = s.sweep; E[o + 1] = s.turn; } else { E[o] = s.stray; E[o + 1] = s.shiver; } E[o + 2] = s.wear; E[o + 3] = s.part; F[o] = s.seed; F[o + 1] = s.k; F[o + 2] = s.near; F[o + 3] = s.rough;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.at) b.needsUpdate = true;
  }
  clear() { for (const s of this.s) s.on = false; this.hair = null; this.g.instanceCount = 0; this.mesh.visible = false; }
}
