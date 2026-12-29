import * as THREE from 'three';
import { Arts } from './arts';
import { ahead } from './ahead';
import { contents, loadKit, type Kit } from './assets';
import { Boss } from './boss';
import { Bot } from './bot';
import { CameraRig } from './camera';
import type { Target } from './combat';
import { share } from './comfort';
import { Director } from './director';
import { Cache, TIERS, grant, tale, type Item } from './loot';
import { Marks } from './marks';
import { Foe } from './enemies';
import { Beast } from './beast';
import { Lands, bare, resting, soon } from './lands';
import { LATER } from './needs';
import { Lesson } from './lesson';
import { Forge } from './forge';
import { Fx } from './fx';
import { HudBridge, PLATES } from './hud';
import { Input } from './input';
import { Joypad } from './joypad';
import { Parley } from './parley';
import { aside, SHADE } from './plain';
import { Player } from './player';
import { Post } from './post';
import { Projectiles } from './projectiles';
import { Formation } from './formation';
import { Pillars } from './pillar';
import { Reach } from './reach';
import { Chips } from './chips';
import { Decoy } from './decoy';
import { Craft } from './craft';
import { Deeds } from './deeds';
import { Rally } from './rally';
import { Remnant } from './remnant';
import { Edicts } from './edicts';
import { Pools } from './pools';
import { Rifts } from './rifts';
import { Brink } from './brink';
import { Sense } from './sense';
import { stageScene, type SceneName } from './scenes';
import { Sound } from './audio';
import type { Cue } from './score';
import { Spells } from './spells';
import { sharpness, type Quality } from './device';
import { dress, keep, type Lang } from '../i18n';
import { ui, type Phase } from './store';
import { Tribulation } from './tribulation';
import { ARMS, BOSS, BRINK, ELEMENTS, GROVE, LESSON, REALMS, STORM, WET, stageRadius, type EnemyKind, type SoldierKind, type Stage } from './tuning';
import type { RoadId } from './roads';
import { applyCard, baseMods, type Card, type Mods } from './upgrades';
import { Disposer, Rng, damp, hyp, rng } from './util';
import { Well } from './well';
import { Backdrop } from './world/backdrop';
import { Beds } from './world/beds';
import { Flora } from './world/flora';
import { Grass } from './world/grass';
import type { Dell } from './world/dell';
import type { Ledge } from './world/ledge';
import type { Marsh } from './world/marsh';
import type { Wall } from './world/wall';
import type { Court } from './world/court';
import { HERBS, Herbs } from './world/herbs';
import type { Peak } from './world/peak';
import type { Altar } from './world/altar';
import type { Pavilion } from './world/pavilion';
import { Field } from './world/field';
import { Flood } from './world/flood';
import { Shades } from './vfx/shades';
import { blendMood, cloneMood, MOODS, type Mood, type MoodName } from './world/moods';
import { Vow } from './vow';
import { Crest } from './crest';
import { River } from './river';
import { Wheel } from './wheel';
import { Serpent } from './serpent';
import { Grove } from './grove';
import { Trek } from './trek';
import { Ward } from './ward';
import { Coil } from './coil';
import { Drill } from './drill';
import { Finish } from './finish';
import { Pace } from './pace';
import { Sky } from './world/sky';
import { makeShared, patchDiorama, type Shared } from './world/surface';

/** Where a sound comes from, as the camera sees it. */ const EAR = new THREE.Vector3(), HEARD: [number, number] = [0, 0];
const V = new THREE.Vector3(), W = new THREE.Vector3(), SUN = new THREE.Vector3(), /** The ring at the hero's feet, and the same while borrowed light is with him. */ RING = new THREE.Color('#7a6cff').multiplyScalar(1.25), LIT = new THREE.Color('#ffab38').multiplyScalar(1.5);
/** Anyone the player can be set against, short of the duelist. */
export type Mob = Foe | Beast;
/** While these are up the world stands still. */
const STILL: ReadonlySet<Phase> = new Set<Phase>(['paused', 'arms', 'loot', 'loading', 'error', 'victory']), NONE: readonly number[][] = [], SHADOW: Record<Quality, number> = { high: 2048, medium: 1024, low: 1024 }, EDGES: Record<Quality, number> = { high: 4, medium: 2, low: 0 }, MEADOW: Record<Quality, number> = { high: 1, medium: 0.6, low: 0.4 };
export interface GameOptions { /** Ask the graphics card after every program whether it is sound, and say so if not. Each time it lets us wait for the answer. */ proof: boolean; quality: Quality; /** Nobody chose the level, so it may fall when the machine cannot keep up. */ auto: boolean; bot: boolean; debug: boolean; /** Read and write the player's meridian tree. */ keep: boolean }
export class Game {
  readonly trek = new Trek(this); res = new Disposer(); hud: HudBridge; input = new Input(); joy = new Joypad(this.input, () => { if (ui.get().phase === 'run' && !this.manual) ui.set({ phase: 'paused' }); }); sound = new Sound(); renderer!: THREE.WebGLRenderer; scene = new THREE.Scene(); rig!: CameraRig; post!: Post; shared!: Shared; kit!: Kit; fx!: Fx; shots!: Projectiles; spells!: Spells; tribulation!: Tribulation; rifts!: Rifts; pools!: Pools; edicts!: Edicts; craft!: Craft; deeds!: Deeds; rally!: Rally; remnant!: Remnant; chips!: Chips; decoy!: Decoy; pillars!: Pillars; formation!: Formation; brink!: Brink; player!: Player; forge!: Forge; arts!: Arts; well!: Well; private home: 'menu' | 'dead' | 'victory' = 'menu'; boss!: Boss; director!: Director; parley!: Parley; cache!: Cache; flood!: Flood; shades!: Shades; lands!: Lands; /** These six are missing until `lands` has built them. */ peak!: Peak; dell!: Dell; ledge!: Ledge; wall!: Wall; marsh!: Marsh; court!: Court; altar!: Altar; pavilion!: Pavilion; herbs!: Herbs; sense!: Sense; ward!: Ward; coil!: Coil; drill!: Drill; finish!: Finish; lesson!: Lesson; vow!: Vow; grove!: Grove; crest!: Crest; river!: River; wheel!: Wheel; serpent!: Serpent; field!: Field; sky!: Sky; backdrop!: Backdrop; bot: Bot | null = null;
  foes: Mob[] = []; private pool: Mob[] = []; mods: Mods = baseMods(); stats = { kills: 0, parries: 0, clashes: 0, chains: 0, time: 0 }; /** How often each has come off since the page was opened: a whole chain of cuts, a cut right after trading weapons, all four elements in one chain, a breath stolen. The practice ground reads it. */ readonly did = { flow: 0, trade: 0, weave: 0, steal: 0, rush: 0, riposte: 0, art: 0 }; tokens = 0; maxTokens = 2; inFight = false; stage: Stage = 'field'; time = 0; manual = false; focusBoss = false; cardsTaken: Card[] = []; stones = 0; relics: Item[] = []; private redraws = 0; speed = 1;
  /** Who strikes out of sight. */ readonly marks = new Marks(this); /** Whom the next cut will find. */ readonly reach = new Reach(this);
  readonly beds = new Beds(); private grass!: Grass; private raf = 0; private last = 0; readonly pace = new Pace(); private dead = false; private freeze = 0; private slowK = 1; private slowT = 0; private mood: Mood = cloneMood(MOODS.field); private moodTo: Mood = MOODS.field; private moodRate = 2; sun = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight(); private diorama = new THREE.Group(); private shockT = 9; private shockK = 0; private lightning = 0; private dpr = 1; private cap = 1; private avg = 16; private dbgT = 0; private targetsBuf: Target[] = []; private w = 1; private h = 1; private ro: ResizeObserver | null = null; private slowFor = 0; private cleanFor = 0; private backoff = 4; private raised = false; fadeTo = 0; letterTo = 0; private fps = 60;

