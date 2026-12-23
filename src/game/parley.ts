import { PARLEY_AT } from './world/court';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { ui } from './store';
import { dampAngle } from './util';

export type LineId = 'hail' | 'road' | 'branch' | 'weigh' | 'dare' | 'bless';
export type ReplyId = 'pass' | 'ask' | 'stay' | 'leave';
/** `bite`: said with a hand on the hilt. Its bar has red ink in it. */
export interface Reply { id: ReplyId; to: LineId; bite?: true }
/** A line with no replies moves on to `to`, or ends the talk with `end`. `grave` darkens the world round the last choice. */
export interface Line { replies?: readonly Reply[]; to?: LineId; end?: Verdict; grave?: true }
export type Verdict = 'gift' | 'fight';
export const LINES: Record<LineId, Line> = {
  hail: { replies: [{ id: 'pass', to: 'road' }, { id: 'ask', to: 'branch' }] },
  road: { to: 'weigh' },
  branch: { to: 'weigh' },
  weigh: { grave: true, replies: [{ id: 'stay', to: 'dare', bite: true }, { id: 'leave', to: 'bless' }] },
  dare: { end: 'fight' },
  bless: { end: 'gift' },
};

/** [ref 205 to 208.6 s] A talk held on the spot, with the world still moving behind it. React shows it; this walks the hero to their place and keeps the thread. */
export class Parley {
  host: Foe | null = null; verdict: Verdict | null = null; /** Lines said so far. */ said: LineId[] = [];
  constructor(private g: Game) {}
  get near() { const h = this.host, p = this.g.player; return !!h && h.st === 'guest' && !this.verdict && p.state === 'free' && Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z) < 3.2; }
  clear() { this.host = null; this.verdict = null; this.said = []; if (ui.get().talk) ui.set({ talk: '' }); }
  open() { const g = this.g; g.input.clear(); g.hud.hush(); g.sound.play('ui'); this.said = ['hail']; ui.set({ phase: 'talk', talk: 'hail' }); }
  /** Pick a reply, or -1 to let a line without replies run on. */
  answer(i: number) {
    const at = ui.get().talk; if (ui.get().phase !== 'talk' || !at) return; const line = LINES[at], r = line.replies?.[i]; if (line.replies ? !r : i >= 0) return;
    const to = r?.to ?? line.to; if (to) { this.said.push(to); ui.set({ talk: to }); if (LINES[to].end === 'gift') this.host?.nod(); } else if (line.end) { this.verdict = line.end; this.shut(); }
  }
  /** Walk off in the middle of it. The old man does not mind, and starts over. */
  leave() { if (ui.get().phase === 'talk') this.shut(); }
  private shut() { const g = this.g; g.input.virtual = null; g.input.clear(); ui.set({ phase: 'run', talk: '' }); }
  update(dt: number) {
    const g = this.g, p = g.player, h = this.host; if (!h) return; const [x, z] = PARLEY_AT.hero, dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz), k = Math.min(1, d * 1.1) * 0.62; p.iframes = Math.max(p.iframes, 0.3);
    if (d > 0.09) g.input.virtual = { x: (dx / d) * k, y: (-dz / d) * k }; else { g.input.virtual = { x: 0, y: 0 }; p.yaw = dampAngle(p.yaw, Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z), 8, dt); }
  }
}
