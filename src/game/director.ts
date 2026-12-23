import type { Game } from './Game';
import { ui } from './store';
import { REALMS, stageRadius, type EnemyKind, type Stage } from './tuning';
import { fill } from './loot';
import { draft } from './upgrades';
import { rng } from './util';

interface Step { enter(): void; update(dt: number): boolean }
/** `ring` grades what the last of a wave leaves on the ground. */
const WAVES: { name: string; zh: string; en: string; ring: 0 | 1 | 2; groups: EnemyKind[][] }[] = [
  { name: 'Vanguard', zh: '道友请留步', en: 'Fellow cultivator, stay a moment.', ring: 0, groups: [['spear', 'spear', 'spear'], ['spear', 'spear', 'caster']] },
  { name: 'Skirmish line', zh: '天兵再临', en: 'The heavenly host descends again.', ring: 1, groups: [['spear', 'spear', 'caster'], ['spear', 'spear', 'spear', 'caster', 'caster']] },
  { name: 'Banner captain', zh: '奉天讨逆', en: 'By heaven’s mandate, strike down the rebel.', ring: 1, groups: [['captain', 'spear', 'spear'], ['spear', 'spear', 'caster', 'caster']] },
  { name: 'Twin banners', zh: '天罗地网', en: 'Nets above, snares below.', ring: 2, groups: [['captain', 'caster', 'caster'], ['captain', 'spear', 'spear', 'caster']] },
];

