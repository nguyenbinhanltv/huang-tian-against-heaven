import * as THREE from 'three';
import { COMBO } from './boss';
import type { Game } from './Game';
import { ui } from './store';
import { BEAST, GROOVE, LANCE, LENT, PILLAR, POOL, SEVER, SHADE, TIDE } from './tuning';
import { clamp, wrapAngle } from './util';

/** Where a blow lands, flat on the ground. A fan opens `half` radians to each side of `yaw`, a lane is `half` metres wide to each side of it, a disc is all round. A rush is a body on its way: it covers `reach` metres and hits whoever comes within `half` of it. */
export interface Blow {
  shape: 'fan' | 'lane' | 'disc' | 'rush'; x: number; z: number; yaw: number; reach: number; half: number;
  /** How far behind him a lane begins. */ back: number;
  /** Whoever stands this close is hit in any direction. */ near: number;
  /** Seconds until it lands. Below zero it has. */ left: number;
  /** The hero measures to the skin of whoever he strikes, everybody else to the middle of him. */ mine: boolean;
}
type Spot = { x: number; z: number };
const blow = (shape: Blow['shape'], at: Spot, yaw: number, reach: number, half: number, left: number, more: Partial<Blow> = {}): Blow => ({ shape, x: at.x, z: at.z, yaw, reach, half, left, back: 0, near: 0, mine: false, ...more });

/** Would this blow find somebody `r` wide who stands at `p`? */
export function finds(b: Blow, p: Spot, r = 0) {
  const x = p.x - b.x, z = p.z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw), along = x * s + z * c, side = Math.abs(x * c - z * s), d = Math.hypot(x, z) - (b.mine ? r : 0);
  if (b.shape === 'lane') return along > -b.back && along < b.reach && side < b.half; if (b.shape === 'rush') return Math.hypot(along - clamp(along, 0, b.reach), side) < b.half + (b.mine ? r : 0);
  return d <= b.reach && (b.shape === 'disc' || d <= b.near || Math.abs(wrapAngle(Math.atan2(x, z) - b.yaw)) <= b.half);
}

const P = new THREE.Vector3();
/** How far the beast has rolled after `t` seconds: it is up to speed after 0.18. */
const rolled = (t: number) => BEAST.roll.speed * (t < 0.18 ? (t * t) / 0.36 : t - 0.09);
/** Every blow on its way. The rules themselves live with whoever strikes; these are their measures over again, and `pnpm verify --only lens` strikes hundreds of blows to see that both still say the same.
 *  Left out: the boss's spires, which nothing on the ground escapes, the hero's spells, his finishing cut, which goes to one foe who is down and to nobody else, and a foe who is thrown, since he can only hurt his own side. */
