import * as THREE from 'three';
import type { Game } from './Game';
import { GROVE as K, SENSE } from './tuning';
import { Rng, TAU, clamp, hyp, lerp, smooth, type Disposer } from './util';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), LEAF = new THREE.Color('#5fae5c'), PALE = new THREE.Color('#b9e0b4');
/** What a piece of the curtain is. */
const enum Bit { leaf, cane, plate }
/** Which way it lies from the hero, as the picture shows it: off to the right and up, then the other side, and so on until there is room. */
const WAYS = [0.75, -0.75, 0.2, 1.4, -1.4, 2.2, -2.2, 3.1];

/** [ref 174 to 178 s] The way into the hidden valley. Somewhere in the grove the air ripples; only the spirit sees the hole in it and reads its name. Whoever goes through, in the body or out of it, has bamboo closing over the picture until all of it is one leaf, and when the leaves part he stands on the valley floor.
 *  [ours] The body feels the ripple too: the air swims there, and leaves blow out of a grove that is not to be seen. It never holds anybody up: in the end it comes to the hero by itself. */
export class Grove {
  st: 'off' | 'wait' | 'shut' | 'part' = 'off'; readonly pos = new THREE.Vector3(); /** How plainly it shows, 0 to 1. */ k = 0; readonly mesh: THREE.Mesh;
  private t = 0; private told = 0; private next = 0; private dice = new Rng(174); private uGo = { value: 0 }; private uAsp = { value: 1.78 }; /** The eye of the spirit takes the light out of everything; the leaves are lit against that. */ private uLit = { value: 1 };
  constructor(private g: Game, res: Disposer) {
    // Strips two across and seven along: broad near the foot, drawn out to a point. Everything is laid out in heights of the picture, so no camera has a part in it.
    const geo = res.add(new THREE.InstancedBufferGeometry()), n = 7, at: number[] = [], idx: number[] = []; for (let j = 0; j <= n; j++) for (const x of [-1, 0, 1]) at.push(x, j / n, 0); for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setIndex(idx); const put: number[] = [], size: number[] = [], d = new Rng(58), bit = (x: number, y: number, a: number, far: number, len: number, wide: number, bend: number, kind: Bit) => { put.push(x, y, a, far); size.push(len, wide, bend, kind + d.next() * 0.99); };
    // Farthest first. A fan of leaves hangs off each twig; the nearer it is to the eye the larger, darker and softer it is.
    for (let i = 0; i < K.fans; i++) {
      const near = i / (K.fans - 1), a = i * 2.39996 + d.range(-0.3, 0.3), r = Math.sqrt((i * 0.618) % 1), x = Math.cos(a) * r * 1.02, y = Math.sin(a) * r * 0.56 - 0.06, hang = d.range(-0.9, 0.9) - Math.PI / 2 + (x > 0 ? 0.55 : -0.55), long = lerp(0.2, 0.62, near * near); bit(x - Math.cos(hang) * long * 0.7, y - Math.sin(hang) * long * 0.7, hang, near, long * 0.8, 0.0035 + near * 0.004, d.range(-0.2, 0.2), Bit.leaf);
      const m = 4 + (i % 3); for (let j = 0; j < m; j++) { const s = m > 1 ? j / (m - 1) - 0.5 : 0; bit(x, y, hang + s * 1.9 + d.range(-0.12, 0.12), near, long * (1 - 0.5 * Math.abs(s)) * d.range(0.85, 1.1), long * d.range(0.085, 0.12), d.range(-0.5, 0.5), Bit.leaf); }
      if (i === 5 || i === 13) bit(i === 5 ? -0.8 : 0.66, -0.75, Math.PI / 2 + (i === 5 ? 0.05 : -0.08), near, 1.6, i === 5 ? 0.062 : 0.035, 0, Bit.cane);
    }
    bit(0, -0.5, Math.PI / 2, 1, 1, 1, 0, Bit.plate); geo.setAttribute('aPut', new THREE.InstancedBufferAttribute(new Float32Array(put), 4)); geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 4)); geo.instanceCount = put.length / 4;
    const mat = res.add(new THREE.ShaderMaterial({
      name: 'grove', transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uGo: this.uGo, uAsp: this.uAsp, uLit: this.uLit, uTime: g.shared.uTime!, tNoise: g.shared.tNoise! },
      vertexShader: `attribute vec4 aPut,aSize; uniform float uGo,uAsp,uTime; varying vec4 vL; varying vec3 vK;
        void main(){ float kind=floor(aSize.w), seed=fract(aSize.w), near=aPut.w, x=position.x, y=position.y; vK=vec3(kind,near,seed); vL=vec4(x,y,0.,1.);
          if(kind>1.5){ float on=smoothstep(.70,.97,uGo)*(1.-smoothstep(1.03,1.30,uGo)); vL.w=on; vL.xy=vec2(x*.5*uAsp,y-.5); gl_Position=on>0.?vec4(x,y*2.-1.,0.,1.):vec4(2.,2.,0.,1.); return; }
          // Shutting, they come in from outside the frame, the far ones first; parting, he goes on through them and they fly past the lens, the near ones first.
          float in_=smoothstep(near*.42,near*.42+.55,uGo), out_=smoothstep((1.-near)*.30,(1.-near)*.30+.62,uGo-1.); out_*=out_; float push=1.+.22*uGo*(.4+near)+out_*(2.2+2.*near);
          float w=kind>.5?1.:pow(max(sin(3.14159*pow(y,.62)),0.),.85)*(1.-.25*y), sway=.05*sin(uTime*(1.6+seed)+seed*40.)+(1.-in_)*(seed-.5)*1.6, bend=kind>.5?0.:aSize.z*y*y+sway*y;
          vec2 p=vec2(x*w*aSize.y,y*aSize.x); float s=sin(bend),c=cos(bend); p=vec2(p.x*c+p.y*s,p.y*c-p.x*s); float a=aPut.z-1.5708; s=sin(a); c=cos(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);
          vec2 foot=vec2(aPut.x*uAsp*.56,aPut.y), way=normalize(foot+vec2(.02,.01)+(seed-.5)*.3); foot+=way*(1.-in_)*(.95+.5*near); p=foot*push+p*push; vL.z=way.x*cos(aPut.z)+way.y*sin(aPut.z); vL.w=1.-out_*out_;
          gl_Position=in_<=0.||out_>=1.?vec4(2.,2.,0.,1.):vec4(p.x*2./uAsp,p.y*2.,0.,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uLit; varying vec4 vL; varying vec3 vK;
        void main(){ float near=vK.y, seed=vK.z, ax=abs(vL.x); vec3 c; float a=1.;
          if(vK.x>1.5){ // [ref 177 s] one leaf against the lens: nearly a single colour, with its veins running across the picture
            float v=texture2D(tNoise,vec2(vL.x*.05,vL.y*3.1)).r, w=texture2D(tNoise,vL.xy*.35).r; c=mix(vec3(.029,.046,.033),vec3(.050,.088,.054),(uLit-1.)/1.6)*(.80+.14*v+.26*w)*(1.-.12*dot(vL.xy,vL.xy)); a=vL.w; gl_FragColor=vec4(c,a); return; }
          else if(vK.x>.5){ float y=vL.y*6.5+seed*3., ring=abs(fract(y)-.5); c=mix(vec3(.005,.020,.013),vec3(.018,.075,.042),pow(1.-ax,.8)*smoothstep(-1.,.7,vL.x)+.05); c*=.8+.3*texture2D(tNoise,vec2(vL.x*.3,vL.y*2.)).r; c*=mix(.45,1.,smoothstep(.0,.05,abs(ring-.47)))*(1.-.45*(uLit-1.)/1.6); }
          else { // one half of a leaf always lies further from the light than the other; the far ones take the blue of the night
            float fold=vL.x*sign(seed-.5)>0.?1.:.58, rib=smoothstep(.10,.0,ax), vein=texture2D(tNoise,vec2(vL.x*1.3+seed*7.,vL.y*.22)).r, lit=mix(.28,1.35,fract(seed*7.3)); c=mix(vec3(.022,.038,.042),vec3(.022,.074,.042),smoothstep(.05,.55,near))*fold*lit*(.65+.7*vein); c+=vec3(.026,.066,.042)*rib*(1.-.7*near)*lit+vec3(.018,.040,.034)*smoothstep(.80,1.,ax)*(1.-near)*lit; c*=mix(1.,.5,smoothstep(.55,1.,near))*(.65+.35*smoothstep(0.,.25,vL.y));
            float soft=mix(.06,.75,near*near); a=1.-smoothstep(1.-soft,1.,ax); a*=1.-smoothstep(1.-soft*.4,1.,vL.y); }
          gl_FragColor=vec4(c*uLit,a*vL.w); }`,
    }));
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 90; this.mesh.visible = false; this.mesh.name = 'grove'; g.scene.add(this.mesh);
  }
  get waiting() { return this.st === 'wait'; }
  /** All of the picture is one leaf: whatever happens behind it now, nobody sees it. */
  get closed() { return this.st === 'shut' && this.t >= K.shut; }
  /** The air begins to swim, close enough to be seen and far enough to be walked to. */
  lay() {
    const g = this.g, p = g.player.pos, yaw = g.rig.yaw, R = g.edge - 1.6; this.clear(); this.st = 'wait'; this.pos.set(0, K.high, 0);
    for (const r of [K.far, K.far * 0.75, K.far * 0.5]) for (const w of WAYS) { const a = yaw + Math.PI + w, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (hyp(x, z) > R || !g.open(x, z)) continue; this.pos.set(x, K.high, z); return; }
  }
  /** Straight through, wherever it is. */
  enter() { if (this.st !== 'wait') return; const g = this.g; this.st = 'shut'; this.t = 0; this.mesh.visible = true; this.uGo.value = 0; g.hud.hush(); g.sound.play('rustle'); g.focusSmear(A.copy(this.pos)); g.post.kick(0.3, 0.5); }
  /** He is there: let them see it. */
  part() { this.st = 'part'; this.t = 0; this.k = 0; this.g.sound.play('rustle'); }
  clear() { this.st = 'off'; this.t = this.told = this.next = this.k = 0; this.mesh.visible = false; }
  update(dt: number) {
    if (this.st === 'off' || dt <= 0) return; const g = this.g, p = g.player.pos, s = g.sense; this.t += dt; this.uAsp.value = g.rig.cam.aspect; this.uLit.value = 1 + 1.6 * s.k;
    if (this.st === 'shut') { this.k = Math.max(0, this.k - dt * 2.5); this.uGo.value = clamp(this.t / K.shut); g.player.iframes = Math.max(g.player.iframes, 0.4); return; }
    if (this.st === 'part') { this.uGo.value = 1 + clamp(this.t / K.part); if (this.t >= K.part) this.clear(); return; }
    this.k = smooth(0, 0.9, this.t); if (this.t > K.come) { const l = hyp(p.x - this.pos.x, p.z - this.pos.z) || 1, v = Math.min(l, dt * 4.5); this.pos.x += ((p.x - this.pos.x) / l) * v; this.pos.z += ((p.z - this.pos.z) / l) * v; }
    if ((this.next -= dt) <= 0) { this.next = this.dice.range(0.05, 0.14); const a = this.dice.range(0, TAU); g.fx.parts.emit({ n: 1, at: A.copy(this.pos), spread: 0.25, dir: UP.set(Math.cos(a), 0.25, Math.sin(a)), cone: 0.4, speed: [1, 2.8], size: [0.09, 0.17], life: [1.1, 2.2], color: LEAF, color2: PALE, shape: 'petal', grav: 0.6, drag: 0.7 }); }
    if (!this.told && this.t > K.tell) { this.told = 1; g.hud.line((W) => W.lines.ripple, 5); }
    const by = (at: THREE.Vector3, r: number) => hyp(at.x - this.pos.x, at.z - this.pos.z) < r; if (by(p, K.near) || (s.st === 'out' && by(s.pos, SENSE.take))) this.enter();
  }
}
