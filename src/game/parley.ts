import { PARLEY_AT } from './world/court';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { ui } from './store';
import { dampAngle } from './util';

/** `bite`: said with a hand on the hilt. Its bar has red ink in it. */
export interface Reply { zh: string; en: string; to: string; bite?: true }
/** A line with no replies moves on to `to`, or ends the talk with `end`. `grave` darkens the world round the last choice. */
export interface Line { zh: string; en: string; replies?: readonly Reply[]; to?: string; end?: Verdict; grave?: true }
export type Verdict = 'gift' | 'fight';
export const HOST = { zh: '素衣叟', en: 'The old man in white' };
export const LINES: Record<string, Line> = {
  hail: { zh: '云台三百年不见人影。你身上，怎会有雷的味道？', en: 'Three hundred years without a soul on this terrace. Why do you smell of thunder?', replies: [
    { zh: '晚辈只是借路。', en: 'I am only passing through, elder.', to: 'road' }, { zh: '前辈手中是何物？', en: 'What is that in your hand?', to: 'branch' }] },
  road: { zh: '借路？此路只通向一人。他在雨里站着，等你很久了。', en: 'Passing through? This road leads to one man. He stands in the rain, and he has waited long.', to: 'weigh' },
  branch: { zh: '龙门底下长的枝，咬过天上来的人。它认得你。', en: 'It grew under the Dragon Gate, and it has bitten men from heaven. It knows you.', to: 'weigh' },
  weigh: { zh: '天要你死，你偏要活。我该送你，还是留你？', en: 'Heaven wants you dead, and still you live. Shall I see you on your way, or keep you here?', grave: true, replies: [
    { zh: '要留我，便试试。', en: 'Keep me, then. Try.', to: 'dare', bite: true }, { zh: '请前辈送我一程。', en: 'See me on my way, elder.', to: 'bless' }] },
  dare: { zh: '好大的胆子。那便让这枝也咬你一口！', en: 'Bold. Then let the branch have a bite of you!', end: 'fight' },
  bless: { zh: '好。此物你拿着，雨里用得上。莫回头。', en: 'Good. Take this, you will want it in the rain. Do not look back.', end: 'gift' },
};

/** [ref 205 to 208.6 s] A talk held on the spot, with the world still moving behind it. React shows it; this walks the hero to their place and keeps the thread. */
export class Parley {
  host: Foe | null = null; verdict: Verdict | null = null; /** Lines said so far. */ said: string[] = [];
  constructor(private g: Game) {}
  get near() { const h = this.host, p = this.g.player; return !!h && h.st === 'guest' && !this.verdict && p.state === 'free' && Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z) < 3.2; }
  clear() { this.host = null; this.verdict = null; this.said = []; if (ui.get().talk) ui.set({ talk: '' }); }
  open() { const g = this.g; g.input.clear(); g.hud.hush(); g.sound.play('ui'); this.said = ['hail']; ui.set({ phase: 'talk', talk: 'hail' }); }
  /** Pick a reply, or -1 to let a line without replies run on. */
  answer(i: number) {
    if (ui.get().phase !== 'talk') return; const line = LINES[ui.get().talk]!, r = line.replies?.[i]; if (line.replies ? !r : i >= 0) return;
    const to = r?.to ?? line.to; if (to) { this.said.push(to); ui.set({ talk: to }); if (LINES[to]!.end === 'gift') this.host?.nod(); } else if (line.end) { this.verdict = line.end; this.shut(); }
  }
  /** Walk off in the middle of it. The old man does not mind, and starts over. */
  leave() { if (ui.get().phase === 'talk') this.shut(); }
  private shut() { const g = this.g; g.input.virtual = null; g.input.clear(); ui.set({ phase: 'run', talk: '' }); }
  update(dt: number) {
    const g = this.g, p = g.player, h = this.host; if (!h) return; const [x, z] = PARLEY_AT.hero, dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz), k = Math.min(1, d * 1.1) * 0.62; p.iframes = Math.max(p.iframes, 0.3);
    if (d > 0.09) g.input.virtual = { x: (dx / d) * k, y: (-dz / d) * k }; else { g.input.virtual = { x: 0, y: 0 }; p.yaw = dampAngle(p.yaw, Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z), 8, dt); }
  }
}