export function blows(g: Game): Blow[] {
  const out: Blow[] = [], p = g.player, b = g.boss;
  for (const f of g.foes) {
    if (f.kind !== 'beast' && f.hollow) continue;
    if (f.kind === 'beast') {
      const { roll, slam, sweep } = BEAST, wide = roll.width + 0.45, left = f.strikeAt - f.t;
      if (f.st === 'roll') out.push(blow('rush', f.pos, f.yaw, Math.max(0, rolled(roll.time) - rolled(f.t)), wide, 0));
      else if (f.st !== 'wind') continue;
      else if (f.move === 'q_curl') out.push(blow('rush', f.pos, f.yaw, rolled(roll.time), wide, left));
      else if (f.move === 'q_slam') out.push(blow('fan', f.pos, f.yaw, slam.reach + 0.3, slam.arc / 2, left));
      else out.push(blow('fan', f.pos, f['lock'], sweep.reach + 0.35, sweep.arc / 2 + 0.1, left));
    } else if (f.st === 'wind' && f.move !== 'e_cast') {
      if (f.long) out.push(blow('lane', f.pos, f.aimed, LANCE.reach, LANCE.wide, f.strikeAt - f.t, { back: 0.2 }));
      else out.push(blow('fan', f.pos, f.aimed, f.span.reach, f.span.half, f.strikeAt - f.t));
    }
  }
  if (b.alive) {
    const left = b['hitT'] - b.t, to = b['to'], from = b['from'], dir = b['dir'];
    if (b.st === 'combo') { const c = COMBO[b['i']]!; out.push(blow('fan', b.pos, b.yaw, c.reach, c.arc / 2 + 0.2, left)); }
    if (b.st === 'sever') out.push(blow('fan', b.pos, b.yaw, SEVER.reach, 1.7, left));
    if (b.st === 'shade' && b.goer === 0) out.push(blow('disc', b.pos, 0, SHADE.reach, 0, left));
    if (b.st === 'slam') out.push(blow('disc', left > 0 ? { x: from.x + (to.x - from.x) * 0.94, z: from.z + (to.z - from.z) * 0.94 } : b.pos, 0, 3.4, 0, left));
    if (b.st === 'charge' && left > -0.34) out.push(blow('rush', b.pos, Math.atan2(dir.x, dir.z), 40 * Math.min(0.32, 0.32 + left), 1.9, Math.max(0, left))); // he looks before each step, so the last one of the 0.34 s finds nobody
    if (b.st === 'tide') { const set = left <= TIDE.flash, at = set ? from : b.pos; out.push(blow('lane', at, set ? Math.atan2(dir.x, dir.z) : Math.atan2(p.pos.x - at.x, p.pos.z - at.z), 60, TIDE.lane, left, { back: 60 })); }
  }
  for (const s of g.shots.list) if (s.hostile && s.dmg > 0 && s.delay <= 0 && !s.gone) out.push(blow('disc', s.p, 0, 0.62, 0, 0));
  for (const s of g.tribulation.pending) { out.push(blow('disc', s, 0, s.r + 0.25, 0, s.at - s.t)); const w = s.kind === 'sword' ? null : g.pools.met(s.x, s.z, s.r); if (w) out.push(blow('disc', w, 0, g.pools.reach(w) - POOL.rim, 0, s.at - s.t)); }
  for (const q of g.rifts.list) if (!q.spent) for (let n = q.n; n < GROOVE.bursts; n++) out.push(blow('disc', g.rifts['vent'](q, n, P), 0, GROOVE.radius + 0.25, 0, GROOVE.wait + n * GROOVE.every - q.t));
  const { list, way, lent } = g.pillars; for (const c of list) out.push(blow('disc', c.at, 0, PILLAR.r + 0.2, 0, PILLAR.tell + (c.late ?? 0) - c.t));
  if (way) { const x = way.goal.x - way.at.x, z = way.goal.z - way.at.z; out.push(blow('rush', way.at, Math.atan2(x, z), Math.max(0, Math.hypot(x, z) - 0.2), PILLAR.near, 0, { mine: true })); } // turned aside and on its way home, where it goes out a hand before him
  for (const f of lent.list) if (!f.down) out.push(blow('disc', f.at, 0, PILLAR.r, 0, LENT.tell - f.t, { mine: true }));
  if (p.state === 'attack') {
    const a = p['atk'], reach = a.reach + p.w.far, left = p['hitT'] - p['t'], yaw = p.yaw;
    out.push(blow('fan', p.pos, yaw, reach, a.arc / 2 + 0.25, left, { near: 0.4, mine: true }));
    if (a.blast) out.push(blow('disc', { x: p.pos.x + Math.sin(yaw) * reach * 0.62, z: p.pos.z + Math.cos(yaw) * reach * 0.62 }, 0, a.blast, 0, left, { mine: true }));
  }
  if (p.state === 'dash' && g.mods.sweep) out.push(blow('disc', p.pos, 0, 1.15, 0, 0, { mine: true }));
  return out;
}

const KEEP = 240, WIDE = 300, HIGH = 64, TOP = 50; // the graph: frames kept, its size in pixels, and how many milliseconds fill it
const MONO = '11px ui-monospace, Menlo, monospace';
interface Tally { draws: number; tris: number }
const none = (): Tally => ({ draws: 0, tris: 0 });

/** What the rules see, over what the player sees: `?lens=1`. Blows on the ground, what each foe is up to, and where a frame goes.
 *  It is a flat sheet above the picture, so it adds nothing to the draws it counts, and a file of its own that nobody loads without asking. The game does not know it is there: it listens at the doors of `tick` and `render`. */
