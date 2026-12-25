import * as THREE from 'three';
import { bakeGeometry, type Kit } from '../assets';
import type { Stage } from '../tuning';
import { Rng, TAU, damp, hyp, type Disposer } from '../util';
import { grassDensity } from './noise';
import { COMMON, type Shared } from './surface';

export type HerbId = 'starwort' | 'childfern' | 'soulgrass' | 'swordcap' | 'skyleaf' | 'lotus' | 'vein';
/** `tier` reads like the grade of a treasure, `often` is its share of a patch. A vein stays in the ground: it is marked, not taken. */
export const HERBS: Record<HerbId, { tier: 0 | 1 | 2 | 3; often: number; h: number; shine: string }> = {
  starwort: { tier: 0, often: 5, h: 0.5, shine: '#cfe0ff' }, childfern: { tier: 0, often: 4, h: 0.6, shine: '#ffb85a' }, soulgrass: { tier: 1, often: 4, h: 0.5, shine: '#7fa4ff' },
  swordcap: { tier: 2, often: 2, h: 0.75, shine: '#ff9a5a' }, skyleaf: { tier: 2, often: 2, h: 0.4, shine: '#7affc8' }, lotus: { tier: 3, often: 0, h: 1, shine: '#ffd2a0' }, vein: { tier: 3, often: 0, h: 0.7, shine: '#8d8cff' },
};
const IDS = Object.keys(HERBS) as HerbId[];
export interface Herb { id: HerbId; x: number; z: number; /** Gathered, or marked if it is a vein. */ got: boolean; /** How brightly it shines on its own just now. */ lit: number; gone: number }
export const MAX_HERBS = 22;
/** Where each stage grows them: how many, how near and far from its middle, and how much a spot is liked. */
const PATCH: Partial<Record<Stage, { n: number; lo: number; hi: number; like: (x: number, z: number) => number }>> = {
  field: { n: 18, lo: 9.6, hi: 21, like: (x, z) => 0.15 + grassDensity(x, z) }, dell: { n: MAX_HERBS, lo: 4.6, hi: 13, like: () => 1 }, ledge: { n: 9, lo: 2.5, hi: 11, like: () => 1 }, marsh: { n: 14, lo: 4.6, hi: 13, like: () => 1 },
};

