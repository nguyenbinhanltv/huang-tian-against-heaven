import type { Game } from './Game';
import type { Target } from './combat';
import { PAL } from './fx';
import { ui } from './store';
import { BRINK } from './tuning';

/** Life hangs by a thread. Whoever turns blows aside spins one; the blow that should have killed him then leaves an empty bar, and a few seconds in which to win some of his life back. */
export class Brink {
  /** How much of the thread is spun, 0 to 1. Only a whole one bears him. */ spun = 0; on = false; /** Seconds since the blow. */ t = 0; /** How far the heart is into its beat, 1 at the top of it. */ beat = 0;
  /** Life already won that is still on its way back to him. */ owed = 0; private turn = 0; private seen = new Map<Target, number>();
  constructor(private g: Game) {}
  get left() { return this.on ? Math.max(0, BRINK.time - this.t) : 0; }
  get ready() { return this.spun >= 1; }
  /** Another length of it for a blow turned aside: `k` of a parry. While he hangs by it, the parry gives him life instead. */
  spin(k: number) {
    if (this.on) { this.win(BRINK.parry * k); return; } if (this.ready) return; this.spun = Math.min(1, this.spun + k / BRINK.spin + 1e-6); if (!this.ready) return;
    const g = this.g; g.fx.threads.coil(g.player.pos, 5); g.sound.play('spun'); ui.note((W) => W.notes.thread, '#ff7a66');
  }
  /** The hero has just run out of life. True if the thread bears him. */
  hold() {
    const g = this.g, p = g.player; if (this.on || !this.ready) return false; this.spun = 0; this.on = true; this.t = this.turn = this.owed = 0; this.beat = 1; this.seen.clear(); this.count(); p.hp = 0; p.kneel(BRINK.rise, BRINK.guard);
    g.stopTime(0.05); /* the film does not hold here */ g.rig.shake(0.5); g.fx.brink(p.pos, g.rig.yaw); g.sound.play('brink'); g.hud.line((W) => W.lines.brink, 3.4); return true;
  }
  /** Some of his life comes back: a share of the whole. */
  win(share: number) { if (this.on) this.g.player.heal(this.g.player.maxHp * share); }
  /** It gives way: whatever else stands between him and the end has its turn now. */
  snap() { if (!this.on) return; this.over(); this.g.player.hp = 0; this.g.fx.snap(this.g.player.pos); this.g.sound.play('snap'); }
  private save() {
    const g = this.g, p = g.player; this.over(); g.deeds.did('thread'); p.hp = Math.max(p.hp, p.maxHp * BRINK.safe); p.iframes = Math.max(p.iframes, 0.5); g.fx.threads.part('mend', p.pos); g.fx.streaks.glow(p.pos.clone().setY(1), 1.5, PAL.crimson, 0.5); g.fx.light(p.pos, PAL.crimson, 70, 0.6); g.sound.play('mend'); g.hud.toast((W) => W.hud.held, '#ffc9bd');
  }
  private over() { this.on = false; this.beat = this.owed = 0; this.g.post.pulse = 0; this.seen.clear(); }
  /** What the foes have lost since the last look, whoever or whatever took it from them, and how many of them fell. */
  private count() {
    let lost = 0, fell = 0; const see = (t: Target & { hp: number }) => { const was = this.seen.get(t), hp = Math.max(0, t.hp); if (was !== undefined && hp < was) { lost += was - hp; if (hp <= 0) fell++; } if (hp > 0) this.seen.set(t, hp); else this.seen.delete(t); };
    for (const f of this.g.foes) see(f); if (this.g.boss.st !== 'gone') see(this.g.boss); return { lost, fell };
  }
  update(dt: number) {
    if (!this.on || dt <= 0) return; const g = this.g, p = g.player; if (p.state === 'dead' || p.state === 'rite') { this.over(); return; } this.t += dt; const { lost, fell } = this.count(); this.owed = Math.min(this.owed + lost * BRINK.leech, p.maxHp * BRINK.safe); if (this.t > BRINK.rise && this.owed > 0) { const q = Math.min(this.owed, p.maxHp * BRINK.rate * dt); this.owed -= q; p.heal(q); } if (fell) this.win(BRINK.kill * fell);
    const hurry = Math.max(0, (this.t - BRINK.hurry) / (BRINK.time - BRINK.hurry)), was = this.turn; if (this.t > BRINK.first) this.turn += dt / (BRINK.beat + (BRINK.last - BRINK.beat) * hurry); if (Math.floor(this.turn + 0.12) > Math.floor(was + 0.12) || (was === 0 && this.turn > 0)) g.sound.play('beat');
    this.beat = this.t < BRINK.first ? 1 : 0.5 + 0.5 * Math.cos(this.turn * Math.PI * 2); g.post.pulse = BRINK.red * this.beat; g.fx.threads.strain(this.left / BRINK.time, this.beat);
    const safe = p.hp >= p.maxHp * BRINK.safe, alone = !g.targets().some((t) => !t.thing) && !g.tribulation.active && !g.shots.list.some((s) => g.shots.canHitHero(s)); // nobody left to strike, and nothing left to fear
    if (safe || (alone && this.t > BRINK.rise)) this.save(); else if (this.t >= BRINK.time) { if (g.targets().some((t) => !t.thing)) { this.snap(); p.fall(); } else this.save(); }
  }
  clear() { if (this.on) this.over(); this.g.post?.heal(); }
}
