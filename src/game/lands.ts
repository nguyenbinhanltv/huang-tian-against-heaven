import * as THREE from 'three';
import { SHADE } from './plain';
import { NEEDS } from './needs';
import { ui } from './store';
import type { Foe } from './enemies';
import type { Game } from './Game';
import type { EnemyKind, Stage } from './tuning';
import { Altar } from './world/altar';
import { Court } from './world/court';
import { Dell } from './world/dell';
import type { Grass } from './world/grass';
import { Ledge } from './world/ledge';
import { Marsh } from './world/marsh';
import { Pavilion } from './world/pavilion';
import { Peak } from './world/peak';
import { Sown } from './world/sown';
import { Wall } from './world/wall';

/** `foes` are those who are first met there. */
interface Land { at: keyof typeof NEEDS; foes: readonly EnemyKind[]; build(g: Game, grass: Grass, q: number): { roots: THREE.Object3D[]; sow?: Generator<void> } }
/** In the order a run comes upon them. */
const LANDS: readonly Land[] = [
  { at: 'dell', foes: ['captain'], build: (g, grass, q) => { const a = (g.dell = new Dell(g.kit, g.shared, g.res)); return { roots: [a.group], sow: a.sow(grass, q) }; } },
  { at: 'peak', foes: [], build: (g, grass, q) => { const a = (g.peak = new Peak(g.kit, g.shared)); g.backdrop.stacks(); return { roots: [a.group, g.backdrop.peak], sow: a.sow(grass, q) }; } },
  { at: 'altar', foes: [], build: (g) => ({ roots: [(g.altar = new Altar(g.kit, g.shared, g.res)).group] }) },
  { at: 'wall', foes: [], build: (g) => ({ roots: [(g.wall = new Wall(g.kit, g.shared, g.res)).group] }) },
  { at: 'ledge', foes: ['beast'], build: (g, grass, q) => { const a = (g.ledge = new Ledge(g.kit, g.shared, g.res)); return { roots: [a.group], sow: a.sow(grass, q) }; } },
  { at: 'court', foes: ['elder'], build: (g) => ({ roots: [(g.court = new Court(g.kit, g.shared, g.res)).group] }) },
  { at: 'pavilion', foes: [], build: (g) => ({ roots: [(g.pavilion = new Pavilion(g.kit, g.shared, g.res)).group] }) },
  { at: 'marsh', foes: [], build: (g, grass, q) => { const a = (g.marsh = new Marsh(g.kit, g.shared, g.res)); return { roots: [a.group], sow: a.sow(grass, q) }; } }, // nobody comes here on a first climb
];

/** Seen by nothing but the small camera that shows new things to the graphics card, and what only the sun sees of them by nothing but its own. */
const HIDDEN = 31, DARK = 30;
/** Milliseconds of work in one frame, and what is handed to the graphics card in one, in kilobytes of shapes and in pixels of a picture: with a fight on, and with nobody in danger. */
const PACE = { fight: { ms: 2, kb: 200, px: 2.6e5 }, calm: { ms: 9, kb: 2400, px: 1.6e6 } } as const;

/** A graphics card that is taken away in the middle of something may never answer. */
export const soon = (p: Promise<unknown>) => Promise.race([p.catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]);

/** Draw things that are out of view or have nothing in them yet. Whatever has to be put back afterwards is added to `undo`. */
export function bare(o: THREE.Object3D, undo: (() => void)[]) {
  if (o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true; }); }
  if (o instanceof THREE.InstancedMesh && !o.count) { o.count = 1; undo.push(() => { o.count = 0; }); }
  const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g) return;
  if (g instanceof THREE.InstancedBufferGeometry && !g.instanceCount) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); }
  if (!g.drawRange.count) { g.drawRange.count = 3; undo.push(() => { g.drawRange.count = 0; }); }
}

/** A thing that is not in the picture yet, and whether it was switched on all the same: an effect that waits for its first blow. */
interface Rest { o: THREE.Object3D; on: boolean }
const hollow = (o: THREE.Object3D) => { if (o instanceof THREE.InstancedMesh && !o.count) return true; const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; return !!g && (!g.drawRange.count || (g instanceof THREE.InstancedBufferGeometry && !g.instanceCount)); };
/** Whatever a picture of this scene does not show: what is hidden, and what has nothing in it. The topmost of each. A bed of plants decides for itself, picture by picture, what of it is seen. */
export function resting(scene: THREE.Scene) { const out: Rest[] = [], look = (o: THREE.Object3D) => { if (o instanceof THREE.Light) return; if (!o.visible || (!(o instanceof Sown) && hollow(o))) out.push({ o, on: o.visible }); else if (!(o instanceof Sown)) o.children.forEach(look); }; scene.children.forEach(look); return out; }

