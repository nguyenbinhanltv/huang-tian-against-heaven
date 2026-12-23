import type { Game } from './Game';
import { TREE, knot } from './arts';
import { ui } from './store';
import { PARTS } from './forge';
import { fill } from './loot';
import type { Element } from './tuning';
import { rng } from './util';

export type SceneName = 'stance' | 'combo' | 'dash' | 'parry' | 'chain' | 'bladerain' | 'tribulation' | 'breakthrough' | 'reveal' | 'boss' | 'tidal' | 'elite' | 'needles' | 'bloodstep' | 'sever' | 'spires' | 'sunder' | 'inheritance' | 'greatblade' | 'spear' | 'armoury' | 'forging' | 'ring' | 'loot' | 'dell' | 'unseal' | 'well' | 'meridians' | 'knot';
export const SCENES: SceneName[] = ['stance', 'combo', 'dash', 'parry', 'chain', 'bladerain', 'tribulation', 'breakthrough', 'reveal', 'boss', 'tidal', 'elite', 'needles', 'bloodstep', 'sever', 'spires', 'sunder', 'inheritance', 'greatblade', 'spear', 'armoury', 'forging', 'ring', 'loot', 'dell', 'unseal', 'well', 'meridians', 'knot'];
/** Which staged scene to show beside each annotated trailer frame. */
export const SHOT_SCENE: Record<string, SceneName> = { 'field-idle': 'stance', 'field-stance': 'stance', 'hit-streak': 'combo', 'counter-smear': 'parry', 'blade-rain': 'bladerain', 'elite-duel': 'elite', 'elite-needles': 'needles', 'elite-bloodstep': 'bloodstep', 'boss-reveal': 'reveal', 'boss-duel': 'boss', 'boss-wave': 'tidal', 'boss-sunder': 'sunder', 'boss-sever': 'sever', 'boss-spires': 'spires', 'fire-burst': 'chain', 'ring-chain': 'chain', 'violet-cut': 'combo', 'bolt-column': 'chain', 'well-whole': 'well', 'meridian-tree': 'meridians', 'knot-open': 'knot', meditation: 'breakthrough', inheritance: 'inheritance', 'tribulation-start': 'tribulation', 'tribulation-red': 'tribulation', 'wire-hold': 'elite', 'tell-glint': 'elite', 'parry-gold': 'parry', 'slash-crimson': 'elite', exchange: 'combo', 'counter-hit': 'parry', 'shock-ring': 'chain', 'slash-tear': 'elite', 'great-blade': 'greatblade', 'red-spear': 'spear', 'weapon-table': 'armoury', 'ring-drop': 'ring', 'ring-screen': 'loot', 'valley-seal': 'dell', 'seal-break': 'unseal' };

/** [ref 211.2, 212.5 and 214.6 s] The well whole, one stretch of the tree, and a knot in hand. The first vessel is mostly open, as it is in the trailer. */
function stageWell(g: Game, name: 'well' | 'meridians' | 'knot') {
  const open: string[] = [], add = (id: string) => { if (!open.includes(id)) open.push(id); }; for (const k of TREE.trunks[0]!.slice(0, 12)) add(k.id); for (const k of TREE.trunks[1]!.slice(0, 2)) add(k.id); for (const k of TREE.trunks[2]!.slice(0, 3)) add(k.id);
  for (const k of TREE.knots) if (k.art < 0 && !open.includes(k.id) && k.links.some((l) => open.includes(l)) && open.length % 5 !== 0) add(k.id); for (const a of [1, 3, 6, 9]) { add(`${a}g`); for (let i = 0; i < 3; i++) if (knot(`${a}c${i}`)) add(`${a}c${i}`); }
  g.toMenu(); g.arts.stage(open, 3); g.openTree(); g.well.update(0.001); if (name === 'well') { for (let i = 0; i < 84; i++) g.tick(1 / 60); return 1; }
  for (let i = 0; i < 95; i++) g.tick(1 / 60); g.well.settle(); if (name === 'knot') { const k = knot('0g')!; g.well.look('0g'); g.well.settle(); g.tick(1 / 60); const p = g.well.spot(k); g.well.point(p.x, p.y); g.well.hold(true); return 18; } return 30;
}

