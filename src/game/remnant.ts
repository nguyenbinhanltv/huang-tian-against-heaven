import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { BLOW, REMNANT as R } from './tuning';
import { clamp, hyp, Rng, smooth, TAU } from './util';
import { sword } from './vfx/swords';

const UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), RAY = new THREE.Color(0.5, 0.44, 0.85);
/** Nowhere, on its way down, in the ground, on its way to somebody, on its way under. */
type St = '' | 'fall' | 'stuck' | 'fly' | 'sink';
interface Sword { st: St; t: number; wait: number; at: THREE.Vector3; /** Where it points. */ d: THREE.Vector3; size: number; to: Target | null; goal: THREE.Vector3; far: number; k: number }

/** [ours] When the three hundred swords of a formation have gone, a dozen of them are left in the ground round the place. The last cut of a weapon's chain calls the nearest four out of it and at the nearest foe, so that what the hands do goes on from what the spell did. One draw while any stands. */
export class Remnant {
  /** How many have been let go since the page was opened. */ flung = 0; private mesh: THREE.InstancedMesh; private glow: THREE.InstancedBufferAttribute; private all: Sword[] = []; private left = 0; private dice = new Rng(17); private power = 1;
  constructor(private g: Game) {
    const geo = g.res.add(sword()), glow = (this.glow = new THREE.InstancedBufferAttribute(new Float32Array(R.count), 1)); glow.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aGlow', glow);
    const mat = g.res.add(new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute float part,aGlow; varying vec3 vP; varying vec3 vS; void main(){ vec4 w=instanceMatrix*vec4(position*vec3(1.,1.+aGlow*.9*step(0.,position.y),1.),1.); vP=w.xyz; vS=vec3(part,position.y,aGlow); gl_Position=part>2.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP; varying vec3 vS; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; float l=max(0.,dot(n,normalize(vec3(-.45,.75,.48)))), h=pow(max(0.,dot(n,normalize(v+vec3(-.45,.75,.48)))),24.), blade=step(vS.x,.5);
        vec3 c=mix(vec3(.018,.020,.030)*(1.+3.*l)+vec3(.16,.12,.34),vec3(.045,.078,.135)+vec3(.19,.275,.38)*l+vec3(.75,.85,1.)*h,blade); c+=vec3(.16,.12,.48)*(1.-smoothstep(0.,.5,vS.y)); c=mix(c,vec3(.86,.84,1.36)*(.35+.9*clamp(vS.y/.88,0.,1.)),vS.z*blade); gl_FragColor=vec4(c,1.-.75*vS.z*blade); }` }));
    this.mesh = new THREE.InstancedMesh(geo, mat, R.count); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; this.mesh.name = 'remnant'; g.scene.add(this.mesh); g.res.add(this.mesh);
    for (let i = 0; i < R.count; i++) this.all.push({ st: '', t: 0, wait: 0, at: new THREE.Vector3(), d: new THREE.Vector3(), size: 1, to: null, goal: new THREE.Vector3(), far: 1, k: 0 });
  }
  /** How many stand ready. */
  get standing() { return this.all.reduce((n, s) => n + (s.st === 'stuck' ? 1 : 0), 0); }
  seed(n: number) { this.dice.seed((n ^ 0x51ab) >>> 0); }
  /** The formation is over. `power`: how strong the chain was that called it. */
  leave(at: THREE.Vector3, power: number) {
    const g = this.g, r = this.dice, turn = r.range(0, TAU); this.power = power; this.left = R.secs; for (const [i, s] of this.all.entries()) {
      const a = turn + ((i + r.range(-0.3, 0.3)) / R.count) * TAU, q = r.range(R.ring[0], R.ring[1]), b = r.range(0, TAU), lean = r.range(0.08, 0.34); P.set(at.x + Math.cos(a) * q, 0, at.z + Math.sin(a) * q); g.confine(P, 0.2);
      s.st = 'fall'; s.t = -r.range(0, R.spread); s.at.copy(P); s.d.set(Math.cos(b) * lean, -1, Math.sin(b) * lean).normalize(); s.size = R.size * r.range(0.9, 1.12); s.to = null; s.k = 0; }
  }
  /** The last cut of a chain: the nearest of them go for `t`, or for whoever is nearest to the hero. */
  fling(t: Target | null) {
    const g = this.g, p = g.player.pos, to = t && !t.thing && t.alive ? t : g.nearest(p, R.reach); if (!to) return 0; const near = this.all.filter((s) => s.st === 'stuck' && hyp(s.at.x - p.x, s.at.z - p.z) < R.gather).sort((a, b) => a.at.distanceToSquared(p) - b.at.distanceToSquared(p)).slice(0, R.per);
    for (const [i, s] of near.entries()) { s.st = 'fly'; s.t = -i * R.every; s.to = to; s.wait = 0; s.far = 0; this.flung++; g.fx.dust(s.at, 2, 0.6); } if (near.length) g.sound.play('loose', 1, near[0]!.at); return near.length;
  }
  update(dt: number) {
    if (dt <= 0 || !this.all.some((s) => s.st)) { if (this.mesh.visible && !this.all.some((s) => s.st)) this.mesh.visible = false; return; }
    const g = this.g; if (this.left > 0 && (this.left -= dt) <= 0) for (const s of this.all) if (s.st === 'stuck' || s.st === 'fall') { s.st = 'sink'; s.t = -this.dice.range(0, 0.5); }
    for (const [i, s] of this.all.entries()) { const was = s.t; if (s.st) s.t += dt; const high = R.sunk * s.size; let y = high, grow = s.st ? 1 : 0; Q.setFromUnitVectors(UP, s.d); P.copy(s.at);
      if (s.st === 'fall') { const k = clamp(s.t / R.fall); y = high + 7 * (1 - k); s.k = 1 - k; if (s.t < 0) grow = 0; if (was < R.fall && s.t >= R.fall) { s.st = 'stuck'; g.fx.dust(s.at, 2, 0.7); if (i % 3 === 0) g.sound.play('blade', 1, s.at); if (i % 2 === 0) g.fx.streaks.star(P.setY(0.3), 0.45, PAL.violetSoft, 0.16); P.copy(s.at); } }
      else if (s.st === 'stuck') s.k = Math.max(0, s.k - dt * 4); else if (s.st === 'sink') { const k = smooth(0, R.fade, s.t); y = high - 1.1 * k; if (s.t >= R.fade) { s.st = ''; grow = 0; } }
      else if (s.st === 'fly') { if (s.to && !s.to.alive) s.to = g.nearest(s.at, R.reach); if (s.to) s.goal.copy(s.to.pos).setY(Math.min(1.25, s.to.height * 0.55)); if (s.t < R.lift) { const k = clamp(s.t / R.lift); y = high + (1.35 - high) * k * k * (3 - 2 * k); D.copy(s.goal).setY(1.1).sub(P.setY(1.35)).normalize(); Q.slerp(QQ.setFromUnitVectors(UP, D), k); P.copy(s.at); s.k = k * 0.6; }
        else { if (!s.far) s.far = Math.max(0.6, hyp(s.goal.x - s.at.x, s.goal.z - s.at.z)); const k = clamp((s.t - R.lift) / (s.far / R.speed)); D.copy(s.goal).sub(P.copy(s.at).setY(1.35)); y = 1.35 + D.y * k; P.addScaledVector(D, k); D.normalize(); Q.setFromUnitVectors(UP, D); s.k = 1; if (k >= 1) { this.land(s, i); grow = 0; } } }
      P.setY(y); M.compose(P, Q, S.setScalar(Math.max(grow * s.size, 1e-5))); this.mesh.setMatrixAt(i, M); this.glow.setX(i, s.k); }
    this.mesh.instanceMatrix.needsUpdate = this.glow.needsUpdate = true; this.mesh.visible = true;
  }
  private land(s: Sword, i: number) {
    const g = this.g, t = s.to; s.st = ''; if (!t?.alive) return; D.set(t.pos.x - s.at.x, 0, t.pos.z - s.at.z).normalize(); g.fx.streaks.star(P.copy(s.goal), 0.8, RAY, 0.14); g.fx.parts.emit({ n: 6, at: s.goal, dir: D, cone: 0.9, speed: [3, 9], size: [0.03, 0.08], life: [0.15, 0.4], color: PAL.white, color2: PAL.violetSoft, shape: 'spark', stretch: 4, drag: 3, grav: 7 }); g.sound.play('blade', 1, t.pos);
    t.takeHit({ dmg: BLOW * R.dmg * this.power * g.mods.spell, dir: D.clone(), kind: 'spell', el: 'blade', knock: 0.7, ang: (i % 5) * 0.5 - 1, quiet: true, tint: RAY });
  }
  /** Nothing is left of them. */
  clear() { for (const s of this.all) s.st = ''; this.left = 0; this.mesh.visible = false; }
}
const QQ = new THREE.Quaternion();