  /** Settles once everything the menu did not wait for is there: the lands further on, and the pictures of the well, unless those failed to come. */
  late: Promise<void> = Promise.resolve();

  constructor(private canvas: HTMLCanvasElement, hud: HudBridge, private opt: GameOptions) { this.hud = hud; }

  async init() {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    this.measure(); this.cap = this.dpr = sharpness(this.opt.quality, this.w, this.h); ui.set({ level: this.opt.quality }); r.setPixelRatio(this.dpr); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.debug.checkShaderErrors = this.opt.proof; r.setSize(this.w, this.h, false);
    // Everything is asked for at once, and whatever needs no model is worked out while the models are on their way.
    const man = await contents(); if (this.dead) return; const stones = (man.assets.arena!.colliders ??= []), q = MEADOW[this.opt.quality], [kit, { noise, lean, sigil, trees, mask, turf }] = await Promise.all([loadKit(man, this.res, this.opt.quality, LATER, (p) => { if (!this.dead) ui.set({ progress: p * 0.8 }); }), ahead(stones, q, this.res)]); this.kit = kit; if (this.dead) return; this.shared = makeShared(noise, sigil);
    this.scene.fog = new THREE.FogExp2('#777', 0.014); this.rig = new CameraRig(this.w / this.h, this.canvas); this.scene.add(this.hemi, this.sun, this.sun.target);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.setScalar(SHADOW[this.opt.quality]); s.camera.near = 1; s.camera.far = 90; s.bias = -0.0006; s.normalBias = 0.035; s.radius = 2.5; s.camera.layers.enable(SHADE);
    this.sky = new Sky(this.shared, this.res); const grass = (this.grass = new Grass(this.shared, this.res, new Rng(5))); grass.ease(this.opt.quality); this.beds.ease(this.opt.quality); this.field = new Field(this.shared, mask, turf, this.res, grass); this.field.group.add(new Flora(this.kit, this.shared, this.res, trees, this.kit.colliders, q).group); this.lands = new Lands(this, grass, q); this.beds.add(this.field.group); this.shades = new Shades(this.res); this.flood = new Flood(this.shared, this.res, this.shades, lean); this.backdrop = new Backdrop(this.kit, this.shared, this.res); this.buildDiorama(); this.scene.add(this.sky.group, this.field.sea, this.field.group, this.backdrop.peak, this.flood.group, this.diorama, this.backdrop.field, this.backdrop.flood);
    this.herbs = new Herbs(this.kit, this.shared, this.res); this.scene.add(this.herbs.mesh); this.fx = new Fx(this.res, this.shared); this.fx.onRipple = (x, z, k) => { if (this.stage === 'boss') this.flood.ripple(x, z, this.time, k); }; this.fx.onLight = (k) => { this.lightning = Math.max(this.lightning, k); }; this.scene.add(this.fx.group);
    this.crest = new Crest(this); this.river = new River(this); this.wheel = new Wheel(this); this.serpent = new Serpent(this); this.shots = new Projectiles(this); this.scene.add(this.shots.group); this.spells = new Spells(this); this.tribulation = new Tribulation(this); this.rifts = new Rifts(this); this.pools = new Pools(this); this.edicts = new Edicts(this); this.craft = new Craft(this); this.deeds = new Deeds(this, this.opt.keep); this.pillars = new Pillars(this); this.formation = new Formation(this); this.remnant = new Remnant(this); this.chips = new Chips(this); this.brink = new Brink(this); this.forge = new Forge(this); this.arts = new Arts(this.opt.keep); this.player = new Player(this); this.decoy = new Decoy(this); this.boss = new Boss(this); this.director = new Director(this); this.cache = new Cache(this); this.parley = new Parley(this); this.ward = new Ward(this); this.coil = new Coil(this); this.fx.onFlash = (p, k) => { this.coil.flash(p, k); this.chips.flash(p, k); }; this.drill = new Drill(this); this.finish = new Finish(this); this.rally = new Rally(this); this.sense = new Sense(this); this.lesson = new Lesson(this, this.shared, this.res, this.opt.keep); this.scene.add(this.lesson.lamps.mesh); this.vow = new Vow(this); this.grove = new Grove(this, this.res); if (this.opt.bot) this.bot = new Bot(this);
    this.post = new Post(r, this.scene, this.rig.cam, EDGES[this.opt.quality]); this.well = new Well(this.arts, this.shared, this.res, this.post, (s) => this.sound.play(s), (id) => ui.set({ mark: id })); this.ring = this.fx.decals.add('ring', 0, 0, 0.76, RING, 1, { hold: true, alpha: 0.85 }); this.fx.decals.pinned = this.ring;
    this.sound.ear = (p) => { EAR.copy(p).project(this.rig.cam); HEARD[0] = EAR.z < 1 ? EAR.x : -Math.sign(EAR.x); HEARD[1] = hyp(p.x - this.player.pos.x, p.z - this.player.pos.z); return HEARD; };
    this.input.attach(this.canvas); this.input.enabled = () => ui.get().phase === 'run'; this.input.onMeta = (k) => this.meta(k); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.canvas.parentElement ?? this.canvas); document.addEventListener('visibilitychange', this.away); this.canvas.addEventListener('webglcontextlost', this.gone); this.canvas.addEventListener('webglcontextrestored', this.back); ui.set({ progress: 0.9, debug: this.opt.debug }); this.setStage('field'); this.toMenu(false); this.resize();
    // The menu waits only for what it shows. That is compiled, and drawn once with nothing left out, before anybody sees it; the rest of what a fight needs is made ready behind the menu (Lands.arm). The off-screen target matters: programs for it differ from those for the canvas.
    this.tick(1 / 60); const rest = resting(this.scene); for (const { o } of rest) o.visible = false; this.kit.casts.now(this.scene); r.setRenderTarget(this.post.composer.readBuffer); const back = aside(this.scene, rest.map((x) => x.o)), ready = r.compileAsync(this.scene, this.rig.cam); back(); r.setRenderTarget(null); await ready; if (this.dead) return; await this.warm(this.scene, this.rig.cam); if (this.dead) return; this.beds.again(); this.render(); ui.set({ progress: 1, phase: 'menu' }); this.last = performance.now(); this.pace.start(this.last); this.raf = requestAnimationFrame(this.frame); const dead = () => this.dead; this.late = Promise.all([this.well.load(this.kit, r, this.lands.pour, dead).catch((e: unknown) => console.warn('The well stays dark:', e)), this.lands.bring(dead, rest)]).then(() => {});
  }
  /** A compiled program still costs up to a second at its first draw, when the driver builds the pipeline for it. So draw everything once, culling off and empty batches given one item, into a tiny target of the same format. */
  async warm(scene: THREE.Scene, cam: THREE.Camera) {
    const r = this.renderer, undo: (() => void)[] = [], t = this.post.composer.readBuffer.clone(); t.setSize(16, 16);
    scene.traverse((o) => bare(o, undo));
    try { r.setRenderTarget(t); r.render(scene, cam); r.setRenderTarget(null); await soon(r.readRenderTargetPixelsAsync(t, 0, 0, 1, 1, new Uint16Array(4))); } finally { for (const f of undo) f(); t.dispose(); }
  }
  private ring!: ReturnType<Fx['decals']['add']>;
  private buildDiorama() {
    const root = this.kit.gltf.arena!.scene.clone(true); root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name, mt = m.material as THREE.MeshStandardMaterial; patchDiorama(mt, this.shared, n === 'rune' || n === 'coal' ? 'glow' : n === 'bronze' ? 'metal' : (n as 'stone' | 'rock' | 'wood' | 'leaf')); m.castShadow = n !== 'rune'; m.receiveShadow = true; }); this.diorama.add(root);
  }
  private measure() { const e = this.canvas.parentElement ?? this.canvas; this.w = Math.max(2, e.clientWidth); this.h = Math.max(2, e.clientHeight); }
  resize() { if (!this.post) return; this.pace.wake(); this.measure(); this.hud.measurePad(); const cap = sharpness(ui.get().level, this.w, this.h); if (cap !== this.cap) { this.dpr = this.dpr >= this.cap ? cap : Math.min(this.dpr, cap); this.cap = cap; } this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false); this.post.resize(this.w, this.h, this.dpr); this.rig.fit(this.w / this.h); this.well.resize(this.w, this.h); }
  /** Draw better or cheaper from the next frame on. The meadow keeps the thickness it was sown with until the page loads again. */
  grade(q: Quality, auto = false) { this.opt.auto = auto; const s = this.sun.shadow; if (s.mapSize.x !== SHADOW[q]) { s.mapSize.setScalar(SHADOW[q]); s.map?.dispose(); s.map = null; } this.post.smooth(EDGES[q]); this.grass.ease(q); this.beds.ease(q); ui.set({ level: q }); this.cap = this.dpr = sharpness(q, this.w, this.h); this.adaptT = this.slowFor = this.cleanFor = 0; this.resize(); this.pace.retry(); }
  /** The page went out of sight: a call, another app, a locked screen. */
  private away = () => { if (document.hidden) { this.input.clear(); if (ui.get().phase === 'run' && !this.opt.bot && !this.manual) ui.set({ phase: 'paused' }); this.sound.hush(); } else { this.last = performance.now(); this.pace.start(this.last); if (this.sound.awake) this.sound.unlock(); } };
  /** Phones take the graphics card away from pages in the background. three.js builds everything again once it is given back, except for the pictures: those have to be unpacked first. Until then nothing is drawn and nothing is built. */
  private gone = (e: Event) => { e.preventDefault(); this.losses++; if (!this.see) this.sight = new Promise((ok) => { this.see = ok; }); if (ui.get().phase === 'run') ui.set({ phase: 'paused' }); ui.set({ lost: true }); };
  private back = async () => { const n = this.losses; await this.kit.prints.again(this.renderer); if (this.dead || n !== this.losses /* and gone again */) return; const see = this.see; this.see = null; this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.resize(); this.render(); ui.set({ lost: false }); see?.(); };
  /** Settled for as long as there is a graphics card. */ sight: Promise<void> = Promise.resolve(); private see: (() => void) | null = null; private losses = 0;

  private meta(k: 'pause' | 'arms' | 'tree' | 'freelook' | 'debug' | 'mute') {
    const s = ui.get(); if (k === 'pause') { if (s.phase === 'run') ui.set({ phase: 'paused' }); else if (s.phase === 'paused' || s.phase === 'arms') this.resume(); else if (s.phase === 'loot') this.closeLoot(); else if (s.phase === 'tree') this.closeTree(); } if (k === 'tree') this.openTree();
    if (k === 'arms') { if (s.phase === 'arms') this.resume(); else if ((s.phase === 'run' && !s.freelook && this.stage !== 'pavilion') || s.phase === 'paused') this.openArms(); }
    if (k === 'freelook' && s.phase !== 'tree') { const on = !s.freelook; this.rig.freelook(on); ui.set({ freelook: on }); } if (k === 'debug') ui.set({ debug: !s.debug }); if (k === 'mute') this.mute();
  }
  /** What React draws follows the store. What the game wrote itself, on the HUD and on the bamboo slips of the tree, is written again. */
  speak(l: Lang) { if (l === ui.get().lang) return; keep(l); dress(l); ui.set({ lang: l }); this.hud.renew(); this.plates(ui.get().phase === 'paused' || this.sense.on); this.well?.label(); this.sound.play('ui'); }
  /** The one switch for the sound on a touch screen. */
  quieter() { if (this.sound.ease()) this.mute(); }
  mute() { const m = !ui.get().muted; this.sound.setMuted(m); ui.set({ muted: m }); }
  /** The weapon table stops the world, like the pause screen. */
  openArms() { this.input.clear(); ui.set({ phase: 'arms', weapon: this.player.arm }); this.sound.play('ui'); }
  /** [ref 209 s] Between lives the hero sits down to cultivate: the view leaves the world for the well the meridian tree grows in. */
  openTree() { const p = ui.get().phase; if (p !== 'menu' && p !== 'dead' && p !== 'victory') return; this.home = p; this.sound.unlock(); this.sound.play('draw'); this.input.clear(); this.hud.hush(); this.post.look(this.well.scene, this.well.cam); ui.set({ phase: 'tree', notes: [] }); this.well.enter(); }
  closeTree() { if (ui.get().phase !== 'tree') return; this.post.look(this.scene, this.rig.cam); this.post.slide.set(0, 0); this.post.smear = 0; this.post.fade = 1; this.well.mark = ''; ui.set({ phase: this.home, mark: '' }); this.sound.play('ui'); }
  pause() { if (ui.get().phase !== 'run') return; this.input.clear(); ui.set({ phase: 'paused' }); }
  resume() { this.input.clear(); ui.set({ phase: 'run' }); }
  /** [ref 171.2 s] What the storage ring holds. The world stands still behind it. */
  openLoot() { const h = this.cache.haul; if (!h || ui.get().phase !== 'run') return; this.input.clear(); this.hud.hush(); ui.set({ phase: 'loot', haul: h, stones: this.stones }); this.sound.play('ui'); }
  /** `i` is a place in the grid; -1 is the loose stones in the round slot. */
  takeLoot(i: number, wait = 0) {
    const h = this.cache.haul; if (!h || ui.get().phase !== 'loot') return; const it = i < 0 ? null : h.items[i]; if (i < 0 ? !h.stones : !it) return;
    if (it) { if (grant(it, this)) this.relics = [...this.relics, it]; if (it.part) this.found = true; this.forge.refresh(); ui.note((W) => tale(it, W).name, TIERS[it.tier].color, it.cell, wait); } else { this.stones += h.stones; ui.note((W) => W.notes.stones(h.stones), TIERS[1].color, 0, wait); }
    this.cache.haul = { ...h, stones: it ? h.stones : 0, items: h.items.map((x, n) => (n === i ? null : x)) }; if (!wait) this.sound.play('soul'); ui.set({ haul: this.cache.haul, stones: this.stones, relics: this.relics });
  }
  takeAll() { const h = this.cache.haul; if (!h) return; let k = 0; for (let i = -1; i < h.items.length; i++) if (i < 0 ? h.stones : h.items[i]) this.takeLoot(i, k++ * 0.09); }
  closeLoot() { if (ui.get().phase !== 'loot') return; this.cache.shut(); this.resume(); if (this.found) { this.found = false; this.hud.line((W) => (ui.get().touch ? W.lines.partTouch : W.lines.part), 4); } } private found = false;
  get redrawCost() { return 300 * (this.redraws + 1); }
  redraw() { const c = this.redrawCost; if (ui.get().phase !== 'draft' || this.stones < c) return; this.stones -= c; this.redraws++; this.sound.play('draw'); ui.set({ stones: this.stones }); this.director.redraw(); }
  toMenu(show = true) { this.clearRun(); this.setStage('field'); this.setMood('field', 0); this.player.reset(); this.player.place(0, 3.5, Math.PI + 0.35); this.rig.setShot('menu', 2, true); this.rig.snapTo(V.set(-1.5, 0, 3.5)); ui.set(show ? { phase: 'menu', wave: '', notes: [] } : { notes: [] }); }
  /** Everything somebody starts with, whether it counts or not. */
  private fresh(seed?: number) { this.closeTree(); this.sound.unlock(); this.clearRun(); this.deeds.begin(); const dice = (seed ?? performance.now() * 1000) >>> 0; rng.seed(dice); this.herbs.seed(dice); this.ward.seed(dice); this.remnant.seed(dice); this.chips.seed(dice); this.decoy.own = false; this.pools.seed(dice); this.edicts.seed(dice); this.drill.seed(dice); this.pillars.seed(dice); this.director.deck.seed(dice); this.mods = baseMods(); const kept = this.arts.begin(this.mods); this.cardsTaken = kept ? [kept] : []; this.stones = this.redraws = 0; this.relics = []; this.found = false; this.forge.reset(); for (const w of ARMS) this.player.refit(w); this.stats = { kills: 0, parries: 0, clashes: 0, chains: 0, time: 0 }; this.setStage('field'); this.player.reset(); this.player.place(0, 5); this.rig.setShot('field', 1.9); ui.set({ phase: 'run', realm: 0, taken: [...this.cardsTaken], notes: [], cycle: 1, stones: 0, relics: [], haul: null }); return kept; }
  /** Whoever is quicker than the graphics card sees the loading screen a moment longer. */
  private once(go: () => void) { const l = this.lands; if (l.open.has('field')) { go(); return; } this.sound.unlock(); /* only a click may */ l.rush = true; ui.set({ phase: 'loading', progress: 0.9 }); void l.armed.then(() => { l.rush = false; if (!this.dead && ui.get().phase === 'loading') go(); }); }
  startRun(seed?: number) { this.once(() => { const kept = this.fresh(seed); this.setMood('field', 0.5); this.director.begin(1); if (kept) ui.note((W) => [W.cards[kept.id].name, W.notes.kept]); this.lamplight(); this.vow.begin(); }); }
  /** Whoever has done the tenth form sets out with some of its light. */
  private lamplight() { if (!this.lesson.gold) return; this.pillars.lent.give(); if (!this.lesson.along) /* or its lantern says so itself */ ui.note((W) => [W.forms.last.name, W.notes.lamp], '#ffd58a'); }
  /** [ours] Night falls on the platform, and nobody there means it. */
  practise(seed?: number) { this.once(() => { this.fresh(seed); this.setMood('moon', 1.4); const p = this.player; p.realm = LESSON.realm; p.hp = p.maxHp; p.charge = p.slots; p.place(0, 2.4, Math.PI); ui.set({ realm: p.realm, wave: 'practice' }); this.inFight = true; this.director.hold(); this.lesson.begin(); if (!this.lesson.last) this.hud.line((W) => W.forms.hail, 4.5); /* who comes for the tenth does mean it */ }); }
  /** Next cycle keeps the build and scales the host. */
  continueRun() { const c = ui.get().cycle + 1; this.clearRun(); this.deeds.begin(); this.arts.join(this.mods); this.forge.refresh(); this.setStage('field'); this.setMood('field', 0.5); this.player.hp = this.player.maxHp; this.player.place(0, 5); this.rig.setShot('field', 1.9); ui.set({ phase: 'run', cycle: c }); this.director.begin(c); if (!this.decoy.own) ui.note((W) => [W.decoy.name, W.decoy.how], '#a9b6ff'); this.decoy.own = true; this.lamplight(); this.vow.begin(); }
  pickCard(c: Card) { applyCard(c.id, this.mods); this.arts.took(c.id); this.forge.refresh(); this.cardsTaken.push(c); if (c.id === 'body') this.player.hp = this.player.maxHp; this.sound.play('ui'); this.input.clear(); ui.set({ phase: 'run', taken: [...this.cardsTaken], cards: [] }); ui.note((W) => W.cards[c.id].name, c.el ? ELEMENTS[c.el].color : undefined); this.director.cardPicked(); }
  /** One of two roads. */
  takeRoad(r: RoadId) { if (ui.get().phase !== 'draft' || !ui.get().roads.includes(r)) return; this.sound.play('ui'); this.input.clear(); ui.set({ phase: 'run', roads: [] }); this.director.take(r); }
  clearRun() { this.sense?.cut(); this.ward?.clear(); this.coil?.clear(); this.drill?.clear(); this.finish?.clear(); this.rally?.clear(); this.vow?.end(); this.grove?.clear(); this.crest?.clear(); this.river?.clear(); this.wheel?.clear(); this.serpent?.clear(); this.trek?.clear(); this.lesson?.end(); for (const f of this.foes) { f.park(); this.pool.push(f); } this.foes = []; this.tokens = 0; this.boss?.park(); this.shots?.clear(); this.spells?.clear(); this.tribulation?.clear(); this.shared?.uWet.value.set(0, 0); this.pools?.clear(); this.edicts?.clear(); this.craft?.clear(); this.rifts?.clear(); this.pillars?.clear(); this.formation?.clear(); this.remnant?.clear(); this.chips?.clear(); this.decoy?.clear(); this.brink?.clear(); this.fx?.clear(); this.cache?.clear(); this.parley?.clear(); this.hud.hush(); this.freeze = 0; this.slowT = 0; this.inFight = false; this.focusBoss = false; this.fadeTo = 0; this.letterTo = 0; if (this.post) { this.post.fade = 0; this.post.letter = 0; } this.hud.boss(false); this.input.clear(); this.input.virtual = null; }
  onPlayerDeath() { this.inFight = false; this.spells.after(1.5, () => ui.set({ phase: 'dead', stats: { ...this.stats, lamp: this.vow.fate, deeds: this.deeds.fresh } })); }

  /** Somebody new, ready for later. */
  keep(f: Mob) { f.park(); this.pool.push(f); }
  breed(k: EnemyKind): Mob { return k === 'beast' ? new Beast(this) : new Foe(this, k); }
  spawn(kind: SoldierKind, x: number, z: number, scale: number): Foe; spawn(kind: 'beast', x: number, z: number, scale: number): Beast; spawn(kind: EnemyKind, x: number, z: number, scale: number): Mob;
  spawn(kind: EnemyKind, x: number, z: number, scale: number): Mob { const i = this.pool.findIndex((f) => f.kind === kind); const f = i >= 0 ? this.pool.splice(i, 1)[0]! : this.breed(kind); V.set(x, 0, z); this.confine(V, 0.6); f.spawn(V.x, V.z, scale); this.foes.push(f); return f; }
  /** Set somebody down who is there to talk. */
  invite(kind: SoldierKind, x: number, z: number, yaw: number, scale: number): Foe { const i = this.pool.findIndex((f) => f.kind === kind), f = (i >= 0 ? this.pool.splice(i, 1)[0]! : this.breed(kind)) as Foe; f.wait(x, z, yaw, scale); this.foes.push(f); return f; }
  targets(): Target[] { const b = this.targetsBuf; b.length = 0; for (const f of this.foes) if (f.alive && f.st !== 'enter') b.push(f); if (this.boss.alive && this.boss.st !== 'intro' && this.boss.st !== 'gone') b.push(this.boss); if (this.ward.alive) b.push(this.ward); if (this.rally.alive) b.push(this.rally); return b.slice(); }
  /** Whoever stands closest. Things are left out: they have to be aimed at. */
  nearest(p: THREE.Vector3, r: number) { let best: Target | null = null, d = r; for (const t of this.targets()) { if (t.thing || t.unseen) continue; const q = hyp(t.pos.x - p.x, t.pos.z - p.z); if (q < d) { d = q; best = t; } } return best; }
  get edge() { return stageRadius(this.stage); }
  /** What stands in the way on this ground: x, z and radius of each. */
  get solids(): readonly number[][] { return this.stage === 'field' ? this.kit.colliders : this.stage === 'peak' ? this.kit.peakColliders : this.stage === 'dell' ? this.dell.colliders : this.stage === 'ledge' ? this.ledge.colliders : this.stage === 'court' ? this.court.colliders : this.stage === 'wall' ? this.wall.colliders : this.stage === 'marsh' ? this.marsh.colliders : NONE; }
  /** What one can be thrown against. */
  get walls(): readonly number[][] { return this.stage === 'peak' ? this.kit.peakWalls : this.solids; }
  /** How deep the mist lies below the edge. */
  get haze() { return this.stage === 'court' ? -0.46 : this.stage === 'ledge' ? -3.2 : this.stage === 'wall' ? -9 : -8; }
  /** Nothing underfoot any more. */
  over(x: number, z: number) { if (this.stage === 'ledge') return x > this.ledge.edge(z) + 0.6; if (this.stage === 'court') return z < -this.court.rim(x) - 1.2; if (this.stage === 'wall') return this.wall.over(x, z); if (this.stage !== 'peak') return false; const b = this.kit.peakBrink, n = b.length, q = (Math.atan2(-z, x) / (Math.PI * 2)) * n; return n > 0 && hyp(x, z) > b[((Math.round(q) % n) + n) % n]!; }
  /** How far somebody stands beyond where feet may go. */
  beyond(p: THREE.Vector3, r: number) { return Math.max(0, hyp(p.x, p.z) + r - this.edge, this.stage === 'court' ? r + 0.25 - this.court.rim(p.x) - p.z : this.stage === 'wall' ? this.wall.beyond(p.x, p.z, r) : 0); }
  /** Keep whoever is `r` metres wide where feet may go, or no more than `loose` metres beyond it. */
  confine(p: THREE.Vector3, r: number, loose = 0) { const R = this.edge + loose - r, l = hyp(p.x, p.z); if (l > R) { p.x *= R / l; p.z *= R / l; } if (this.stage === 'court') p.z = Math.max(p.z, r + 0.25 - loose - this.court.rim(p.x)); else if (this.stage === 'wall') this.wall.keep(p, r, loose); for (const c of this.solids) { const dx = p.x - c[0]!, dz = p.z - c[1]!, m = c[2]! + r, d = hyp(dx, dz); if (d < m && d > 1e-4) { p.x += (dx / d) * (m - d); p.z += (dz / d) * (m - d); } } }
  /** Time stands still under a blow. */ get still() { return this.freeze > 0; }
  stopTime(s: number) { this.freeze = Math.max(this.freeze, s * share('slow')); } slow(k: number, s: number) { this.slowK = k; this.slowT = s * share('slow'); }
  shock(p: THREE.Vector3, k: number) { const u = this.shared.uShock.value; u.x = p.x; u.y = p.z; this.shockT = 0; this.shockK = k; } ripple(p: THREE.Vector3, k: number) { this.fx.onRipple(p.x, p.z, k); }
  focusSmear(p: THREE.Vector3) { V.copy(p).project(this.rig.cam); this.post.center.set(V.x * 0.5 + 0.5, V.y * 0.5 + 0.5); }
  screenAngle(a: THREE.Vector3, b: THREE.Vector3) { const p = V.copy(a).project(this.rig.cam), x = p.x, y = p.y, q = W.copy(b).project(this.rig.cam); return Math.atan2(q.y - y, (q.x - x) * (this.w / this.h)); }
  /** The light it is, or is turning to. */ hour: MoodName = 'field';
  setMood(m: MoodName, secs: number) { this.hour = m; this.moodTo = MOODS[m]; if (secs <= 0) this.mood = cloneMood(MOODS[m]); this.moodRate = secs > 0 ? 2.6 / secs : 99; }
  setStage(s: Stage) { this.sense?.cut(); this.pools?.clear(); this.ward?.clear(); this.coil?.clear(); this.drill?.clear(); this.finish?.clear(); this.rally?.clear(); this.stage = s; const wet = s === 'boss'; this.field.group.visible = this.diorama.visible = this.backdrop.field.visible = s === 'field'; this.backdrop.peak.visible = s === 'peak'; for (const k of ['peak', 'altar', 'dell', 'wall', 'marsh', 'ledge', 'court', 'pavilion'] as const) if (this[k]) this[k].group.visible = s === k; this.altar?.end(); this.dell?.still(); this.field.sea.visible = s === 'field' || s === 'peak'; this.field.sea.position.y = s === 'peak' ? 4.5 : 0; this.flood.group.visible = this.backdrop.flood.visible = wet; this.fx.wet = wet; this.rifts.clear(); this.pillars.clear(); this.formation.clear(); this.river.clear(); this.wheel.clear(); this.serpent.clear(); this.remnant.clear(); this.chips.clear(); this.decoy.clear(); this.fx.scars.clear(); this.fx.decals.clear(true); this.flood.calm(); this.herbs.sow(s, this.open); }
  /** Room for a plant: clear of everything solid, off the seal, and not over the brink. */
  open = (x: number, z: number) => { const hard = this.stage === 'court' || this.stage === 'peak' ? NONE : this.solids; return !hard.some((c) => hyp(x - c[0]!, z - c[1]!) < c[2]! + 0.45) && (this.stage !== 'ledge' || x < this.ledge.edge(z) - 0.6) && (this.stage !== 'wall' || !this.wall.beyond(x, z, 0.5)); };

  /** Nothing moves on these screens, but for the sky over the pavilion. */
  private calm(p: Phase) { return STILL.has(p) && !(p === 'victory' && this.stage === 'pavilion'); }
  private frame = (now: number) => { this.raf = requestAnimationFrame(this.frame); this.joy.poll(now); if (this.manual) { this.pace.start((this.last = now)); return; } const step = this.pace.step(now, this.calm(ui.get().phase)); if (step < 0) return; const real = Math.min(0.25, step); this.last = now; if (!this.pace.resting) { this.avg = damp(this.avg, real * 1000, 1.6, real); this.fps = 1000 / this.avg; } const n = Math.max(1, Math.round(this.speed)); for (let i = 0; i < n; i++) this.tick(Math.min(0.05, real)); if (!(this.probe & 1)) this.render(); if (!this.pace.resting) this.adapt(real); };
  private adaptT = 0;
  /** A phone that saves power gives a page 30 frames a second however little it draws, and blurring the picture would gain nothing. So before the first cut at that pace, every other frame of a few is left undrawn: if none of them comes any sooner, the pace is `held` from outside. */
  private held = false; private probe = 0; private quick = 0; private asked = -60;
  /** Hold frame rate by trimming resolution first; never above the DPR cap. */
  /** Resolution scaling. Hitches are ignored, sustained load steps down, and a clean stretch steps back up with a growing back-off after each failed try. */
  private adapt(dt: number) {
    if (this.probe) { if (dt < 0.025) this.quick++; if (!--this.probe) { this.held = this.quick < 3; this.asked = this.last / 1000; } return; }
    if (this.time < 3 || dt > 0.1) { this.adaptT = 0; return; } this.adaptT += dt; if (this.held && this.avg < 25) this.held = false; const pace = this.held ? 33.3 : 16.7, lo = Math.min(this.cap, Math.max(0.75, Math.sqrt(4.5e5 / (this.w * this.h)))), slow = this.avg > pace + 4.3; this.slowFor = slow ? this.slowFor + dt : 0; this.cleanFor = this.avg < pace + 0.9 ? this.cleanFor + dt : 0; if (this.adaptT < 1.5) return;
    if (!this.held && this.slowFor > 1.2 && this.avg > 31 && this.avg < 36 && this.last / 1000 - this.asked > 20) { this.probe = 14; this.quick = 0; return; }
    let d = this.dpr; if (this.slowFor > 1.2) { d = Math.max(lo, d - 0.15); if (this.raised) this.backoff = Math.min(60, this.backoff * 2); this.raised = false; } else if (this.cleanFor > this.backoff && d < this.cap) { d = Math.min(this.cap, d + 0.15); this.raised = true; }
    if (this.opt.auto && this.lands.done /* what slows it down now may be the building, and a level once lost stays lost */ && this.dpr <= lo + 0.01 && this.slowFor > 4 && ui.get().level !== 'low') { this.grade(ui.get().level === 'high' ? 'medium' : 'low', true); return; } // fewer pixels were not enough
    if (Math.abs(d - this.dpr) > 0.01) { this.dpr = d; this.adaptT = this.slowFor = this.cleanFor = 0; this.resize(); }
  }
  /** Deterministic stepping for tests and scripted captures. */
  step(frames: number, dt = 1 / 60) { for (let i = 0; i < frames; i++) this.tick(dt); this.render(); }
  scene_(name: SceneName) { return stageScene(this, name); }

  tick(rdt: number) {
    if (ui.get().phase === 'tree') { this.sound.scene('well', 0, 0, false, rdt); this.sound.music('well'); this.well.update(rdt); this.post.apply(MOODS.well, this.time, rdt); return; }
    const phase = ui.get().phase, running = !this.calm(phase); let dt = running ? rdt : 0; if (this.opt.keep) this.well.wake(phase === 'menu' || phase === 'dead' || phase === 'victory'); if (this.freeze > 0 && running) { this.freeze -= rdt; dt = rdt * 0.015; } else if (this.slowT > 0 && running) { this.slowT -= rdt; dt = rdt * this.slowK; } dt *= this.sense.pace;
    this.time += dt; this.shared.uTime.value = this.time; if (phase === 'run') { this.stats.time += dt; this.input.tick(rdt); this.updateAim(); this.bot?.update(dt); this.sense.update(rdt); this.trek.update(rdt); this.director.update(dt); this.vow.update(dt); this.grove.update(dt); this.lesson.update(dt); } else if (phase === 'talk') this.parley.update(dt); else if (phase === 'draft') this.player.iframes = Math.max(this.player.iframes, 0.3); // the world lives on behind the slips, but nothing may hurt
    if (phase !== 'run' && this.vow.fate && dt > 0) this.lesson.lamps.update(dt, this.fx, this.player.pos);
    this.player.update(dt); this.finish.update(dt); const their = dt * this.finish.still; for (let i = this.foes.length - 1; i >= 0; i--) { const f = this.foes[i]!; f.update(their * this.ward.drag(f)); if (f.st === 'gone') { f.park(); this.foes.splice(i, 1); this.pool.push(f); } } this.boss.update(their); this.spells.update(dt); this.crest.update(dt); this.river.update(dt); this.wheel.update(dt); this.serpent.update(dt); this.shots.update(their); this.craft.update(their); if (dt > 0) this.tribulation.update(their); this.pools.update(their); this.edicts.update(their); this.rifts.update(their); this.pillars.update(their); this.formation.update(dt); this.remnant.update(their); this.chips.update(dt); this.decoy.update(dt); this.ward.update(dt); this.rally.update(their); this.coil.update(dt); this.drill.update(their); this.brink.update(dt); this.fx.updateSouls(this.player.pos, dt, (v) => this.player.gain(v)); this.cache.update(dt); this.player.ghosts.update(dt); this.sense.feed(dt); this.herbs.update(dt, this.sense.k);
    const p = this.player.pos; this.ring.x = p.x; this.ring.z = p.z; this.ring.y = this.stage === 'boss' ? 0.16 : 0.13; const eye = this.sense.focus, wide = this.sense.ring; this.ring.sx = this.ring.sz = Math.max(wide, 0.1); this.ring.alpha = this.player.state === 'dead' || this.player.state === 'rest' || phase === 'menu' || !wide || this.stage === 'boss' /* [ref 81 s] none on the water */ ? 0 : 0.85; this.ring.color.lerpColors(RING, LIT, this.pillars.lent.glow); if (dt > 0) this.fx.wall += rdt; this.fx.update(dt);
    let en: THREE.Vector3 | null = null; let k = 0; const ts = this.targets().filter((t) => !t.thing && !t.unseen); if (this.focusBoss) { en = this.boss.pos; k = 1; } else if (ts.length && phase !== 'menu') { W.set(0, 0, 0); let sum = 0; for (const t of ts) { const q = 1 / (2 + t.pos.distanceTo(p)); W.addScaledVector(t.pos, q); sum += q; } en = W.multiplyScalar(1 / sum); k = this.stage === 'boss' ? 0.34 : 0.17; if (en.distanceTo(p) > 14) k *= 14 / en.distanceTo(p); }
    if (eye) this.rig.update(eye, null, 0, this.sense.vel, rdt, this.sense.follow); else if (this.stage === 'pavilion') this.rig.update(this.pavilion.eye, null, 0, W.set(0, 0, 0), rdt); else if (this.finish.eye) this.rig.update(this.finish.eye, null, 0, W.set(0, 0, 0), rdt); else if (phase !== 'menu') this.rig.update(p, en, k, this.player.vel, rdt); else this.rig.update(V.set(-1.5 + Math.sin(this.time * 0.12) * 0.4, 0, 3.5), null, 0, W.set(0, 0, 0), rdt); this.beds.thin(1 - 0.6 * this.rig.back);
    this.atmosphere(rdt, dt); this.syncHud(rdt, phase);
  }
  private updateAim() { const i = this.input; if (!i.aimWithMouse) return; V.set(i.mx, i.my, 0.5).unproject(this.rig.cam).sub(this.rig.cam.position).normalize(); if (V.y < -0.02) { const t = -this.rig.cam.position.y / V.y; this.player.aim.copy(this.rig.cam.position).addScaledVector(V, t).setY(0); } }
  private atmosphere(rdt: number, dt: number) {
    const m = this.mood, s = this.shared; blendMood(m, this.moodTo, 1 - Math.exp(-this.moodRate * rdt)); this.lightning = Math.max(0, this.lightning - rdt * 4.5); const fl = this.lightning * share('flash'), f = this.rig.orbit ? this.player.pos : this.rig.focus;
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI + fl * 0.9; SUN.copy(m.sunDir).normalize(); const half = this.stage === 'boss' ? 24 : 17, c = this.sun.shadow.camera; if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); } const tx = (half * 2) / this.sun.shadow.mapSize.x * 8; this.sun.target.position.set(Math.round(f.x / tx) * tx, 0, Math.round((f.z - 2) / tx) * tx); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 42);
    this.hemi.color.copy(m.sky); this.hemi.groundColor.copy(m.gnd); this.hemi.intensity = m.hemiI * (this.rig.shot === 'reveal' ? 2.1 : 1) + fl * 0.55; const fog = this.scene.fog as THREE.FogExp2; fog.color.copy(m.fog); fog.density = damp(fog.density, m.fogD * (this.rig.shot === 'tidal' ? 0.26 : this.rig.shot === 'reveal' ? 0.72 : 1), this.rig.shot === 'reveal' ? 99 : 3, rdt); /* the storm sea carries its own haze */ s.uGobo.value = m.gobo; s.uMist.value.copy(m.mist); if (this.stage === 'altar') s.uFogLow.value.set(-30, -9, 0); else s.uFogLow.value.set(-16, 3, 0); s.uFogLow.value.z = m.low; const T = this.tribulation; s.uWind.value = m.wind * (1 + STORM.wind * T.fury); s.uRace.value = T.race; s.uSheet.value.copy(T.sheet); { const w = s.uWet.value, to = Math.min(1, T.fury * WET.soak); w.x = to > w.x ? damp(w.x, to, WET.rate, dt) : Math.max(0, w.x - dt / WET.dry); w.y = T.fury > 0.02 ? Math.min(1, m.rain * (1 + STORM.rain * T.fury)) : 0; } this.flood.glint.value.copy(m.sun).multiplyScalar(m.sunI * 0.28);
    this.sky.set(m.top, m.hor, m.ember, m.sunDir, m.storm, fl); this.sky.weather(this.rig.focus, m.rain * (1 + STORM.rain * T.fury), m.motes, m.mote, this.h * this.dpr); this.field.setCloud(m.cloudA, m.cloudB, m.hor); this.backdrop.update(this.time, m.hor, m.sky); this.altar?.update(dt, this.player.pos); this.dell?.update(dt); this.wall?.update(dt);
    const b = this.boss, storm = b.tideOn && b.alive; this.sky.bank = this.stage === 'boss' ? 1 : 0; this.sky.gale = this.flood.sea.value.z; this.backdrop.place(this.rig.shot); this.flood.update(this.player.pos, storm, dt, this.rig.shot === 'reveal', b.phase === 3); const wb = this.flood.bodies.value; wb[0]!.set(this.player.pos.x, this.player.pos.z, 1); wb[1]!.set(b.pos.x, b.pos.z, b.alive ? Math.max(0, 1 - b.pos.y * 0.25) : 0); for (const [i, q] of b.twins.entries()) wb[2 + i]!.set(q.x, q.z, b.split); V.copy(b.pos).setY(b.pos.y + 2.1).project(this.rig.cam); const fr = this.post.flare, seen = storm && V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; if (seen) { fr.x = V.x * 0.5 + 0.5; fr.y = V.y * 0.5 + 0.5; } fr.z = damp(fr.z, seen ? 0.72 + 0.28 * Math.sin(this.time * 9) : 0, 4, rdt);
    this.shockT += dt; s.uShock.value.z = this.shockT * 15; s.uShock.value.w = Math.max(0, 1 - this.shockT / 0.75) * this.shockK; const eye = this.sense.focus; s.uHero.value.copy(eye ?? this.player.pos).setY(1); const ps = s.uPush.value; ps[0]!.set(this.player.pos.x, 0, this.player.pos.z, 0.85 + this.player.vel.length() * 0.03); for (let i = 1; i < 8; i++) { const t = this.foes[i - 1]; if (t && t.st !== 'gone') ps[i]!.set(t.pos.x, 0, t.pos.z, t.radius > 1 ? 1.9 : 0.8); else ps[i]!.w = 0; } if (eye && !ps[7]!.w) ps[7]!.set(eye.x, 0, eye.z, 0.9);
    { const q = this.grove; this.post.rip.w = 0; if (q.k > 0 && this.spot(q.pos.x, q.pos.y, q.pos.z)) this.post.rip.set(this.sx / this.w, 1 - this.sy / this.h, GROVE.wide, q.k); }
    this.post.sense = this.sense.k; if (eye) { V.copy(this.sense.pos).project(this.rig.cam); this.post.wisp.set(V.x * 0.5 + 0.5, V.y * 0.5 + 0.5, this.sense.shine); }
    this.post.fade = damp(this.post.fade, this.fadeTo, 7, rdt); this.post.letter = damp(this.post.letter, this.letterTo, 4, rdt); this.post.apply(m, this.time, rdt);
    const ph = ui.get().phase; this.sound.scene(this.hour === 'moon' || this.hour === 'fieldNight' ? 'night' : this.stage, m.wind * (1 + STORM.wind * T.fury), m.rain * (1 + STORM.rain * T.fury), ph !== 'menu' && STILL.has(ph), rdt); this.sound.music(this.cue(ph), this.drill.on);
  }
  /** Which part of the story this is, for the music. */
  private cue(ph: Phase): Cue {
    if (ph === 'dead') return 'fallen'; if (ph === 'victory') return 'won'; if (ph === 'menu') return 'calm'; if (ph === 'loading' || ph === 'error') return 'none'; const b = this.boss;
    if (this.lesson.on) return 'night'; if (this.tribulation.active) return 'trial'; if (b.alive && b.st !== 'intro' && b.st !== 'gone') return b.phase === 1 ? 'act1' : b.phase === 2 ? 'act2' : 'act3';
    if (!this.inFight) return 'calm'; return this.foes.some((f) => f.alive && f.elite && f.st !== 'guest') ? 'elite' : 'fight';
  }
  private syncHud(rdt: number, phase: string) {
    const h = this.hud, p = this.player; h.cls('root', 'cine', this.boss.st === 'intro' || this.lesson.over || this.stage === 'pavilion'); h.tick(rdt); h.arm(p.arm); h.craft(this.craft.away); h.lent(this.pillars.lent.left > 0); { const l = this.lesson; h.form(l.on && phase === 'run', l, this.vow.on); } h.hp(p.hp / p.maxHp, (this.brink.on && this.brink.t > BRINK.rise ? Math.min(p.hp + this.brink.owed, p.maxHp * BRINK.safe) : p.lag) / p.maxHp, p.segments); h.thread(this.brink.spun, this.brink.on, this.brink.beat, this.brink.left / BRINK.time); h.gauge(p.gaugeMax === Infinity ? 1 : p.gauge / p.gaugeMax, p.ascendant); h.ember(this.stage === 'boss' && this.boss.phase === 2 && this.boss.alive); h.pips(p.slots, Math.floor(p.charge + 1e-3) + p.woven.length, p.woven, this.tribulation.rod.ready, p.ready); const rise = phase === 'run' && this.director.mayBreak && !this.cache.near && !this.sense.on, touch = ui.get().touch; h.prompt(rise);
    let n = 0; if (phase === 'run') for (const f of this.foes) { if (!f.alive || f.st === 'enter' || n >= 10) continue; V.copy(f.pos).setY((f.kind === 'beast' ? f.height : f.top) + 0.42).project(this.rig.cam); h.bar(n++, V.z < 1 && Math.abs(V.x) < 1.1, (V.x * 0.5 + 0.5) * this.w, (0.5 - V.y * 0.5) * this.h, Math.max(0, f.hp / f.max), f.elite, f.flareT > 0, f.stunT > 0, f.kind === 'beast' ? f.posture : -1, f.kind === 'beast' ? '' : f.edict); } for (; n < 10; n++) h.bar(n, false);
    const c = this.cache; if (phase === 'run' && c.near && p.state === 'free') { V.copy(c.pos).setY(0.05).project(this.rig.cam); h.collect(true, (V.x * 0.5 + 0.5) * this.w, (0.5 - V.y * 0.5) * this.h); } else h.collect(false);
    const o = phase === 'run' && this.parley.near && !c.near ? this.parley.host : null; if (o) { V.copy(o.pos).setY(0.05).project(this.rig.cam); h.greet(true, (V.x * 0.5 + 0.5) * this.w, (0.5 - V.y * 0.5) * this.h); } else h.greet(false);
    this.plates(phase === 'run' || phase === 'paused'); if (touch) h.act(phase === 'run' && this.sense.on ? (this.sense.near ? 'steal' : '') : phase === 'run' && c.near ? 'collect' : o ? 'talk' : rise ? 'break' : '');
    this.marks.update(phase === 'run', rdt, this.w, this.h, touch); this.reach.update(rdt, phase === 'run');
    const b = this.boss; h.boss(b.st !== 'gone' && b.st !== 'intro' && phase !== 'menu', b.hp / b.max, b.lag / b.max, b.phase, b.posture / BOSS.posture, b.openT / BOSS.open, b.burnT / (2.5 * this.mods.burn), b.markT / 6); if ((this.dbgT -= rdt) < 0) { this.dbgT = 0.25; const i = this.renderer.info; if (ui.get().debug) h.text('dbg', `${this.fps.toFixed(0)} fps  ${this.avg.toFixed(1)} ms\n${i.render.calls} draws  ${(i.render.triangles / 1000).toFixed(0)}k tris\n${i.memory.geometries} geo  ${i.memory.textures} tex  ${i.programs?.length ?? 0} prog\ndpr ${this.dpr.toFixed(2)}  ${this.w}x${this.h}\nfoes ${this.foes.length}  fx ${this.fx.parts.count}  ${this.rig.shot}`); }
  }
  private sx = 0; private sy = 0;
  /** Where a point falls on the screen, or false when it is outside. */
  private spot(x: number, y: number, z: number, room = 1.08) { V.set(x, y, z).project(this.rig.cam); this.sx = (V.x * 0.5 + 0.5) * this.w; this.sy = (0.5 - V.y * 0.5) * this.h; return V.z < 1 && Math.abs(V.x) < room && Math.abs(V.y) < room; }
  /** [ref 56.2 and 202.8 s] What the spirit sees is labelled: herbs with plates, foes with their realm. */
  private plates(live: boolean) {
    const h = this.hud, s = this.sense, on = live && s.on && this.grove.st !== 'shut'; h.cls('root', 'sensing', on && s.st !== 'back'); h.cls('pad', 'away', on); h.cls('sense', 'rest', !on && !s.ready); let n = 0, m = 0, read = false, near = false;
    if (on) {
      for (const q of this.herbs.list) { const mine = q === s.read; if ((n >= PLATES.herbs && !mine) || !this.spot(q.x, HERBS[q.id].h + 0.5, q.z)) continue; if (mine) { read = true; h.read(true, this.sx, this.sy, q.id, q.got); } else h.herb(n++, true, this.sx, this.sy, q.id, q.got); }
      for (const f of this.foes) { if (m >= PLATES.souls || f.st === 'enter' || (!f.alive && f.st !== 'guest') || !this.spot(f.pos.x, f.height + 0.42, f.pos.z)) continue; const hot = f === s.near; h.soul(m++, true, this.sx, this.sy, f.kind, hot, f.openT); if (hot) { near = true; h.steal(true, this.sx, this.sy); } }
    } for (; n < PLATES.herbs; n++) h.herb(n, false); for (; m < PLATES.souls; m++) h.soul(m, false); if (!read) h.read(false); if (!near) h.steal(false);
    const w = this.ward; /* [ref 53.6 s] over the eye of a formation: its bar at once, its name and its rule once the spirit is close; the body, which cannot read, sees the bar alone */ if (live && w.standing && (w.found || (on && s.k > 0.5)) && this.spot(w.pos.x, w.y + 0.95, w.pos.z, 1.2)) h.ward(true, this.sx, this.sy, w.hp, w.max, w.grade, on && w.near, w.flareT > 0); else h.ward(false);
    const q = this.grove; h.rift(on && q.waiting && s.k > 0.5 && this.spot(q.pos.x, q.pos.y, q.pos.z), this.sx, this.sy);
  }
  /** How they would lie upside down on still water: the hero first, then whoever he fights there. */
  mirror(who: readonly { h: { root: THREE.Object3D }; pos: THREE.Vector3 }[]) { this.shades.render(this.renderer, this.rig.cam.position, who.map((b) => ({ root: b.h.root, pos: b.pos }))); }
  render() { if (this.see) return; this.renderer.info.reset(); if (this.flood.glass.value > 0.01) this.mirror([this.player, this.boss]); this.post.render(); }
  snapshot() { const i = this.renderer.info, p = this.player; return { phase: ui.get().phase, wave: ui.get().wave, realm: REALMS[p.realm]!.id, hp: p.hp, maxHp: p.maxHp, gauge: p.gauge, charge: p.charge, woven: [...p.woven], state: p.state, weapon: p.arm, fit: { ...this.forge.fit[p.arm] }, blade: { ...p.w.stat }, parts: this.forge.owned.length, stones: this.stones, relics: this.relics.length, ring: this.cache.on, sense: { st: this.sense.st, k: this.sense.k, used: this.sense.used }, herbs: { all: this.herbs.list.length, got: this.herbs.list.filter((h) => h.got).length }, stage: this.stage, foes: this.foes.filter((f) => f.alive).length, bossHp: this.boss.st === 'gone' ? 0 : this.boss.hp, bossState: this.boss.st, bossPhase: this.boss.phase, boltsLeft: this.tribulation.left, held: this.tribulation.held, rifts: this.rifts.list.length, serpent: { on: this.serpent.on, t: this.serpent.t, bit: this.serpent.bit }, wheel: { on: this.wheel.on, t: this.wheel.t, beat: this.wheel.beat }, river: { on: this.river.on, t: this.river.t, met: this.river.met }, formation: { on: this.formation.on, way: this.formation.way, t: this.formation.t, beat: this.formation.beat }, brink: { spun: this.brink.spun, on: this.brink.on, left: this.brink.left }, drill: { on: this.drill.on, of: this.drill.size, answered: this.drill.answered, held: this.drill.held, broken: this.drill.broken }, light: { fallen: this.pillars.fallen, turned: this.pillars.turned, back: !!this.pillars.way, kept: this.pillars.lent.left > 0, lent: this.pillars.lent.used }, lesson: { on: this.lesson.on, form: this.lesson.on ? this.lesson.id : '', done: this.lesson.done, sealed: this.lesson.sealed.size }, ward: { st: this.ward.st, found: this.ward.found, left: this.ward.hp, of: this.ward.max }, coil: { st: this.coil.st, lit: this.coil.lit, woke: this.coil.woke }, scars: this.fx.scars.count, threads: this.fx.threads.count, stats: { ...this.stats }, time: this.time, fps: this.fps, calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0, dpr: this.dpr }; }

  dispose() {
    this.dead = true; this.see?.(); cancelAnimationFrame(this.raf); document.removeEventListener('visibilitychange', this.away); this.canvas.removeEventListener('webglcontextlost', this.gone); this.canvas.removeEventListener('webglcontextrestored', this.back); this.ro?.disconnect(); this.input.detach(); this.joy.dispose(); this.sound.dispose(); this.rig?.dispose(); for (const f of [...this.foes, ...this.pool]) f.h.dispose(); this.foes = []; this.pool = []; this.player?.h.dispose(); this.boss?.h.dispose(); this.sun.shadow.dispose(); this.sun.dispose(); this.hemi.dispose(); this.post?.dispose(); this.res.dispose(); this.scene.clear(); if (this.renderer) { this.renderer.renderLists.dispose(); const left = { ...this.renderer.info.memory }; this.renderer.dispose(); return left; } return null;
  }
}