/** Seeded setups for captures and the reference inspector. Returns how many 60 Hz frames to step to the key moment. */
export function stageScene(g: Game, name: SceneName): number {
  if (name === 'well' || name === 'meridians' || name === 'knot') return stageWell(g, name);
  g.startRun(1234); g.director.hold(); rng.seed(4242); const p = g.player; g.inFight = true; g.rig.setShot('field', 2, true); g.rig.snapTo(p.pos); p.charge = p.slots; g.mods.charge = 0.5; ui.set({ wave: 'Scene: ' + name });
  const settle = (n = 70) => { for (let i = 0; i < n; i++) g.tick(1 / 60); g.hud.hush(); }, realm = (r: number) => { p.realm = r; p.hp = p.lag = p.maxHp; p.charge = p.slots; ui.set({ realm: r }); }, at = (x: number, z: number, yaw = Math.PI) => { p.place(x, z, yaw); g.rig.snapTo(p.pos); }, aim = (x: number, z: number) => { g.input.aimWithMouse = false; p.aim.set(x, 0, z); };
  switch (name) {
    case 'stance': { at(-3.2, 13); g.spawn('spear', 1.8, 7.6, 1); g.spawn('caster', -8.5, 7.5, 1); realm(1); settle(80); p.charge = 2; return 1; }
    case 'combo': { at(-3, 12.4); realm(1); const f = g.spawn('spear', -4.4, 10.6, 3); settle(60); f.stunT = 3; f.st = 'stun'; aim(f.pos.x, f.pos.z); for (let i = 0; i < 46; i++) { g.input.press('attack'); g.tick(1 / 60); } return 5; }
    case 'ring': case 'loot': { // the ring one of the fallen left, then what is inside it
      at(-2.6, 12.6); realm(1); for (const [x, z] of [[-3.6, 11.2], [-1.2, 10.4]] as const) { const f = g.spawn('spear', x, z, 1); settle(95); f.takeHit({ dmg: 9999, dir: f.pos.clone().sub(p.pos).setY(0).normalize(), kind: 'melee', heavy: true }); } settle(150); g.inFight = false; const haul = fill(2, [], [], ['vase', 'sprig', 'ginseng', 'dais', 'moat_blade']); haul.stones = 482; g.cache.drop(p.pos.clone().add({ x: -0.75, y: 0, z: -0.95 }), haul); p.yaw = Math.atan2(-0.75, -0.95); settle(60);
      p.hp = p.lag = p.maxHp * 0.42; if (name === 'loot') { g.cache.collect(); for (let i = 0; i < 120 && ui.get().phase === 'run'; i++) g.tick(1 / 60); } return 1; }
    case 'dell': case 'unseal': { // [ref 179.6 s] beside the burning seal, then stepping onto it
      realm(1); g.inFight = false; g.setStage('dell'); g.setMood('dell', 0); g.rig.setShot('dell', 2, true); at(1.1, 5); g.dell.wake(true); settle(40); if (name === 'dell') { g.hud.place('洄寰洞天', '谷底　天机禁闭之地', 'The Returning Grotto, where heaven’s secrets are sealed', 30); return 20; } at(0.15, 0.35); settle(30); g.director.unseal(); return 20; }
    case 'greatblade': case 'spear': { // the last blow of the weapon's own combo, just after it lands
      at(-3, 12.6); realm(2); p.swap(name === 'spear' ? 'thorn' : 'cleaver'); const f = g.spawn('spear', -3.8, 9.6, 6), e = g.spawn('spear', -5.6, 11.6, 6), n = p.w.attacks.length, me = p as unknown as { combo: number; struck: boolean }; settle(60); for (const x of [f, e]) { x.stunT = 9; x.st = 'stun'; } aim(f.pos.x, f.pos.z); p.god = true;
      for (let i = 0; i < 400 && !(me.combo === n && me.struck && p.state === 'attack'); i++) { g.input.press('attack'); g.tick(1 / 60); } g.input.clear(); return 15; }
    case 'armoury': { at(-2, 12.6); g.spawn('spear', 2.4, 7.4, 1); realm(3); settle(70); p.swap('cleaver'); g.step(30); g.openArms(); return 1; }
    case 'forging': { // the last blade of the trailer's sequence goes in, and is still hot
      at(-2, 12.6); realm(3); settle(70); for (const x of PARTS) g.forge.own(x.id); for (const [s, k] of [['guard', 'shade_guard'], ['grip', 'shade_grip'], ['pommel', 'shade_pommel']] as const) g.forge.set('jian', s, k); g.step(20); g.openArms(); return 1; }
    case 'dash': { at(-4, 13); g.spawn('spear', 3, 9, 1); settle(66); g.input.virtual = { x: 1, y: 0.35 }; for (let i = 0; i < 8; i++) g.tick(1 / 60); g.input.press('dash'); return 10; }
    case 'parry': { at(-3, 12.5); realm(1); const f = g.spawn('spear', -3.6, 10.3, 2); g.spawn('spear', 2.5, 7, 1); settle(58); f.pos.set(-3.8, 0, 10.6); (f as unknown as { begin(m: string, s: number): void }).begin('e_thrust', 1); for (let i = 0; i < 90 && f.strikeAt - f.t > 0.08; i++) g.tick(1 / 60); g.input.press('parry'); return 11; }
    case 'chain': { at(-2, 13); realm(2); for (const [x, z] of [[-1, 8.4], [1.4, 9.6], [-3.6, 9], [0.6, 7]] as const) g.spawn('spear', x, z, 4); settle(62); aim(-0.6, 8.8); for (const e of ['talisman', 'thunder', 'blade', 'flame'] as Element[]) { p.charge = 1; p.weave(e); } g.input.press('release'); return 61; }
    case 'bladerain': { at(-2, 13.4); realm(2); for (const [x, z] of [[-1, 9], [1, 10], [-3, 9.6]] as const) g.spawn('spear', x, z, 4); settle(62); aim(-0.8, 9.6); for (const e of ['blade', 'flame'] as Element[]) { p.charge = 1; p.weave(e); } g.input.press('release'); return 40; }
    case 'tribulation': { g.setStage('peak'); at(6, 3.2); realm(2); g.spawn('captain', -2.5, -4, 2); g.spawn('caster', 3, -7, 3); g.setMood('tribulation', 0); g.rig.setShot('tribulation', 2, true); settle(60); p.god = true; g.tribulation.start(26, () => {}); for (let i = 0; i < 268; i++) g.tick(1 / 60); for (let i = 0; i < 400 && !(g.tribulation.struck < 0.05 && g.tribulation.struckAt > 4.5 && g.post.hurt < 0.03 && g.tribulation.left < 21); i++) { if (i % 40 === 0) p.iframes = 1; g.tick(1 / 60); } return 2; }
    case 'breakthrough': { realm(2); p.charge = p.slots; g.director.riteBegin(); g.fadeTo = 0; return 66; }
    case 'inheritance': { realm(1); g.director.riteBegin(); for (let i = 0; i < 600 && ui.get().phase === 'run'; i++) g.tick(1 / 60); return 1; }
    case 'reveal': { g.director.duelStage(); g.letterTo = 0; return 70; }
    case 'boss': { g.director.duelStage(); realm(2); g.letterTo = 0; p.place(3.4, 6); g.boss.pos.set(-4.4, 0, 0.6); g.director.duelFight(); g.rig.setShot('boss', 2, true); g.rig.snapTo(p.pos); p.hp = p.maxHp * 0.58; g.boss.hp = g.boss.max * 0.72; for (let i = 0; i < 60; i++) { g.boss.st = 'stalk'; (g.boss as unknown as { cd: number }).cd = 1; g.tick(1 / 60); } return 4; }
    case 'sever': case 'spires': { g.director.duelStage(); realm(2); g.letterTo = 0; p.place(2.6, 5); g.boss.pos.set(-5.5, 0, 0.2); g.director.duelFight(); g.rig.setShot('boss', 2, true); g.rig.snapTo(p.pos); p.god = true; g.boss.hp = g.boss.max * 0.7; for (let i = 0; i < 50; i++) { g.boss.st = 'stalk'; (g.boss as unknown as { cd: number }).cd = 1; g.tick(1 / 60); } if (name === 'sever') g.boss.sever(1); else g.boss.spires(); const end = name === 'sever' ? 0.6 : 1.45; for (let i = 0; i < end * 60; i++) g.tick(1 / 60); return 1; }
    case 'sunder': { stageScene(g, 'tidal'); for (let i = 0; i < 400 && !(g.boss.t > g.boss.contact + 0.32); i++) g.tick(1 / 60); return 1; }
    case 'tidal': { g.director.duelStage(); realm(2); g.letterTo = 0; p.place(2, 10); g.boss.pos.set(-3, 0, -6); g.director.duelFight(); p.god = true; g.boss.hp = g.boss.max * 0.5; for (let i = 0; i < 600 && !(g.boss.st === 'tide' && g.boss.t > 2.3); i++) g.tick(1 / 60); return 1; }
    case 'needles': case 'bloodstep': { at(-5.4, 9.4, Math.PI * 0.6); realm(1); g.rig.setShot('elite', 2, true); const f = g.spawn('captain', -1, 10.6, 1.6); settle(58); f.pos.set(-1, 0, 10.6); p.god = true; f.bloodArt(); const end = name === 'needles' ? 0.5 : 0.78; for (let i = 0; i < end * 60; i++) g.tick(1 / 60); return 1; }
    case 'elite': { at(-5, 11, Math.PI * 0.75); realm(1); g.rig.setShot('elite', 2, true); const f = g.spawn('captain', -1.2, 11.6, 1.6); settle(58); f.pos.set(-1.6, 0, 11.4); (f as unknown as { begin(m: string, s: number): void }).begin('e_sweep', 0.95); p.god = true; for (let i = 0; i < 90 && f.strikeAt - f.t > -0.03; i++) g.tick(1 / 60); return 1; }
  }
}
