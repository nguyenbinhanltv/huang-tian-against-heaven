import type { Game } from './Game';
import { ui } from './store';
import type { Element } from './tuning';
import { rng } from './util';

export type SceneName = 'stance' | 'combo' | 'dash' | 'parry' | 'chain' | 'bladerain' | 'tribulation' | 'breakthrough' | 'reveal' | 'boss' | 'tidal' | 'elite' | 'needles' | 'bloodstep';
export const SCENES: SceneName[] = ['stance', 'combo', 'dash', 'parry', 'chain', 'bladerain', 'tribulation', 'breakthrough', 'reveal', 'boss', 'tidal', 'elite', 'needles', 'bloodstep'];
/** Which staged scene to show beside each annotated trailer frame. */
export const SHOT_SCENE: Record<string, SceneName> = { 'field-idle': 'stance', 'field-stance': 'stance', 'hit-streak': 'combo', 'counter-smear': 'parry', 'blade-rain': 'bladerain', 'elite-duel': 'elite', 'elite-needles': 'needles', 'elite-bloodstep': 'bloodstep', 'boss-reveal': 'reveal', 'boss-duel': 'boss', 'boss-wave': 'tidal', 'fire-burst': 'chain', 'ring-chain': 'chain', 'violet-cut': 'combo', 'bolt-column': 'chain', meditation: 'breakthrough', 'tribulation-start': 'tribulation', 'tribulation-red': 'tribulation', 'wire-hold': 'elite', 'tell-glint': 'elite', 'parry-gold': 'parry', 'slash-crimson': 'elite', exchange: 'combo', 'counter-hit': 'parry', 'shock-ring': 'chain', 'slash-tear': 'elite' };

/** Seeded setups for captures and the reference inspector. Returns how many 60 Hz frames to step to the key moment. */
export function stageScene(g: Game, name: SceneName): number {
  g.startRun(1234); g.director.hold(); rng.seed(4242); const p = g.player; g.inFight = true; g.rig.setShot('field', 2, true); g.rig.snapTo(p.pos); p.charge = p.slots; g.mods.charge = 0.5; ui.set({ wave: 'Scene: ' + name });
  const settle = (n = 70) => { for (let i = 0; i < n; i++) g.tick(1 / 60); g.hud.hush(); }, realm = (r: number) => { p.realm = r; p.hp = p.lag = p.maxHp; p.charge = p.slots; ui.set({ realm: r }); }, at = (x: number, z: number, yaw = Math.PI) => { p.place(x, z, yaw); g.rig.snapTo(p.pos); }, aim = (x: number, z: number) => { g.input.aimWithMouse = false; p.aim.set(x, 0, z); };
  switch (name) {
    case 'stance': { at(-3.2, 13); g.spawn('spear', 1.8, 7.6, 1); g.spawn('caster', -8.5, 7.5, 1); realm(1); settle(80); p.charge = 2; return 1; }
    case 'combo': { at(-3, 12.4); realm(1); const f = g.spawn('spear', -4.4, 10.6, 3); settle(60); f.stunT = 3; f.st = 'stun'; aim(f.pos.x, f.pos.z); for (let i = 0; i < 46; i++) { g.input.press('attack'); g.tick(1 / 60); } return 5; }
    case 'dash': { at(-4, 13); g.spawn('spear', 3, 9, 1); settle(66); g.input.virtual = { x: 1, y: 0.35 }; for (let i = 0; i < 8; i++) g.tick(1 / 60); g.input.press('dash'); return 10; }
    case 'parry': { at(-3, 12.5); realm(1); const f = g.spawn('spear', -3.6, 10.3, 2); g.spawn('spear', 2.5, 7, 1); settle(58); f.pos.set(-3.8, 0, 10.6); (f as unknown as { begin(m: string, s: number): void }).begin('e_thrust', 1); for (let i = 0; i < 90 && f.strikeAt - f.t > 0.08; i++) g.tick(1 / 60); g.input.press('parry'); return 11; }
    case 'chain': { at(-2, 13); realm(2); for (const [x, z] of [[-1, 8.4], [1.4, 9.6], [-3.6, 9], [0.6, 7]] as const) g.spawn('spear', x, z, 4); settle(62); aim(-0.6, 8.8); for (const e of ['talisman', 'thunder', 'blade', 'flame'] as Element[]) { p.charge = 1; p.weave(e); } g.input.press('release'); return 61; }
    case 'bladerain': { at(-2, 13.4); realm(2); for (const [x, z] of [[-1, 9], [1, 10], [-3, 9.6]] as const) g.spawn('spear', x, z, 4); settle(62); aim(-0.8, 9.6); for (const e of ['blade', 'flame'] as Element[]) { p.charge = 1; p.weave(e); } g.input.press('release'); return 40; }
    case 'tribulation': { g.setStage('peak'); at(6, 3.2); realm(2); g.spawn('captain', -2.5, -4, 2); g.spawn('caster', 3, -7, 3); g.setMood('tribulation', 0); g.rig.setShot('tribulation', 2, true); settle(60); p.god = true; g.tribulation.start(26, () => {}); for (let i = 0; i < 268; i++) g.tick(1 / 60); for (let i = 0; i < 400 && !(g.tribulation.struck < 0.05 && g.tribulation.struckAt > 4.5 && g.post.hurt < 0.03 && g.tribulation.left < 21); i++) { if (i % 40 === 0) p.iframes = 1; g.tick(1 / 60); } return 2; }
    case 'breakthrough': { g.setStage('peak'); at(0, -5.6); realm(1); g.setMood('rite', 0); g.rig.setShot('rite', 2, true); settle(30); p.rite(() => {}); return 105; }
    case 'reveal': { g.director.duelStage(); g.letterTo = 0; return 70; }
    case 'boss': { g.director.duelStage(); realm(2); g.letterTo = 0; p.place(3.4, 6); g.boss.pos.set(-4.4, 0, 0.6); g.director.duelFight(); g.rig.setShot('boss', 2, true); g.rig.snapTo(p.pos); p.hp = p.maxHp * 0.58; g.boss.hp = g.boss.max * 0.72; for (let i = 0; i < 60; i++) { g.boss.st = 'stalk'; (g.boss as unknown as { cd: number }).cd = 1; g.tick(1 / 60); } return 4; }
    case 'tidal': { g.director.duelStage(); realm(2); g.letterTo = 0; p.place(2, 10); g.boss.pos.set(-3, 0, -6); g.director.duelFight(); p.god = true; g.boss.hp = g.boss.max * 0.5; for (let i = 0; i < 214; i++) g.tick(1 / 60); return 1; }
    case 'needles': case 'bloodstep': { at(-5.4, 9.4, Math.PI * 0.6); realm(1); g.rig.setShot('elite', 2, true); const f = g.spawn('captain', -1, 10.6, 1.6); settle(58); f.pos.set(-1, 0, 10.6); p.god = true; f.bloodArt(); const end = name === 'needles' ? 0.5 : 0.78; for (let i = 0; i < end * 60; i++) g.tick(1 / 60); return 1; }
    case 'elite': { at(-5, 11, Math.PI * 0.75); realm(1); g.rig.setShot('elite', 2, true); const f = g.spawn('captain', -1.2, 11.6, 1.6); settle(58); f.pos.set(-1.6, 0, 11.4); (f as unknown as { begin(m: string, s: number): void }).begin('e_sweep', 0.95); p.god = true; for (let i = 0; i < 90 && f.strikeAt - f.t > -0.03; i++) g.tick(1 / 60); return 1; }
  }
}
