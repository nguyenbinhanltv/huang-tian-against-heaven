import * as THREE from 'three';
import type { Fx } from '../fx';
import { LESSON, TENTH, VOW } from '../tuning';
import { TAU, clamp, damp, hyp, type Disposer } from '../util';
import type { Decal } from '../vfx/decals';
import type { Shared } from './surface';

const N = 9, ALL = N + 1, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), WARM = new THREE.Color('#ffa24a'), SHADE = new THREE.Color(0, 0, 0);
/** Which way the moon stands, and how fast they make for it once they are let go: seen from the platform they all draw together there. */
export const MOON = { x: 0.045, y: 0.205 }; const AWAY = 0.34;
/** Paper drawn over a hoop, as radius and height, from the mouth to the crown. */
const PAPER = [[0.155, 0], [0.185, 0.03], [0.262, 0.2], [0.292, 0.38], [0.286, 0.5], [0.225, 0.62], [0.1, 0.685], [0, 0.7]] as const;

/** [ours] Nine sky lanterns in an arc behind the platform. They stand dark on the stone until somebody lights them; then they hang in the air and throw a warm pool on the ground. Let go, they climb out of sight together. A tenth, larger, is not set out with them: it comes to the hero and stays at his shoulder. One draw for them all, and none while nobody practises. */
export class Lanterns {
  readonly mesh: THREE.InstancedMesh; /** How brightly each burns, 0 to 1. */ private glow: THREE.InstancedBufferAttribute; private want = new Float32Array(ALL); /** Paper weighs nothing: how far each has been pushed aside. */ private off = new Float32Array(N * 2); private pools: (Decal | null)[] = Array.from({ length: ALL }, () => null); /** Where the tenth is, and for how long it has been with him. */ private at = new THREE.Vector3(); private since = 0; private t = 0; /** Seconds since they were let go, or -1. */ private gone = -1; /** Only the tenth is there. */ private solo = false; /** It lies where it went out, and how much of it is still there. */ private still = false; private whole = 1;
  constructor(shared: Shared, res: Disposer) {
    const g = res.add(new THREE.LatheGeometry(PAPER.map(([r, y]) => new THREE.Vector2(r, y)), 14)); this.glow = new THREE.InstancedBufferAttribute(new Float32Array(ALL), 1); this.glow.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aGlow', this.glow);
    const m = res.add(new THREE.MeshLambertMaterial({ color: '#c9b79a', side: THREE.DoubleSide }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=aGlow; vAt=vec3(uv.x,position.y/.7,float(gl_InstanceID));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNoise; uniform float uTime; varying float vGlow; varying vec3 vAt;')
        // Eight ribs of split bamboo, a hoop at the mouth, and the grain of the paper.
        .replace('#include <color_fragment>', `#include <color_fragment>
          float rib=smoothstep(.10,.02,abs(fract(vAt.x*8.+.5)-.5)), hoop=smoothstep(.075,.03,vAt.y), grain=texture2D(tNoise,vec2(vAt.x*1.7+vAt.z*.37,vAt.y*.6)).r; float bar=max(rib*.75,hoop); diffuseColor.rgb*=mix(.72+.5*grain,.22,bar)*mix(.55,1.,min(1.,vGlow));`)
        // The flame stands low in it: brightest at the mouth, red at the crown, and it never burns quite still. The tenth has more of it, and shows how little is left by its colour as well.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float flick=.86+.28*(texture2D(tNoise,vec2(uTime*.35+vAt.z*.21,vAt.z*.13)).r-.5)*2., low=1.-vAt.y; vec3 fire=mix(vec3(.62,.10,.02),vec3(1.5,.60,.15),smoothstep(.1,1.,low+.25*grain)); if(vAt.z>8.5) fire*=1.7*vec3(1.,mix(.34,1.,vGlow),mix(.12,1.,vGlow)); totalEmissiveRadiance+=fire*vGlow*flick*mix(1.,.28,bar)*(gl_FrontFacing?1.:1.7);`);
    };
    m.customProgramCacheKey = () => 'lantern'; this.mesh = new THREE.InstancedMesh(g, m, ALL); this.mesh.count = N; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'lanterns'; res.add(this.mesh);
  }
  /** Where the nth hangs, on the ground. */
  spot(i: number, out: THREE.Vector3) { if (i === N) return out.copy(this.at).setY(0); const a = ((i - (N - 1) / 2) / (N - 1)) * LESSON.arc, r = LESSON.ring + (i % 2 ? 0.6 : 0); return out.set(Math.sin(a) * r + this.off[i * 2]!, 0, 0.7 - Math.cos(a) * r + this.off[i * 2 + 1]!); }
  /** Set them out; `lit` of them burn already. */
  stand(lit: (i: number) => boolean) { this.gone = -1; this.solo = false; this.mesh.visible = true; this.off.fill(0); this.call(false); for (let i = 0; i < N; i++) { this.want[i] = lit(i) ? 1 : 0; this.glow.setX(i, this.want[i]!); } this.place(); }
  light(i: number) { this.want[i] = 1; }
  /** One of them blazes up for a moment. */
  flare(i: number) { this.glow.setX(i, 2.1); }
  /** The tenth comes down to him out of the dark, or is not there. */
  call(on: boolean, x = 0, z = 0) { this.mesh.count = on ? ALL : N; this.since = 0; this.at.set(x, 7.5, z - 11); this.want[N] = on ? 1 : 0; this.glow.setX(N, this.want[N]!); const d = this.pools[N]; if (!on && d) { d.alive = d.hold = false; this.pools[N] = null; } this.place(); }
  /** The tenth by itself: it goes with him. */
  alone(by: THREE.Vector3) { this.strike(); this.solo = true; this.still = false; this.whole = 1; this.mesh.visible = true; this.call(true, by.x, by.z); }
  /** He is somewhere else all at once, and it with him. */
  join(by: THREE.Vector3) { this.since = 9; this.at.set(by.x + TENTH.side, 0.03 + this.high * Math.sqrt(this.glow.getX(N)), by.z + TENTH.back); this.place(); }
  /** Out for good: it stays behind on the ground and crumbles away, from 1 to 0. */
  rest(k: number) { this.still = true; this.whole = k; }
  /** On a climb it is smaller and hangs lower, so as not to hide anybody. */
  private get high() { return this.solo ? VOW.high : TENTH.high; }
  /** Where the flame of the tenth is. */
  wick(out: THREE.Vector3) { return out.copy(this.at).setY(this.at.y + 0.3); }
  /** How high its flame stands, 0 to 1. The lower, the nearer it hangs to the ground. */
  burn(k: number) { this.want[N] = k; }
  /** Let go of them all. */
  loose() { this.gone = 0; }
  get up() { return this.gone >= 0; }
  /** `by` pushes them aside where he walks. */
  update(dt: number, fx: Fx, by: THREE.Vector3) {
    if (!this.mesh.visible) return; const n = this.mesh.count, first = this.solo ? N : 0; this.t += dt; for (let i = first; i < N; i++) { this.spot(i, P); const x = P.x - by.x, z = P.z - by.z, d = hyp(x, z), k = i * 2; if (d < 0.8) { const q = ((0.8 - d) / Math.max(d, 0.05)) * Math.min(1, dt * 14); this.off[k]! += x * q; this.off[k + 1]! += z * q; } else if (d > 1.1) { this.off[k] = damp(this.off[k]!, 0, 0.8, dt); this.off[k + 1] = damp(this.off[k + 1]!, 0, 0.8, dt); } }
    if (this.gone >= 0) this.gone += dt; else if (n > N) { const a = this.at, k = Math.min(4.5, 0.9 + 1.4 * (this.since += dt)), lies = this.solo && this.still; a.set(lies ? a.x : damp(a.x, by.x + TENTH.side, k, dt), damp(a.y, 0.03 + this.high * Math.sqrt(this.glow.getX(N)), k, dt), lies ? a.z : damp(a.z, by.z + TENTH.back, k, dt)); } for (let i = 0; i < n; i++) this.glow.setX(i, damp(this.glow.getX(i), this.want[i]!, 2.6, dt)); this.glow.needsUpdate = true; this.place(); if (this.gone > LESSON.rise) { this.strike(); return; }
    for (let i = first; i < n; i++) { // under a dark one lies its own shadow, under a lit one its light
      const g = this.glow.getX(i), high = this.lift(i); this.spot(i, P); const d = (this.pools[i] ??= fx.decals.add('pool', P.x, P.z, 1, SHADE, 1, { hold: true, rot: 0, y: 0.1 })); d.t = 0.5; d.x = P.x; d.z = P.z; if (i === N) { d.x -= TENTH.side * 0.6; d.z -= TENTH.back * 0.6; } d.sx = d.sz = i === N ? 0.6 + 2.5 * g : 0.55 + 1.5 * g + 0.25 * high; d.color.copy(WARM).multiplyScalar((this.solo ? VOW.pool : i === N ? 0.75 : 0.55) * g); d.alpha = clamp(0.95 - Math.max(0, high - 1.5) * 0.16) * (0.94 + 0.06 * Math.sin(this.t * 7 + i * 2.3)) * (this.solo ? this.whole : 1);
    }
  }
  /** Seconds the nth has been climbing. */
  private climb(i: number) { return Math.max(0, this.gone - (i % 3) * 0.25 - Math.abs(i - 4) * 0.12); }
  private lift(i: number) { const g = Math.min(1, this.glow.getX(i)), s = this.climb(i), sway = 0.16 * Math.sin(this.t * 0.9 + i * 1.7); return (i === N ? this.at.y + sway * 0.5 * g : 0.03 + g * g * (3 - 2 * g) * (1.15 + sway)) + 0.5 * s + AWAY * MOON.y * s * s; }
  private place() { for (let i = 0; i < this.mesh.count; i++) { const g = this.glow.getX(i), y = this.lift(i); this.spot(i, P).setY(y); const s = this.climb(i), q = AWAY * s * s; P.x += Math.sin(this.t * 0.5 + i) * 0.07 * g + q * MOON.x + 0.1 * s * Math.sin(i * 2.1); P.z -= q; E.set(Math.sin(this.t * 0.8 + i * 1.3) * 0.06 * g, (i / N) * TAU + this.t * 0.12 * g, Math.cos(this.t * 0.7 + i * 0.9) * 0.06 * g); this.mesh.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), S.setScalar(this.solo ? (i === N ? VOW.size * this.whole : 0) : i === N ? 1.45 : 1.12))); } this.mesh.instanceMatrix.needsUpdate = true; }
  /** Take them all away. */
  strike() { this.mesh.visible = this.solo = false; this.gone = -1; for (const [i, d] of this.pools.entries()) if (d) { d.alive = d.hold = false; this.pools[i] = null; } }
}