/** Spirit herbs. A stage is sown once, all of it into one buffer, so any number of them costs a single draw. They stand among the other plants by day and shine for whoever looks with the spirit sense. */
export class Herbs {
  mesh: THREE.Mesh; list: Herb[] = []; /** How many corners the buffer holds. */ private room: number; private rnd = new Rng(7); private models: Record<HerbId, THREE.BufferGeometry>; private state = Array.from({ length: MAX_HERBS }, () => new THREE.Vector4(0, 0, 0, 0)); private hue = Array.from({ length: MAX_HERBS }, () => new THREE.Color()); private see = { value: 0 }; private been = new Map<Stage, number>();
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.herbs!.scene; this.models = Object.fromEntries(IDS.map((id) => [id, bakeGeometry(new THREE.Group().add(root.getObjectByName(id)!.clone()), res, true)])) as Record<HerbId, THREE.BufferGeometry>;
    const most = Math.max(...IDS.map((id) => this.models[id].getAttribute('position').count)), size = most * 2 + IDS.reduce((a, id) => a + this.models[id].getAttribute('position').count * 5, 0), g = res.add(new THREE.BufferGeometry());
    for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aHerb', 4]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(size * n), n)); const ix = new Uint32Array(size * 3); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0); this.room = size;
    const mat = res.add(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), own = { uHerb: { value: this.state }, uHue: { value: this.hue }, uSee: this.see };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aHerb; varying vec3 vHtW; varying vec4 vHerb; varying vec3 vHue; uniform sampler2D tNoise; uniform float uTime,uWind; uniform vec4 uPush[8],uHerb[${MAX_HERBS}]; uniform vec3 uHue[${MAX_HERBS}];`)
        .replace('#include <project_vertex>', `
          int id=int(aHerb.x+.5); vec4 st=uHerb[id]; vHue=uHue[id]; float k=aHerb.y, bend=k*k; vec3 wp=transformed, root=vec3(st.x,0.,st.y); wp=mix(wp,root,st.w*st.w);
          vec2 gust=texture2D(tNoise,root.xz*.021+vec2(uTime*.045,uTime*.02)*uWind).rb-.45; wp.xz+=(gust*vec2(1.1,.6)+vec2(sin(uTime*1.8+wp.y*2.3+root.x),cos(uTime*1.5+root.z))*.2)*.10*uWind*bend;
          for(int i=0;i<8;i++){ vec2 d=wp.xz-uPush[i].xz; float r=uPush[i].w; if(r>0.){ float p=1.-smoothstep(0.,r+.001,length(d)); wp.xz+=normalize(d+.001)*p*.22*bend; } }
          vHtW=wp; vHerb=vec4(aHerb.zw,k,st.z); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wp,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON.replace(/vec3 htBump[^\n]*\n/, '')}\nvarying vec4 vHerb; varying vec3 vHue; uniform float uSee;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 tint=diffuseColor.rgb; diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,.4,vHerb.z))*mix(1.,htGobo(vHtW.xz+vHtW.y*.4),.8);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.35));')
        // u of the model says which parts shine; the sense wakes them, and being gathered makes the whole plant flare
        .replace('#include <opaque_fragment>', `float beat=.8+.2*sin(uTime*2.1+vHerb.y); outgoingLight+=tint*(.05+vHerb.x*(.25+1.5*uSee*beat))+vHue*vHerb.x*uSee*beat*.9+vHue*vHerb.w*(.35+1.4*vHerb.x)*(.4+.6*vHerb.z);\n#include <opaque_fragment>`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb=htWard(htHearth(gl_FragColor.rgb,.3,.6));\n#ifdef USE_FOG\n float hf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hf*(1.-.6*uSee*vHerb.x));\n#endif');
    };
    mat.customProgramCacheKey = () => 'herbs'; this.mesh = new THREE.Mesh(g, mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'herbs';
  }
  /** What grows this time depends on the run and on how often the place was seen before, never on the dice the fights are rolled with. */
  seed(n: number) { this.rnd.seed((n ^ 0x5eed) >>> 0); this.been.clear(); }
  clear() { this.list = []; this.mesh.geometry.setDrawRange(0, 0); this.mesh.visible = false; }
  /** `free` says whether a plant has room at a spot. */
  sow(stage: Stage, free: (x: number, z: number) => boolean) {
    this.clear(); const P = PATCH[stage], r = this.rnd; if (!P) return; const n = this.been.get(stage) ?? 0; this.been.set(stage, n + 1);
    const spots: [number, number][] = [], room = (x: number, z: number) => hyp(x, z) < P.hi && hyp(x, z) > P.lo && spots.every((s) => hyp(s[0] - x, s[1] - z) > 1.3) && free(x, z), want = Math.round(P.n * (n ? 0.6 : 1));
    for (let tries = 0; spots.length < want && tries < 240; tries++) { // a few patches, each a handful of plants
      const a = r.range(0, TAU), d = r.range(P.lo, P.hi), cx = Math.cos(a) * d, cz = Math.sin(a) * d; if (r.next() > P.like(cx, cz) || !room(cx, cz)) continue; spots.push([cx, cz]);
      for (let i = r.int(2, 4); i > 0 && spots.length < want; i--) { const b = r.range(0, TAU), q = r.range(1.4, 3.2), x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; if (room(x, z)) spots.push([x, z]); }
    }
    this.plant(spots.map(([x, z], i) => ({ id: i === 0 ? 'vein' : i === 5 ? 'lotus' : this.any(), x, z })));
  }
  private any(): HerbId { let k = this.rnd.next() * IDS.reduce((a, id) => a + HERBS[id].often, 0); for (const id of IDS) if ((k -= HERBS[id].often) < 0) return id; return 'starwort'; }
  /** Write every plant into the buffer where it stands. */
  plant(at: { id: HerbId; x: number; z: number }[]) {
    const g = this.mesh.geometry, [P, N, C, H] = (['position', 'normal', 'color', 'aHerb'] as const).map((k) => g.getAttribute(k).array as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array], I = g.index!.array as Uint32Array; let v = 0, t = 0; this.list = [];
    for (const { id, x, z } of at) {
      const m = this.models[id], p = m.getAttribute('position'), q = m.getAttribute('normal'), c = m.getAttribute('color'), u = m.getAttribute('uv'), n = p.count, i = this.list.length; if (v + n > this.room || i >= MAX_HERBS) break;
      const a = this.rnd.range(0, TAU), s = this.rnd.range(0.95, 1.2), cs = Math.cos(a), sn = Math.sin(a), h = HERBS[id].h * s, k = this.rnd.range(0.85, 1.15), ph = this.rnd.range(0, TAU);
      for (let j = 0; j < n; j++) { const o = (v + j) * 3, w = (v + j) * 4, px = p.getX(j) * s, py = p.getY(j) * s, pz = p.getZ(j) * s, nx = q.getX(j), nz = q.getZ(j); P[o] = x + px * cs + pz * sn; P[o + 1] = py - 0.02; P[o + 2] = z - px * sn + pz * cs; N[o] = nx * cs + nz * sn; N[o + 1] = q.getY(j); N[o + 2] = nz * cs - nx * sn; C[o] = c.getX(j) * k; C[o + 1] = c.getY(j) * k; C[o + 2] = c.getZ(j) * k; H[w] = i; H[w + 1] = Math.min(1, Math.max(0, py / h)); H[w + 2] = u.getX(j); H[w + 3] = ph; }
      const ix = m.index!; for (let j = 0; j < ix.count; j++) I[t + j] = v + ix.getX(j); v += n; t += ix.count; this.state[i]!.set(x, z, 0, 0); this.hue[i]!.set(HERBS[id].shine); this.list.push({ id, x, z, got: false, lit: 0, gone: 0 });
    }
    for (const a of Object.values(g.attributes)) { a.needsUpdate = true; } g.index!.needsUpdate = true; g.setDrawRange(0, t); this.mesh.visible = t > 0;
  }
  nearest(p: THREE.Vector3, r: number, fresh = false) { let best: Herb | null = null, d = r; for (const h of this.list) { if (fresh && h.got) continue; const q = hyp(h.x - p.x, h.z - p.z); if (q < d) { d = q; best = h; } } return best; }
  /** `see`: how far the spirit sense is open. */
  update(dt: number, see: number) {
    this.see.value = see; for (let i = 0; i < this.list.length; i++) { const h = this.list[i]!, s = this.state[i]!; if (h.got && h.id !== 'vein') { h.gone = Math.min(1, h.gone + dt * 1.1); h.lit = Math.max(0, h.lit - dt * 1.3); } else h.lit = damp(h.lit, h.got ? 0.8 : 0, h.got ? 6 : 3, dt); s.z = h.lit; s.w = h.gone; }
  }
}
