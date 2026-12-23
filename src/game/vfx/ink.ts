import * as THREE from 'three';
import { clamp, rng, type Disposer } from '../util';
import type { Shared } from '../world/surface';

const MAX = 30, RISE = 0.16, FADE = 0.95;
interface Sheet { on: boolean; x: number; z: number; w: number; h: number; seed: number; dark: number; lean: number; t: number; hold: number }

/** [ref 96.4 to 109 s] The sea stands up where the boss cuts it: tall sheets of grey spray and ink with ragged spires, which hang, then rot away to threads. */
export class Ink {
  mesh: THREE.Mesh; /** Chest of the boss and how much of the curtain clears in front of it. */ foe = new THREE.Vector4(0, -99, 0, 0); private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  private s: Sheet[] = Array.from({ length: MAX }, () => ({ on: false, x: 0, z: 0, w: 1, h: 1, seed: 0, dark: 0, lean: 0, t: 0, hold: 1 }));
  constructor(res: Disposer, shared: Shared) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    for (const n of ['iP', 'iS']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tNoise: shared.tNoise!, uTime: shared.uTime!, uMist: shared.uMist!, uHero: shared.uHero!, uFoe: { value: this.foe } },
      vertexShader: `attribute vec4 iP,iS; varying vec2 vU; varying vec4 vS; varying vec3 vW; // iP x z width height; iS grow rot seed dark (lean in its sign)
        void main(){ vU=position.xy; vS=vec4(iS.xyz,abs(iS.w)); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 w=vec3(iP.x,-.15,iP.y)+r*(position.x*iP.z+position.y*iP.w*.035*sign(iS.w))+vec3(0.,position.y*iP.w,0.); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uMist,uHero; uniform vec4 uFoe; varying vec2 vU; varying vec4 vS; varying vec3 vW;
        void main(){ float u=vU.x, v=vU.y, s=vS.z, warp=texture2D(tNoise,vec2(u*.5+s*3.,v*.5+s)).r-.45; float mass=texture2D(tNoise,vec2(u*.15+s,s*3.1)).r, sp=texture2D(tNoise,vec2(u*.13+s*5.+warp*.012,s*1.7+v*.01)).a, fine=texture2D(tNoise,vec2(u*.42+s*9.,s+v*.03)).a;
        float top=vS.x*(.46+.30*mass+.46*sp*sp+.20*fine*sp)*(1.-.30*u*u), k=top-v;
        vec2 q=vec2(u*.24+s*2.,v*.26+s*4.+uTime*.008)+warp*vec2(.05,.09); float blot=.68*texture2D(tNoise,q).r+.32*texture2D(tNoise,q*3.1).r, fib=.55*texture2D(tNoise,vec2(u*.55+s*7.+warp*.03,v*.05+uTime*.02+s)).r+.45*texture2D(tNoise,vec2(u*.30+s*4.+warp*.01,v*.025+uTime*.006)).a;
        float dark=clamp(smoothstep(.52,.28,blot)*.85+smoothstep(.54,.30,fib)*.85,0.,1.)*vS.w; float gone=vS.y*1.25;
        float thread=smoothstep(.60,.80,texture2D(tNoise,vec2(u*.30+s*6.,v*.42+s*2.)+warp*.10).g)*smoothstep(.25,.6,blot);
        float body=mix(smoothstep(0.,.55,k),smoothstep(0.,.09,k),.18+.55*dark); float al=body*(.56+.30*fib+.26*dark); al*=smoothstep(gone-.42,gone+.02,blot+.18*(fib-.5)+.02); al=max(al,smoothstep(0.,.2,k)*thread*.60*smoothstep(.0,.35,vS.y+.12)*smoothstep(1.,.45,vS.y));
        al*=smoothstep(1.,.35,abs(u))*smoothstep(.0,.20,v-.16*fine*fine)*(1.-smoothstep(.70,1.,vS.y));
        vec3 e=normalize(vW-cameraPosition), h=uHero-cameraPosition; float along=dot(h,e); al*=mix(1.,smoothstep(.5,2.3,length(h-e*along)),.80*step(distance(vW,cameraPosition),along+1.2)); // never hides the hero, and lets the boss show
        h=uFoe.xyz-cameraPosition; along=dot(h,e); al*=mix(1.,smoothstep(.4,2.0,length(h-e*along)),uFoe.w*step(distance(vW,cameraPosition),along+.8));
        float ink=clamp(dark+thread*.7,0.,1.); vec3 c=mix(uMist*(.39+.30*fib),vec3(.022,.020,.018),ink*.88); if(al<.004) discard; gl_FragColor=vec4(c*al,al); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.mesh.visible = false; this.mesh.name = 'ink';
  }
  private put(x: number, z: number, w: number, h: number, dark: number, delay: number, hold: number) {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((a, b) => (a.t > b.t ? a : b)); s.on = true; s.x = x; s.z = z; s.w = w; s.h = h; s.dark = dark; s.lean = rng.next() < 0.5 ? -1 : 1; s.seed = rng.next(); s.t = -delay; s.hold = hold;
  }
  /** A curtain that runs from `a` to `b`, raised in `sweep` seconds. */
  wall(a: THREE.Vector3, b: THREE.Vector3, h: number, sweep = 0.16) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.min(9, Math.max(4, Math.round(d / 1.9)));
    for (let i = 0; i < n; i++) { const f = i / (n - 1); this.put(a.x + (b.x - a.x) * f + rng.range(-0.4, 0.4), a.z + (b.z - a.z) * f + rng.range(-0.4, 0.4), rng.range(3.2, 4.8), h * rng.range(0.85, 1.3) * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, f + 0.15))), rng.range(0.45, 1), f * sweep, rng.range(0.55, 0.95)); }
  }
  /** Towers over a round of radius `r`, tallest at the back. */
  towers(p: THREE.Vector3, r: number, n: number, h: number) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rng.range(-0.25, 0.25), q = r * (0.45 + 0.55 * rng.next()), z = Math.sin(a) * q; this.put(p.x + Math.cos(a) * q * 1.35, p.z + z, rng.range(3, 5), h * (0.95 - (0.35 * z) / r) * rng.range(0.7, 1.2), rng.range(0.75, 1), rng.range(0, 0.12), rng.range(0.7, 1.15)); }
  }
  update(dt: number) {
    let n = 0; const P = this.a[0]!.array as Float32Array, S = this.a[1]!.array as Float32Array; if (this.s.some((q) => q.on)) this.s.sort((a, b) => a.z - b.z); // back to front
    for (const s of this.s) { if (!s.on) continue; s.t += dt; if (s.t > RISE + s.hold + FADE) { s.on = false; continue; } if (s.t <= 0) continue; const k = clamp(s.t / RISE), e = 1 - (1 - k) ** 3; P.set([s.x, s.z, s.w, s.h * (1 + 0.05 * s.t)], n * 4); S.set([e, clamp((s.t - RISE - s.hold) / FADE), s.seed, s.dark * s.lean], n * 4); n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) b.needsUpdate = true;
  }
  clear() { for (const s of this.s) s.on = false; this.g.instanceCount = 0; this.mesh.visible = false; }
}
