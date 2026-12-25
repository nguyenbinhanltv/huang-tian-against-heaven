import type { Game } from './Game';
import { PAL } from './fx';
import { ui } from './store';

/** [ours] Twelve things worth having done once. Each stands on a rule of the game that nobody has to know, and gives a shard the first time it comes off. What has been done is kept with the meridian tree. */
export const DEEDS = ['drill', 'shield', 'hurl', 'eye', 'dragon', 'held', 'pool', 'rain', 'art', 'thread', 'edict', 'beast'] as const;
export type DeedId = (typeof DEEDS)[number];
/** From when on he must not have been struck, for the deeds that ask it. */
type Since = 'ward' | 'rain' | 'beast';
export class Deeds {
  /** Not in staged scenes, nor when the game plays itself. */ on: boolean; /** Done on this climb, for the last screen. */ fresh: DeedId[] = []; /** Blows that have landed on him since the climb began. */ hits = 0; private mark: Record<Since, number> = { ward: 0, rain: 0, beast: 0 }; private turned = 0;
  constructor(private g: Game, keep: boolean) { this.on = keep; }
  begin() { this.fresh = []; this.hits = this.turned = 0; }
  watch(what: Since) { this.mark[what] = this.hits; if (what === 'beast') this.turned = this.g.stats.parries; }
  /** He has not been struck since `watch`. */
  clean(what: Since) { return this.hits === this.mark[what]; }
  /** The beast is down. */
  slain() { if (this.clean('beast') && this.g.stats.parries - this.turned >= 3) this.did('beast'); }
  did(id: DeedId) {
    const g = this.g; if (!this.on || g.lesson.on || !g.arts.earn(id)) return; this.fresh.push(id); ui.note((W) => [W.deeds.list[id].name, W.deeds.done], '#ffd58a'); g.sound.play('spun'); g.fx.streaks.column(g.player.pos.clone().setY(0), 6, 0.4, PAL.goldSoft, 0.8);
  }
}
