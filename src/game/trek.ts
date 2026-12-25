import type { Game } from './Game';
import { TREK } from './tuning';
import { TAU, damp } from './util';

/** How far the road lies from the middle of its sheet at `x`, in the sheet's own units. It repeats after `TREK.lap`. */
export const wend = (x: number) => 26 * Math.sin((x / TREK.lap) * TAU) + 13 * Math.sin((x / TREK.lap) * TAU * 3 + 1);

/** [ours] Between two lands the frame does not go black: a road of pale ink draws itself across the dark, and he walks it. It takes `TREK.least` seconds, or as long as the land ahead needs to be built; whoever strikes or dashes is there at once, if there is anywhere to be. The film cuts straight from place to place, and the ways it shows of its own (the bamboo, the bolt that carries him up to the peak) are left as they are. */
export class Trek {
  on = false; private t = 0; private x = 0; private a = 0; private go = 0; private asked = false; private rain = false;
  constructor(private g: Game) {}
  /** The world goes dark, and he sets out. */
  begin(rain = false) { this.on = true; this.t = 0; this.x = 0; this.go = TREK.from; this.asked = false; this.rain = rain; this.g.fadeTo = 1; this.g.hud.hush(); this.g.sound.play('ink'); }
  /** He has walked far enough. */
  get done() { return this.on && this.t >= (this.asked ? TREK.soon : TREK.least); }
  /** He is there. What is drawn goes as the light comes. */
  end() { this.on = false; }
  clear() { this.on = false; this.a = 0; this.g.hud.trek(0, 0, 0, 0, false); }
  update(rdt: number) {
    const g = this.g; if (!this.on && this.a <= 0) return; if (this.on) { this.t += rdt; const i = g.input; if (this.t > 0.2 && (i.take('attack') || i.take('dash') || i.take('break'))) this.asked = true; }
    this.a = this.on ? Math.min(1, Math.max(0, (g.post.fade - 0.45) / 0.45)) : Math.max(0, this.a - rdt / TREK.off); this.x += rdt * TREK.pace; this.go = damp(this.go, TREK.to, TREK.quick, rdt); g.hud.trek(this.a, this.x, this.go, wend(this.x + TREK.at * TREK.wide), this.rain);
  }
}
