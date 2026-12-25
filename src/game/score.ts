/** What the music is told: where the hero is in his story, not what to play. `trial` is a tribulation, the acts are those of the duel. */
export type Cue = 'none' | 'calm' | 'night' | 'well' | 'fight' | 'elite' | 'trial' | 'act1' | 'act2' | 'act3' | 'fallen' | 'won';
/** Steps of a scale without half tones, in half tones above its root. The brighter one has its third raised; both are what a zither is tuned to. */
const DARK = [0, 3, 5, 7, 10] as const, BRIGHT = [0, 2, 4, 7, 9] as const;
/** What a cue plays. `beat` seconds for one of eight steps in a bar; `root` in hertz; how loud each layer is, 0 for none. `pluck` wanders with rests, `run` is the figure a fight leans on, `bow` a long line above it, `flute` breath and a few tones, `drum` which of `DRUMS`. */
interface Part { beat: number; root: number; scale: readonly number[]; drone: number; pluck: number; run: number; bow: number; flute: number; drum: number; pattern: 0 | 1 | 2 | 3 }
const P = (beat: number, root: number, scale: readonly number[], drone: number, pluck: number, run: number, bow: number, flute: number, drum: number, pattern: Part['pattern'] = 0): Part => ({ beat, root, scale, drone, pluck, run, bow, flute, drum, pattern });
export const SCORE: Record<Cue, Part | null> = {
  none: null,
  calm: P(0.36, 73.42, DARK, 0.8, 1.2, 0, 0, 0, 0),
  night: P(0.42, 65.41, BRIGHT, 0.6, 0.9, 0, 0, 0.8, 0),
  well: P(0.5, 73.42, BRIGHT, 1, 0.7, 0, 0, 0.6, 0),
  fight: P(0.24, 73.42, DARK, 0.35, 0.25, 0.7, 0, 0, 0.45, 0),
  elite: P(0.22, 73.42, DARK, 0.4, 0, 0.8, 0.4, 0, 0.7, 1),
  trial: P(0.26, 65.41, DARK, 0.9, 0, 0.35, 0.5, 0, 0.65, 2),
  act1: P(0.21, 73.42, DARK, 0.4, 0, 0.85, 0.35, 0, 0.7, 1),
  act2: P(0.2, 98, DARK, 0.5, 0, 0.7, 0.7, 0, 0.65, 3),
  act3: P(0.34, 73.42, DARK, 1, 0.55, 0, 0, 0.9, 0), // nobody is to be seen, and the drops his steps make have to be heard
  fallen: P(0.6, 73.42, DARK, 1, 0.7, 0, 0, 0, 0),
  won: P(0.32, 73.42, BRIGHT, 0.8, 1.2, 0, 0.7, 0.5, 0),
};
/** Eight steps of a bar: 2 is the deep drum, 1 the small one. */
const DRUMS = ['20010010', '20102011', '22012211', '21122112'] as const;
/** Four figures of eight steps each, as steps of the scale; a dot is a rest. */
const RUNS = ['0.2.3.2.', '0232.312', '02430243', '0.324.23'] as const;
/** The strings that are really made; every other tone is one of them played a little faster or slower. */
const STRINGS = [73.42, 146.83, 293.66, 587.33] as const;