export class Lens {
  readonly sheet = document.createElement('canvas');
  /** What the last frame drew, by pass. */ readonly passes = { shades: none(), shadow: none(), world: none(), post: none() };
  /** The last frames in milliseconds: from one to the next, thinking, handing work to the card, and the card's own time where the browser tells it. */
  readonly span = new Float32Array(KEEP); readonly think = new Float32Array(KEEP); readonly send = new Float32Array(KEEP); readonly card = new Float32Array(KEEP).fill(-1);
  private n = 0; private began = 0; private lastAt = 0; private thought = 0; private rests = false; private undo: (() => void)[] = [];
  private pen = this.sheet.getContext('2d')!; private w = 0; private h = 0;
  private gl: WebGL2RenderingContext; private timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private asked: { q: WebGLQuery; n: number }[] = []; private open: WebGLQuery | null = null;

  constructor(private g: Game, home: HTMLElement) {
    this.sheet.className = 'lens'; this.sheet.style.cssText = 'pointer-events:none;z-index:9'; home.append(this.sheet);
    this.gl = g.renderer.getContext() as WebGL2RenderingContext; this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.timer;
    const info = g.renderer.info.render, { passes } = this, count = (to: Tally, run: () => void) => { const d = info.calls, t = info.triangles; run(); to.draws += info.calls - d; to.tris += info.triangles - t; };
    this.over(g, 'tick', (run) => { const t = performance.now(); run(); this.thought += performance.now() - t; });
    this.over(g, 'render', (run) => { this.start(); run(); this.finish(); });
    this.over(g.shades, 'render', (run) => count(passes.shades, run));
    this.over(g.renderer.shadowMap, 'render', (run) => count(passes.shadow, run));
    g.post.composer.passes.forEach((pass, i) => this.over(pass, 'render', (run) => count(i ? passes.post : passes.world, run)));
  }
  /** Stand in front of one method of one object, until `dispose`. */
  private over<K extends string>(o: { [k in K]: (...a: never[]) => unknown }, k: K, f: (run: () => void) => void) {
    const own = Object.hasOwn(o, k), was = o[k] as (...a: unknown[]) => unknown;
    (o as Record<string, unknown>)[k] = (...a: unknown[]) => { let r: unknown; f(() => { r = was.apply(o, a); }); return r; };
    this.undo.push(() => { if (own) (o as Record<string, unknown>)[k] = was; else delete (o as Record<string, unknown>)[k]; });
  }
  /** For the tests: what is on the ground now, and whom it would find. */
  blows() { return blows(this.g); }
  readonly finds = finds;
  private start() {
    const now = performance.now(), i = this.n % KEEP, rests = (this.rests = this.g.pace.resting); // a picture in which nothing moves is drawn now and then only. That says nothing about the machine, so the graph waits as well
    if (!rests) { this.span[i] = this.lastAt ? now - this.lastAt : 0; this.think[i] = this.thought; this.card[i] = -1; } this.thought = 0; this.lastAt = rests ? 0 : now; this.began = now;
    for (const t of Object.values(this.passes)) t.draws = t.tris = 0;
    if (!rests && this.timer && this.asked.length < 6 && !this.gl.isContextLost() && (this.open = this.gl.createQuery())) this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.open);
  }
  private finish() {
    if (!this.rests) this.send[this.n % KEEP] = performance.now() - this.began; const { gl, timer, passes: { shadow, world } } = this;
    world.draws -= shadow.draws; world.tris -= shadow.tris; // three draws the shadows in the middle of the world's pass
    if (timer && this.open) { gl.endQuery(timer.TIME_ELAPSED_EXT); this.asked.push({ q: this.open, n: this.n }); this.open = null; }
    while (timer && this.asked.length && gl.getQueryParameter(this.asked[0]!.q, gl.QUERY_RESULT_AVAILABLE)) { const { q, n } = this.asked.shift()!; if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && this.n - n < KEEP) this.card[n % KEEP] = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); }
    if (!this.rests) this.n++; this.draw();
  }

  private draw() {
    const g = this.g, w = g['w'], h = g['h'], k = Math.min(2, window.devicePixelRatio || 1), c = this.pen;
    if (w !== this.w || h !== this.h || this.sheet.width !== Math.round(w * k)) { this.w = w; this.h = h; this.sheet.width = Math.round(w * k); this.sheet.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.font = MONO; c.textBaseline = 'top'; c.lineWidth = 1.5;
    if (ui.get().phase !== 'tree') { for (const b of blows(g)) this.mark(b); this.bodies(); this.names(); } this.meter();
  }
  /** A line on the ground as the camera sees it. What lies behind the eye is cut off, or it would come out upside down. */
  private trace(pts: Spot[]) {
    const cam = this.g.rig.cam, c = this.pen, NEAR = -0.2, v = pts.map((p) => new THREE.Vector3(p.x, 0.06, p.z).applyMatrix4(cam.matrixWorldInverse)), cut: THREE.Vector3[] = [];
    v.forEach((a, i) => { const b = v[(i + 1) % v.length]!; if (a.z <= NEAR) cut.push(a); if (a.z <= NEAR !== b.z <= NEAR) cut.push(a.clone().lerp(b, (NEAR - a.z) / (b.z - a.z))); });
    c.beginPath(); for (const p of cut) { p.applyMatrix4(cam.projectionMatrix); c.lineTo((p.x * 0.5 + 0.5) * this.w, (0.5 - p.y * 0.5) * this.h); } c.closePath();
  }
  private mark(b: Blow) {
    if (b.left < -0.2) return; const c = this.pen, pts: Spot[] = [], s = Math.sin(b.yaw), z = Math.cos(b.yaw), at = (a: number, r: number) => pts.push({ x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r });
    if (b.shape === 'lane') for (const [q, e] of [[-b.back, -1], [b.reach, -1], [b.reach, 1], [-b.back, 1]] as const) pts.push({ x: b.x + s * q + z * e * b.half, z: b.z + z * q - s * e * b.half });
    else if (b.shape === 'rush') for (const [q, from] of [[b.reach, -1], [0, 1]] as const) for (let i = 0; i <= 12; i++) { const a = b.yaw + ((from + i / 6) * Math.PI) / 2; pts.push({ x: b.x + s * q + Math.sin(a) * b.half, z: b.z + z * q + Math.cos(a) * b.half }); }
    else if (b.shape === 'disc' || b.half >= Math.PI) for (let i = 0; i < 40; i++) at((i / 40) * 2 * Math.PI, b.reach);
    else { const rest = 2 * Math.PI - 2 * b.half; for (let i = 0; i <= 32; i++) at(b.yaw + (i / 16 - 1) * b.half, b.reach); for (let i = 0; i <= 12; i++) at(b.yaw + b.half + (i / 12) * rest, b.near); }
    const soon = b.left >= 0 ? 1 - clamp(b.left / 0.8) : 0, hue = b.mine ? '90 200 255' : `255 ${Math.round(190 - 150 * soon)} 40`; this.trace(pts); c.fillStyle = `rgb(${hue} / ${0.06 + 0.3 * soon})`; c.strokeStyle = `rgb(${hue} / ${b.left >= 0 ? 0.95 : 0.4})`; c.fill(); c.stroke();
  }
  /** Who can be hit, and how wide he is. The hero is hit in the middle, so he is a point. */
  private bodies() {
    const c = this.pen, ring = (p: Spot, r: number, col: string) => { this.trace(Array.from({ length: 20 }, (_, i) => ({ x: p.x + Math.sin((i / 20) * 2 * Math.PI) * r, z: p.z + Math.cos((i / 20) * 2 * Math.PI) * r }))); c.strokeStyle = col; c.stroke(); };
    for (const t of this.g.targets()) ring(t.pos, t.radius, '#ffffff90'); ring(this.g.player.pos, 0.08, this.g.player.iframes > 0 ? '#7dffb0' : '#5ac8ff');
  }
  private names() {
    const g = this.g, n = (v: number) => v.toFixed(2), say = (p: THREE.Vector3, up: number, lines: string[], hot: boolean) => {
      P.copy(p).setY(p.y + up).project(g.rig.cam); if (P.z >= 1) return; const c = this.pen, x = (P.x * 0.5 + 0.5) * this.w, y = (0.5 - P.y * 0.5) * this.h - 14 * lines.length, wide = Math.max(...lines.map((s) => c.measureText(s).width)) + 10;
      c.fillStyle = '#08070bc8'; c.fillRect(x - wide / 2, y - 3, wide, 14 * lines.length + 3); if (hot) { c.fillStyle = '#ffd24a'; c.fillRect(x - wide / 2, y - 3, 3, 14 * lines.length + 3); } c.textAlign = 'center'; lines.forEach((s, i) => { c.fillStyle = i ? '#9fb0c0' : '#e8f0ff'; c.fillText(s, x, y + i * 14); }); c.textAlign = 'left';
    };
    for (const f of g.foes) if (f.st !== 'gone') say(f.pos, (f.kind === 'beast' ? f.height : f.top) + 0.7, [`${f.kind} ${f.st}${f.st === 'wind' ? ` ${f.kind !== 'beast' && f.long ? 'long ' : ''}${f.move.slice(2)} ${n(f.strikeAt - f.t)}` : ''}`, [f.token ? 'token' : '', f.stunT > 0 ? `stun ${n(f.stunT)}` : `cd ${n(Math.max(0, f.kind === 'beast' ? f['cd'] : f['cd']))}`].filter(Boolean).join('  ')], f.token);
    const b = g.boss; if (b.st !== 'gone' && b.st !== 'intro') say(b.pos, b.height + 0.7, [`boss ${b.st} ${b.nextStrike < 9 ? n(b.nextStrike) : ''}`.trim(), `act ${b.phase}  posture ${n(b.posture)}`], b.nextStrike < 9);
  }
  /** On the left, clear of the dial under it and the name of the place above. */
  private meter() {
    const c = this.pen, g = this.g, m = Math.min(this.n, KEEP), all = { draws: 0, tris: 0 }, rows = Object.entries(this.passes), tall = HIGH + 14 * 9 + 8, y0 = Math.max(0, this.h * 0.8 - tall), x0 = 8; for (const [, t] of rows) { all.draws += t.draws; all.tris += t.tris; }
    c.fillStyle = '#08070bd0'; c.fillRect(x0, y0, WIDE, tall); const base = y0 + HIGH, y = (ms: number) => base - Math.min(1, ms / TOP) * HIGH, step = WIDE / KEEP;
    for (let k = 0; k < m; k++) { const j = (this.n - m + k) % KEEP, x = x0 + (KEEP - m + k) * step, bar = (from: number, to: number, col: string) => { c.fillStyle = col; c.fillRect(x, y(to), step, y(from) - y(to)); }, a = this.think[j]!, s = this.send[j]!, t = this.span[j]!; bar(0, t, t > 25 ? '#a03a32' : '#34424f'); bar(0, a, '#ffd24a'); bar(a, a + s, '#5ac8ff'); if (this.card[j]! >= 0) bar(this.card[j]! - 0.5, this.card[j]! + 0.5, '#d78cff'); }
    c.fillStyle = '#ffffff50'; for (const ms of [16.7, 33.3]) c.fillRect(x0, y(ms), WIDE, 1);
    if (this.n % 15 === 1 || !this.said.length) this.said = this.sum(m); // four times a second is as fast as anybody reads
    const num = (v: string | number, k: number) => String(v).padStart(k), lines = this.said; lines.forEach(([col, s], k) => { c.fillStyle = col; c.fillText(s, x0 + 6, base + 6 + k * 14); }); const top = base + 6 + lines.length * 14 + 4;
    c.fillStyle = '#c8d4e0'; rows.forEach(([name, t], k) => c.fillText(`${name.padEnd(7)}${num(t.draws, 4)}${num((t.tris / 1000).toFixed(0), 6)}k`, x0 + 6 + (k % 2) * 148, top + (k >> 1) * 14)); c.fillStyle = '#ffffff'; c.fillText(`all    ${num(all.draws, 4)}${num((all.tris / 1000).toFixed(0), 6)}k   tokens ${g.tokens}/${g.maxTokens}`, x0 + 6, top + 30);
  }
  private said: [string, string][] = [];
  /** Median and the slow end of the frames kept. */
  private sum(m: number): [string, string][] {
    const q = (a: Float32Array) => { const s = Array.from(a.subarray(0, m)).filter((v) => v >= 0).sort((x, y) => x - y), at = (k: number) => (s.length ? s[Math.floor((s.length - 1) * k)]!.toFixed(1) : '-').padStart(8); return at(0.5) + at(0.95); };
    return [['#c8d4e0', 'ms        median     p95'], ['#8fa3b5', 'frame   ' + q(this.span)], ['#ffd24a', 'think   ' + q(this.think)], ['#5ac8ff', 'send    ' + q(this.send)], ['#d78cff', this.timer ? 'card    ' + q(this.card) : 'card    no timer in this browser']];
  }
  /** The game gets its own doors back. */
  dispose() { for (const f of this.undo.reverse()) f(); this.undo = []; for (const { q } of this.asked) this.gl.deleteQuery(q); this.asked = []; this.sheet.remove(); }
}