/** Only the meadow stands when the menu opens, and only what the menu shows. The rest is made ready, fetched and built behind it, in pieces small enough that whoever is already fighting never waits for one. */
export class Lands {
  /** Where the hero can be set down. */ readonly open = new Set<Stage>(); /** Settles once a run can begin. */ readonly armed: Promise<void>; private go = () => {};
  /** Nothing is being built any more. */ done = false;
  /** Somebody stands in the dark waiting for the next one: never mind the frame rate. */ rush = false;
  private cam = new THREE.PerspectiveCamera(); private eye: THREE.WebGLRenderTarget | null = null; private from = 0;
  constructor(private g: Game, private grass: Grass, private q: number) { this.cam.layers.set(HIDDEN); this.armed = new Promise((ok) => { this.go = ok; }); }

  /** Settles once every land stands. A file that cannot be had is asked for until it can. `rest` is what the menu does not show. */
  async bring(dead: () => boolean, rest: readonly Rest[]) {
    const g = this.g, got: Promise<void>[] = []; for (const [i, l] of LANDS.entries()) got.push((got[i - 2] ?? Promise.resolve()).then(async () => { await Promise.all(NEEDS[l.at].map((id) => this.fetch(id, dead))); })); // two on their way at a time, so that the next one needed gets most of the line
    if (dead()) return; g.scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enable(HIDDEN); }); this.eye = g.post.composer.readBuffer.clone(); this.eye.setSize(16, 16); g.res.add(this.eye); if (!(await this.arm(dead, rest))) return;
    for (const [i, l] of LANDS.entries()) {
      await got[i]; if (dead()) return; for (const k of NEEDS[l.at]) for (const t of g.kit.reliefs[k] ?? []) { await this.pour(t, dead); if (dead()) return; } await this.frame(); if (dead()) return; const { roots, sow } = l.build(g, this.grass, this.q); for (const o of roots) if (!o.parent) { o.visible = false; g.scene.add(o); }
      if (sow) { this.from = performance.now(); while (!sow.next().done) { await this.breathe(); if (dead()) return; } } g.beds.add(roots[0]!);
      if (l.at === 'dell') g.forge.arrived();
      const born = l.foes.map((k) => g.breed(k)); for (const f of born) roots.push(f.h.root, f.h.trail.mesh);
      if (!(await this.fit(roots, dead))) return; for (const f of born) g.keep(f); this.open.add(l.at);
    }
    this.eye.dispose(); this.eye = null; this.done = true;
  }
  /** What a fight cannot do without: the effects, the soldiers, how bodies lie on still water, and the well between two lives. After that a run can begin, and whatever belongs to the duel follows. */
  private async arm(dead: () => boolean, rest: readonly Rest[]) {
    const g = this.g, r = g.renderer, w = g.well, duel = new Set<THREE.Object3D>([g.flood.group, g.backdrop.flood, g.backdrop.peak, g.boss.h.root, g.boss.h.trail.mesh]), put = async (list: readonly Rest[]) => { if (!(await this.fit(list.map((x) => x.o), dead))) return false; for (const x of list) if (x.on) x.o.visible = true; /* what was off may have been switched on meanwhile */ return true; };
    if (!(await put(rest.filter((x) => !duel.has(x.o))))) return false;
    for (const k of ['spear', 'caster', 'bearer'] as const) {
      await this.frame(); if (dead()) return false; const f = g.breed(k) as Foe; if (!(await this.fit([f.h.root, f.h.trail.mesh], dead))) return false; if (k === 'spear') { f.h.crumble(true); /* the shadow of one who falls to ash is drawn in a way of its own */ if (!(await this.fit([f.h.root], dead))) return false; f.h.crumble(false); } g.keep(f);
    }
    await this.frame(); if (dead()) return false; g.mirror([g.player]); r.setRenderTarget(this.eye); const made = r.compileAsync(w.scene, w.cam); r.setRenderTarget(null); await soon(made); if (dead()) return false; await g.warm(w.scene, w.cam); if (dead()) return false;
    this.open.add('field'); this.go(); if (!(await put(rest.filter((x) => duel.has(x.o))))) return false; this.open.add('boss'); return true;
  }
  /** Give new things their plain shapes for the shadow, and show them to the graphics card. */
  private async fit(roots: THREE.Object3D[], dead: () => boolean) { this.from = performance.now(); for (const o of roots) for (const _ of this.g.kit.casts.under(o)) { await this.breathe(); if (dead()) return false; } return this.show(roots, dead); }
  private async fetch(id: string, dead: () => boolean) { for (let wait = 2; !dead(); wait = Math.min(15, wait * 2)) { try { await this.g.kit.bring(id); return; } catch (e) { console.warn(`${id} has not come yet:`, e); await new Promise((ok) => setTimeout(ok, wait * 1000)); } } }

  private get pace() { return this.rush || !this.g.inFight || ui.get().phase !== 'run' ? PACE.calm : PACE.fight; }
  /** Let the game have a frame. A page nobody sees gets none, so a clock stands by. While the graphics card is away nothing goes on. */
  private async frame() { await new Promise<void>((ok) => { const go = () => { clearTimeout(t); cancelAnimationFrame(f); ok(); }, t = setTimeout(go, 150), f = requestAnimationFrame(go); }); await this.g.sight; this.from = performance.now(); }
  private breathe() { return performance.now() - this.from < this.pace.ms ? null : this.frame(); }

  /** Hand a picture over in strips. In one piece the largest holds everything up for a tenth of a second. */
  pour = async (t: THREE.Texture, dead: () => boolean) => {
    const r = this.g.renderer, { width: w, height: h } = t.image as ImageBitmap, src = new THREE.Texture(t.image), from = new THREE.Box2(), at = new THREE.Vector2(); let lost = false; const gone = () => { lost = true; }; r.domElement.addEventListener('webglcontextlost', gone);
    t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t); t.generateMipmaps = false;
    for (let y = 0; y < h && !dead(); y = from.max.y) { await this.frame(); if (dead()) break; from.min.set(0, y); from.max.set(w, Math.min(h, y + Math.ceil(this.pace.px / w))); at.set(0, y); t.generateMipmaps = from.max.y === h; r.copyTextureToTexture(src, t, from, at); }
    t.source.dataReady = true; if (lost) t.needsUpdate = true; else this.g.kit.prints.shed(t); r.domElement.removeEventListener('webglcontextlost', gone);
  };
  /** The first sight of a thing is dear: its program is compiled, the driver builds a pipeline for it, and its shapes cross over to the graphics card. All of that happens here, a little in each frame, on a target nobody sees. */
  private async show(roots: THREE.Object3D[], dead: () => boolean) {
    const g = this.g, r = g.renderer, first: THREE.Mesh[] = [], rest: THREE.Mesh[] = [], seen = new Set<string>();
    for (const root of roots) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.geometry) return; const kind = `${(m.material as THREE.Material).uuid} ${o.type} ${Object.entries(m.geometry.attributes).map(([k, a]) => `${k}${a.array.constructor.name}${a.itemSize}`).join()}`; if (seen.has(kind) || m.layers.mask === 1 << SHADE) rest.push(m); else { seen.add(kind); first.push(m); } });
    for (let i = 0; i < first.length; ) {
      const some = first.slice(i, (i += this.rush ? 24 : this.pace === PACE.calm ? 6 : 1)); await this.frame(); if (dead()) return false;
      r.setRenderTarget(this.eye); const made = some.map((m) => r.compileAsync(m, this.cam, g.scene)); r.setRenderTarget(null); await soon(Promise.all(made)); if (dead()) return false; await this.frame(); if (dead()) return false; await this.draw(some); if (dead()) return false;
    }
    for (let i = 0; i < rest.length; ) { const some: THREE.Mesh[] = []; let kb = 0; await this.frame(); if (dead()) return false; for (; i < rest.length && kb < this.pace.kb; i++) { const m = rest[i]!; some.push(m); for (const a of Object.values(m.geometry.attributes)) kb += a.array.byteLength / 1024; if (m instanceof THREE.InstancedMesh) kb += m.instanceMatrix.array.byteLength / 1024; } await this.draw(some); if (dead()) return false; }
    return true;
  }
  private async draw(list: THREE.Mesh[]) {
    const r = this.g.renderer, undo: (() => void)[] = [], t = this.eye!, sun = this.g.sun.shadow.camera.layers, was = sun.mask; sun.set(HIDDEN); sun.enable(DARK); undo.push(() => { sun.mask = was; }); // the sun looks at the new things alone, not at the whole meadow again
    for (const m of list) { const on = m.layers.isEnabled(SHADE) ? DARK : HIDDEN; bare(m, undo); m.layers.enable(on); undo.push(() => m.layers.disable(on)); for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) { const p = o; p.visible = true; undo.push(() => { p.visible = false; }); } }
    try { r.setRenderTarget(t); r.render(this.g.scene, this.cam); } finally { r.setRenderTarget(null); for (const f of undo) f(); }
    await soon(r.readRenderTargetPixelsAsync(t, 0, 0, 1, 1, new Uint16Array(4))); // comes back when the graphics card is done, so the pieces never pile up
  }
}