/** Encounter flow: waves, drafts, tribulations, then the duel. Loops with a stronger host each cycle. */
export class Director {
  private steps: Step[] = []; private i = 0; private picked = false; inTrial = false; private scale = 1; private t = 0; private trialDone = false; private then: (() => void) | null = null; private early = false;
  constructor(private g: Game) {}
  begin(cycle: number) {
    this.scale = 1 + (cycle - 1) * 0.6; this.g.maxTokens = Math.min(4, 1 + cycle); this.inTrial = false; this.then = null; this.early = false; const w = WAVES.map((x) => this.wave(x)), start = this.g.player.realm; this.steps = cycle === 1 ? [w[0]!, this.draft(), w[1]!, this.trial(1), this.draft(true), w[2]!, this.trial(2), this.draft(true), w[3]!, this.draft(), this.duel()] : [w[1]!, this.draft(), w[2]!, this.trial(start + 1), this.draft(true), w[3]!, this.draft(), this.duel()]; this.i = 0; this.t = 0; this.steps[0]!.enter();
  }
  /** Jump straight to a step kind for scripted scenes. */
  hold() { this.steps = [{ enter() {}, update: () => false }]; this.i = 0; this.inTrial = false; }
  cardPicked() { this.picked = true; const f = this.then; this.then = null; f?.(); }
  /** Open the bamboo slips and carry on once one is taken. */
  offer(then: () => void) { const g = this.g, cards = draft(rng, g.cardsTaken); if (!cards.length) { then(); return; } this.then = then; g.input.clear(); g.hud.hush(); ui.set({ phase: 'draft', cards }); }
  /** Turn down the slips on offer for three others. */
  redraw() { ui.set({ cards: draft(rng, this.g.cardsTaken, ui.get().cards) }); }
  update(dt: number) {
    const s = this.steps[this.i]; if (!s) return; this.t += dt; const g = this.g; if (g.cache.near && g.input.take('break')) g.cache.collect(); else if (g.input.take('break') && g.player.ascendant && !this.inTrial && g.inFight && g.stage === 'field') this.trialBegin(); if (this.inTrial && !this.trialDone) return; if (this.inTrial && this.trialDone) { this.inTrial = false; }
    if (s.update(dt)) { this.i++; this.t = 0; this.steps[this.i]?.enter(); }
  }
  /** `more` keeps later fights as tight as they were before the hero carried treasures into them. */
  private ring(kinds: EnemyKind[], more = 1) { const p = this.g.player.pos, a0 = rng.range(0, 6.28); kinds.forEach((k, i) => { const a = a0 + (i / kinds.length) * 6.283 + rng.range(-0.3, 0.3), r = k === 'caster' ? 8.5 : 6.5; let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; const l = Math.hypot(x, z), R = stageRadius(this.g.stage) - 2.5; if (l > R) { x *= R / l; z *= R / l; } this.g.spells.after(i * 0.16, () => { if (ui.get().phase === 'run') this.g.spawn(k, x, z, this.scale * more); }); }); }
  private wave(w: (typeof WAVES)[number]): Step {
    let gi = 0, wait = 0, left = false; const g = this.g; return { enter: () => { gi = 0; wait = 1.1; left = false; g.inFight = true; g.setMood('field', 2); g.rig.setShot(w.groups[0]!.includes('captain') ? 'elite' : 'field', 1.4); g.hud.line(w.zh, w.en); ui.set({ wave: w.name }); }, update: (dt) => { wait -= dt; const alive = g.foes.filter((f) => f.alive).length; if (gi < w.groups.length && wait <= 0 && alive <= (gi ? 1 : 0)) { this.ring(w.groups[gi++]!, 1 + 0.1 * WAVES.indexOf(w)); wait = 1.4; } const last = gi >= w.groups.length && wait <= 0; if (last && !alive && !left) { left = true; g.cache.drop(g.foes[g.foes.length - 1]?.pos ?? g.player.pos, fill(w.ring, g.relics)); }
      const over = last && !g.foes.length && !g.fx.souls.length; if (over) g.inFight = false; return over && !g.cache.waiting; } };
  }
  /** `rite`: a breakthrough already offers one on the summit, so do not ask twice. */
  private draft(rite = false): Step { return { enter: () => { if (rite && this.early) { this.early = false; this.picked = true; return; } this.picked = false; this.offer(() => { this.picked = true; }); }, update: () => this.picked }; }
  /** Heavenly tribulation: omen, counted barrage with a few soldiers caught in it, then the breakthrough rite. */
  trialBegin() {
    const g = this.g, p = g.player, R = REALMS[p.realm]!; this.inTrial = true; this.trialDone = false; g.inFight = true; g.setMood('tribulation', 1.8); g.hud.line('劫云漫天', 'Tribulation clouds gather', 3.2); ui.set({ wave: 'Tribulation' });
    const go = () => { this.travel('peak', 5, 3); g.rig.setShot('tribulation', 2, true); g.tribulation.start(R.bolts, () => this.trialEnd()); if (!g.foes.some((f) => f.alive)) this.ring(p.realm >= 1 ? ['captain', 'spear', 'spear'] : ['spear', 'spear']); }; g.rig.setShot('omen', 1.7); g.spells.after(1.8, () => { g.fadeTo = 1; }); g.spells.after(2.35, go);
  }
  /** Swap stages under a black frame. Anyone still fighting comes along, keeping their place around the player. */
  private travel(s: Stage, x: number, z: number) { const g = this.g, p = g.player, from = p.pos.clone(); g.shots.clear(); g.setStage(s); p.place(x, z, p.yaw); p.iframes = Math.max(p.iframes, 0.8); for (const f of g.foes) if (f.alive) { f.pos.sub(from).add(p.pos); g.confine(f.pos, f.radius); } g.rig.snapTo(p.pos); g.fadeTo = 0; }
  trialEnd() {
    const g = this.g, p = g.player; if (p.state === 'dead') return; for (const f of g.foes) if (f.alive) f.takeHit({ dmg: 9999, dir: f.pos.clone().sub(p.pos).setY(0).normalize(), kind: 'bolt', el: 'thunder', heavy: true }); g.spells.after(0.9, () => { g.fadeTo = 1; }); g.spells.after(1.5, () => this.riteBegin()); }
  /** Alone on the mound: the hero gathers the qi of the storm, breaks through, and is offered an inheritance. */
  riteBegin() {
    const g = this.g, p = g.player; g.hud.hush(); this.travel('altar', 0, 0); p.yaw = Math.PI; g.setMood('rite', 0); g.rig.setShot('rite', 2, true); g.rig.setShot('riteWide', 0.55); g.altar.begin();
    p.rite(() => { p.realm = Math.min(REALMS.length - 1, p.realm + 1); p.gauge = 0; p.hp = p.maxHp; p.charge = p.slots; const from = REALMS[p.realm - 1] ?? REALMS[0], R = REALMS[p.realm]!; ui.set({ realm: p.realm }); g.hud.toast(R.full, `${R.en} attained`, '#e8e6ff'); g.spells.after(1.15, () => { ui.note('命元', `Life segments ${from.segments} → ${R.segments}`, '#ff9a8c'); ui.note('连珠', `Chain slots ${from.pips} → ${R.pips}`, '#a9a4ff'); this.offer(() => { this.early = true; g.spells.after(1.1, () => { g.fadeTo = 1; }); g.spells.after(1.7, () => { this.travel('field', 0, 5); g.setMood('field', 0); g.rig.setShot('field', 2, true); this.trialDone = true; }); }); }); });
  }
  private trial(realm: number): Step { const g = this.g; let started = false; return { enter: () => { started = false; if (g.player.realm < realm && realm < REALMS.length) { g.player.gauge = g.player.gaugeMax; this.trialBegin(); started = true; } }, update: () => { if (started) g.inFight = false; return true; } }; }
  /** The duel: fade to the flooded plain, ground-level reveal, then the fight. */
  private duel(): Step {
    const g = this.g; let st = 0, t = 0; return { enter: () => { st = 0; t = 0; g.fadeTo = 1; g.inFight = false; ui.set({ wave: 'Cheng Ying' }); }, update: (dt) => { t += dt; if (st === 0 && t > 0.8) { this.duelStage(); g.fadeTo = 0; st = 1; t = 0; } else if (st === 1 && t > 4.4) { this.duelFight(); st = 2; t = 0; } else if (st === 2 && g.boss.st === 'gone') { st = 3; t = 0; } else if (st === 3 && t > 1.2) { ui.set({ phase: 'victory', stats: { ...g.stats } }); st = 4; } return false; } };
  }
  duelStage() { const g = this.g; g.fx.clear(); g.shots.clear(); g.setStage('boss'); g.setMood('boss', 0); g.player.place(0, 13); g.player.hp = g.player.maxHp; g.boss.spawn(0, -3, this.scale * 1.25); g.focusBoss = true; g.rig.setShot('reveal', 2, true); g.rig.snapTo(g.boss.pos); g.letterTo = 0.115; g.hud.line('他们先说你死了，又说你是天魔', 'First they said you had died. Then they called you a demon.', 4); }
  duelFight() { const g = this.g; g.focusBoss = false; g.letterTo = 0; g.rig.setShot('boss', 1.6); g.inFight = true; g.boss.engage(); }
}