type Stroke = 'pluck' | 'run' | 'bow' | 'flute' | 'deep' | 'small';
/** A small sequencer. It writes a step at a time a moment ahead of the clock, and changes its mind only on every second one, where a new bar can begin. Tones are strings plucked in code, a bowed line, a breath and two drums. It has dice of its own: the run's are never touched by it. */
export class Score {
  private strings: AudioBuffer[] = []; private skin: AudioBuffer; private hum: GainNode; private tones: OscillatorNode[] = []; private hummed = -1; private rooted = 0;
  private now: Cue = 'none'; private at = 0; private step = 0; private walk = 4; private dice = 7; /** Whatever keeps time goes through here, so that it can fall silent at once. */ private time: GainNode; private hush = false; /** The last strokes written, for the tests. */ readonly log: { t: number; cue: Cue; kind: Stroke }[] = [];
  private get bar() { return this.step >> 3; }
  constructor(private c: BaseAudioContext, private to: AudioNode) {
    this.time = c.createGain(); this.time.connect(to);
    for (const [k, f] of STRINGS.entries()) this.strings.push(this.string(f, 2.4 - k * 0.35)); const n = Math.floor(c.sampleRate * 0.5); this.skin = c.createBuffer(1, n, c.sampleRate); { const d = this.skin.getChannelData(0); for (let i = 0; i < n; i++) d[i] = this.roll() * 2 - 1; }
    const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 320; this.hum = c.createGain(); this.hum.gain.value = 0; low.connect(this.hum).connect(to); for (const [k, d] of [[1, 0], [1, 5], [1.5, -4], [2, 3]] as const) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 73.42 * k; o.detune.value = d; g.gain.value = k === 1 ? 0.5 : 0.22; o.connect(g).connect(low); o.start(); this.tones.push(o); }
  }
  private roll() { let s = this.dice; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.dice = s; return (s >>> 0) / 4294967296; }
  /** A plucked string: a burst of noise goes round a loop as long as one swing of it, and loses its high tones on the way. */
  private string(f: number, secs: number) { const r = this.c.sampleRate, n = Math.floor(r * secs), b = this.c.createBuffer(1, n, r), d = b.getChannelData(0), len = r / f - 0.5, whole = Math.floor(len), part = len - whole, ring = new Float32Array(whole + 1), keep = Math.pow(0.001, 1 / (f * secs * 0.9)); let soft = 0; for (let i = 0; i <= whole; i++) { soft += (this.roll() * 2 - 1 - soft) * 0.55; ring[i] = soft; } let last = 0; for (let i = 0, j = 0; i < n; i++, j = j === whole ? 0 : j + 1) { const nx = ring[j === whole ? 0 : j + 1]!, v = ring[j]! * (1 - part) + nx * part; ring[j] = (v + last) * 0.5 * keep; last = v; d[i] = v * Math.min(1, (n - i) / (r * 0.08)); } return b; }
  /** How far ahead of the clock it writes. A frame that takes longer than this would leave a hole. */
  static readonly AHEAD = 0.35;
  /** Once a frame. `mute` silences whatever keeps time: while the soldiers drill, the beat is a rule of the game and belongs to them. */
  tick(cue: Cue, mute = false, until = this.c.currentTime + Score.AHEAD) {
    const c = this.c; if (mute !== this.hush) { this.hush = mute; this.time.gain.setTargetAtTime(mute ? 0 : 1, c.currentTime, mute ? 0.05 : 0.6); } if (this.at < c.currentTime - 0.05) this.at = c.currentTime + 0.05; /* asleep, or a long frame */
    while (this.at < until) { if (cue !== this.now && this.step % 2 === 0) { this.now = cue; this.step = 0; } const p = SCORE[this.now]; this.drone(p); if (p) this.write(p, this.now, this.step & 7); this.at += p?.beat ?? 0.15; this.step++; }
  }
  private drone(p: Part | null) { const v = p ? p.drone * 0.045 : 0, t = Math.max(this.at, this.c.currentTime); if (v !== this.hummed) { this.hummed = v; this.hum.gain.setTargetAtTime(v, t, 0.9); } if (p && p.root !== this.rooted) { this.rooted = p.root; for (const [i, k] of [1, 1, 1.5, 2].entries()) this.tones[i]!.frequency.setTargetAtTime(p.root * k, t, 0.12); } }
  private tone(p: Part, step: number) { const n = p.scale.length, o = Math.floor(step / n); return p.root * 2 * Math.pow(2, o + p.scale[step - o * n]! / 12); }
  /** One of the eight steps of a bar. */
  private write(p: Part, cue: Cue, i: number) {
    const t = this.at, B = p.beat, on = (kind: Stroke) => { this.log.push({ t, cue, kind }); if (this.log.length > 400) this.log.splice(0, 100); }, strong = i % 4 === 0, long = i === 0 && this.bar % 2 === 0;
    if (p.pluck && this.roll() < (strong ? 0.8 : i % 2 ? 0.14 : 0.34)) { this.walk = Math.max(0, Math.min(11, this.walk + Math.floor(this.roll() * 5) - 2)); const f = this.tone(p, this.walk), q = t + this.roll() * 0.02; this.pluck(q, f, p.pluck * (strong ? 0.34 : 0.22), this.roll() * 0.8 - 0.4); on('pluck'); if (strong && this.roll() < 0.3) this.pluck(q + 0.03, f / 2, p.pluck * 0.2, 0); }
    if (p.run) { const r = RUNS[(this.bar >> 1) % RUNS.length]![i]!; if (r !== '.') { this.pluck(t, this.tone(p, +r + (this.bar % 4 === 3 ? 1 : 0)), p.run * (strong ? 0.24 : 0.15), i % 2 ? 0.25 : -0.25, this.time); on('run'); } }
    if (p.bow && long) { const a = 5 + Math.floor(this.roll() * 3), b = a + (this.roll() < 0.5 ? 1 : -1); this.bow(t, this.tone(p, a), this.tone(p, b), B * 15, p.bow * 0.042); on('bow'); }
    if (p.flute && long) { const a = 5 + Math.floor(this.roll() * 4); this.flute(t + B, this.tone(p, a), B * 5, p.flute * 0.05); if (this.roll() < 0.6) this.flute(t + B * 7, this.tone(p, a - 1), B * 6, p.flute * 0.04); on('flute'); }
    if (p.drum) { const d = DRUMS[p.pattern][i]; if (d !== '0') { this.drum(t, d === '2', p.drum); on(d === '2' ? 'deep' : 'small'); } }
  }
  private out(t: number, g: number, side: number, to: AudioNode = this.to) { const c = this.c, a = c.createGain(); a.gain.setValueAtTime(g, t); if ('createStereoPanner' in c && side) { const p = c.createStereoPanner(); p.pan.value = side; a.connect(p).connect(to); } else a.connect(to); return a; }
  private pluck(t: number, f: number, g: number, side: number, to = this.to) { let k = 0; for (let i = 1; i < STRINGS.length; i++) if (Math.abs(Math.log(f / STRINGS[i]!)) < Math.abs(Math.log(f / STRINGS[k]!))) k = i; const s = this.c.createBufferSource(); s.buffer = this.strings[k]!; s.playbackRate.value = f / STRINGS[k]!; s.connect(this.out(t, g, side, to)); s.start(t); }
  /** Two strings under a bow. The hand trembles once the tone stands. */
  private bow(t: number, f: number, to: number, secs: number, g: number) { const c = this.c, a = this.out(t, 0.0001, 0.12), low = c.createBiquadFilter(), sway = c.createOscillator(), deep = c.createGain(); low.type = 'lowpass'; low.frequency.value = f * 3.2; low.Q.value = 1.2; sway.frequency.value = 5.3; deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(f * 0.009, t + secs * 0.35); sway.connect(deep); a.gain.exponentialRampToValueAtTime(g, t + 0.28); a.gain.setValueAtTime(g, t + secs * 0.7); a.gain.exponentialRampToValueAtTime(0.0001, t + secs); for (const d of [-5, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.14); o.frequency.setValueAtTime(f, t + secs * 0.5); o.frequency.exponentialRampToValueAtTime(to, t + secs * 0.5 + 0.18); deep.connect(o.frequency); o.connect(low); o.start(t); o.stop(t + secs + 0.05); } low.connect(a); sway.start(t); sway.stop(t + secs + 0.05); }
  private flute(t: number, f: number, secs: number, g: number) { const c = this.c, a = this.out(t, 0.0001, -0.2), o = c.createOscillator(), n = c.createBufferSource(), b = c.createBiquadFilter(), w = c.createGain(); a.gain.exponentialRampToValueAtTime(g, t + 0.16); a.gain.setValueAtTime(g * 0.85, t + secs * 0.6); a.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.2); n.buffer = this.skin; n.loop = true; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 3; w.gain.value = 0.35; o.connect(a); n.connect(b).connect(w).connect(a); o.start(t); n.start(t); o.stop(t + secs + 0.05); n.stop(t + secs + 0.05); }
  private drum(t: number, deep: boolean, k: number) { const c = this.c, g = k * (deep ? 0.34 : 0.13), dur = deep ? 0.55 : 0.2, a = this.out(t, g, deep ? 0 : 0.3, this.time), o = c.createOscillator(), n = c.createBufferSource(), f = c.createBiquadFilter(), w = c.createGain(); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.frequency.setValueAtTime(deep ? 118 : 260, t); o.frequency.exponentialRampToValueAtTime(deep ? 47 : 150, t + 0.12); o.connect(a); o.start(t); o.stop(t + dur + 0.02); n.buffer = this.skin; f.type = 'lowpass'; f.frequency.value = deep ? 420 : 1500; w.gain.setValueAtTime(0.55, t); w.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); n.connect(f).connect(w).connect(a); n.start(t); n.stop(t + 0.1); }
}
