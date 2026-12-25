import type { Vector3 } from 'three';
import { Air, type Place } from './air';
import { Score, type Cue } from './score';

/** What can be turned down by itself: blows and everything else that happens, the place around, the music. */
export const VOICES = ['blows', 'place', 'score'] as const;
export type Voice = (typeof VOICES)[number];
const STEPS = [100, 60, 30, 0] as const, KEY = 'against-heaven.sound';
/** Percent of each, as the browser has kept them. */
const volumes = ((): Record<Voice, number> => {
  const own: Record<Voice, number> = { blows: 100, place: 100, score: 100 }; try { const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<Voice, number>> | null; for (const v of VOICES) { const n = kept?.[v]; if (STEPS.some((s) => s === n)) own[v] = n!; } } catch { /* nothing kept, or nobody may look */ } return own;
})();
export const loudness = () => ({ ...volumes });
/** How far the place stays under the fight. The softest sound that matters is the chime before a blow: it has to stand clear of wind, surf and rain. */
const UNDER = 0.085, TUNE = 0.15;
/** An ear hears halves, not differences. */
const force = (v: Voice) => Math.pow(volumes[v] / 100, 1.7);

/** Small synthesised sound set (no audio files). Created on the first user gesture. */
type Sfx = 'swing' | 'heave' | 'draw' | 'hit' | 'heavy' | 'parry' | 'dash' | 'bolt' | 'cast' | 'blade' | 'fire' | 'hurt' | 'soul' | 'break' | 'wave' | 'ui' | 'forge' | 'quench' | 'growl' | 'roar' | 'leave' | 'home' | 'find' | 'steal' | 'sear' | 'erupt' | 'surge' | 'brink' | 'beat' | 'snap' | 'mend' | 'spun' | 'gild' | 'pillar' | 'turned' | 'gleam' | 'lance' | 'swords' | 'loose' | 'clash' | 'ward' | 'unweave' | 'ranks' | 'drum' | 'answer' | 'drop' | 'vanish' | 'thud' | 'plunge' | 'shield' | 'rustle' | 'feint' | 'ink';
export class Sound {
  private ctx: BaseAudioContext | null = null; private master!: GainNode; private out!: GainNode; private around!: GainNode; private band!: GainNode; air: Air | null = null; score: Score | null = null; /** Where the sound in hand goes: straight on, or past an ear that knows where it came from. */ private bus!: AudioNode; /** Past the veil that muffles the world while the spirit is out. */ private clear!: GainNode; private veil!: BiquadFilterNode; private noise!: AudioBuffer; private lastAt = new Map<Sfx, number>();
  muted = false; /** Which side of the picture something is on, from -1 to 1, and how many metres from the hero. */ ear: (p: Vector3) => readonly [number, number] = () => [0, 0];
  /** `own`: a context to play into instead of the machine's. The tests render into one that is faster than the clock. */
  unlock(own?: BaseAudioContext) {
    if (this.ctx) { if (this.live && this.live.state !== 'running' && this.live.state !== 'closed') void this.live.resume().catch(() => {}); return; } // a call or a locked screen stops it
    if (!own && typeof AudioContext === 'undefined') return;
    const c = (this.ctx = own ?? (this.live = new AudioContext())); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.out = c.createGain(); this.clear = c.createGain(); this.around = c.createGain(); this.bus = this.out; for (const g of [this.out, this.clear]) g.gain.value = 0.35 * force('blows'); this.around.gain.value = UNDER * force('place'); this.band = c.createGain(); this.band.gain.value = TUNE * force('score');
    this.veil = c.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = this.deep ? 520 : 20000; const comp = c.createDynamicsCompressor(); this.out.connect(this.veil).connect(this.master).connect(comp).connect(c.destination); /* a gap in bed and music where the chime lies */ const gap = c.createBiquadFilter(); gap.type = 'peaking'; gap.frequency.value = 780; gap.Q.value = 0.8; gap.gain.value = -11; for (const g of [this.around, this.band]) g.connect(gap); gap.connect(this.veil); this.clear.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.air = new Air(c, this.around); this.score = new Score(c, this.band);
  } private live: AudioContext | null = null;
  /** Quiet while the page is out of sight. */
  hush() { if (this.live?.state === 'running') void this.live.suspend().catch(() => {}); }
  get awake() { return !!this.ctx; }
  setMuted(m: boolean) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); }
  /** One step quieter, and from silence back to all of it. */
  turn(v: Voice) { this.unlock(); volumes[v] = STEPS[(STEPS.findIndex((s) => s === volumes[v]) + 1) % STEPS.length]!; this.keep(); this.level(0.05); if (v === 'blows') this.play('hit'); return loudness(); }
  /** One switch for everything, where there is no room for one each: all of it, only the fight, nothing. */
  get much() { return this.muted ? 'off' : VOICES.some((v) => v !== 'blows' && volumes[v]) ? 'full' : 'low'; }
  /** Its next step. Says whether the whole has to be silenced or woken for it. */
  ease() { const m = this.much; this.unlock(); if (m !== 'low') { for (const v of VOICES) if (v !== 'blows') volumes[v] = m === 'full' ? 0 : 100; this.keep(); this.level(0.05); } return m !== 'full'; }
  private keep() { try { localStorage.setItem(KEY, JSON.stringify(volumes)); } catch { /* private window: it holds until the page closes */ } }
  private level(over: number) { const c = this.ctx; if (!c) return; for (const g of [this.out, this.clear]) g.gain.setTargetAtTime(0.35 * force('blows'), c.currentTime, over); this.around.gain.setTargetAtTime(UNDER * force('place') * (this.low ? 0.4 : 1), c.currentTime, over); this.band.gain.setTargetAtTime(TUNE * force('score') * (this.low ? 0.35 : 1), c.currentTime, over); } private low = false;
  /** What is there to be heard now, whoever fights: once a frame. `low` while the world stands still. */
  scene(place: Place, wind: number, rain: number, low: boolean, dt: number) { if (!this.air || this.muted) return; if (low !== this.low) { this.low = low; this.level(0.25); } if (!volumes.place) return; this.air.set(place, wind, rain); if (!low) this.air.tick(dt); }
  /** What the music follows, once a frame. */
  music(cue: Cue, mute = false) { if (!this.score || this.muted || !volumes.score || (this.live && this.live.state !== 'running')) return; this.score.tick(cue, mute); }
  private rolled = -9;
  /** Thunder after a flash inside the clouds; never two on top of each other. */
  thunder(k: number) { const c = this.ctx; if (!c || !this.air || this.muted || !volumes.place || c.currentTime - this.rolled < 2.2) return; this.rolled = c.currentTime; this.air.thunder(k); }
  /** The world heard from outside the body. */
  muffle(on: boolean) { if (this.deep === on) return; this.deep = on; if (this.ctx) this.veil.frequency.setTargetAtTime(on ? 520 : 20000, this.ctx.currentTime, on ? 0.09 : 0.05); } private deep = false;
  private hiss(t: number, dur: number, f0: number, f1: number, q: number, g: number, type: BiquadFilterType = 'bandpass', into = this.bus) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(a).connect(into); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  private tone(t: number, dur: number, f0: number, f1: number, g: number, type: OscillatorType = 'sine', into: AudioNode = this.bus) {
    const c = this.ctx!, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a).connect(into); o.start(t); o.stop(t + dur + 0.02);
  }
  /** `n` counts, for sounds that climb; for the drop it says where it falls, from -1 on the left to 1 on the right. `at`: where in the world it comes from. Whatever has a place is heard from that side, and softer from afar. */
  play(s: Sfx, n = 1, at?: Vector3) {
    const c = this.ctx; if (!c || this.muted || !volumes.blows || (this.live && c.state !== 'running')) return; const t = c.currentTime; if (t - (this.lastAt.get(s) ?? -1) < 0.035) return; this.lastAt.set(s, t); this.bus = at && 'createStereoPanner' in c ? this.from(at) : this.out; this.sing(s, n, t, c); this.bus = this.out;
  }
  private from(at: Vector3) { const c = this.ctx!, [x, far] = this.ear(at), p = c.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, x * 0.75)); if (far < 6) p.connect(this.out); else { const g = c.createGain(); g.gain.value = 1 / (1 + (far - 6) / 11); p.connect(g).connect(this.out); } return p; }
  private sing(s: Sfx, n: number, t: number, c: BaseAudioContext) {
    switch (s) {
      case 'swing': this.hiss(t, 0.16, 900, 3800, 1.4, 0.3); break;
      case 'heave': this.hiss(t, 0.34, 240, 1300, 0.9, 0.75); this.tone(t, 0.3, 70, 120, 0.25); break;
      case 'draw': this.hiss(t, 0.2, 5200, 2600, 5, 0.28); this.tone(t, 0.5, 1560, 1530, 0.09, 'triangle'); break;
      case 'hit': this.hiss(t, 0.1, 2600, 500, 0.8, 0.7); this.tone(t, 0.12, 190, 60, 0.6); break;
      case 'heavy': this.hiss(t, 0.28, 3200, 200, 0.6, 0.9); this.tone(t, 0.3, 140, 36, 1); break;
      case 'thud': this.tone(t, 0.26, n ? 104 : 150, 32, 1); this.hiss(t, 0.12, n ? 900 : 1500, 160, 0.6, 0.9); if (n) this.hiss(t + 0.07, 0.6, 2600, 420, 0.7, 0.3); break;
      case 'plunge': this.hiss(t, 1.3, 2300, 170, 0.8, 0.5); this.tone(t, 1.1, 330, 62, 0.22, 'triangle'); for (const q of [0.16, 0.3, 0.52]) this.hiss(t + q, 0.05, 2600, 900, 2, 0.4 - q * 0.5); break; // air, and the stones that went with him
      case 'parry': for (const f of [1870, 2790, 4160]) this.tone(t, 0.7, f, f * 0.985, 0.25, 'triangle'); this.hiss(t, 0.35, 6000, 700, 0.7, 0.8); this.tone(t, 0.4, 110, 30, 0.9); break;
      case 'clash': for (const f of [1240, 1975, 3320]) this.tone(t, 0.42, f, f * 1.006, 0.2, 'triangle'); this.hiss(t, 0.16, 7400, 2600, 1.6, 0.75); this.tone(t, 0.16, 210, 90, 0.6); this.hiss(t + 0.17, 0.2, 3400, 300, 0.7, 0.6); this.tone(t + 0.17, 0.26, 130, 38, 0.8); break; // the ring of it, then the cut
      case 'shield': for (const [i, f] of (n > 1 ? [310, 465, 742] : [236, 388, 571]).entries()) this.tone(t, n > 1 ? 0.75 : 0.3 + 0.1 * n, f, f * 0.97, 0.2 - i * 0.05, 'triangle'); this.tone(t, 0.16, 150, 62, 0.45 + 0.3 * Math.min(n, 1)); this.hiss(t, 0.09, 3400, 700, 1.1, 0.35 + 0.2 * Math.min(n, 1)); break;
      case 'dash': this.hiss(t, 0.22, 500, 2400, 0.9, 0.4); break;
      case 'bolt': this.hiss(t, 0.7, 5200, 90, 0.4, 1, 'lowpass'); this.tone(t, 0.5, 80, 28, 0.9); break;
      case 'cast': this.tone(t, 0.35, 420, 880, 0.18, 'triangle'); this.hiss(t, 0.3, 1200, 5200, 2, 0.15); break;
      case 'blade': this.tone(t, 0.25, 2400, 1700, 0.12, 'triangle'); this.hiss(t, 0.14, 3000, 6000, 3, 0.2); break;
      case 'fire': this.hiss(t, 0.6, 260, 1400, 0.5, 0.9); this.tone(t, 0.4, 90, 40, 0.7); break;
      case 'hurt': this.tone(t, 0.25, 220, 70, 0.7, 'sawtooth'); this.hiss(t, 0.2, 800, 200, 0.7, 0.6); break;
      case 'soul': this.tone(t, 0.3, 980, 1470, 0.06); break;
      case 'break': this.tone(t, 2.2, 55, 220, 0.6); for (const f of [440, 660, 990]) this.tone(t + 0.25, 1.8, f, f, 0.12); this.hiss(t, 1.6, 300, 7000, 0.6, 0.6); break;
      case 'wave': this.hiss(t, 1.8, 160, 700, 0.4, 1, 'lowpass'); break;
      case 'forge': for (const f of [640, 1510, 2330]) this.tone(t, 0.9, f, f * 0.99, 0.2, 'triangle'); this.hiss(t, 0.12, 5200, 900, 0.8, 0.8); this.hiss(t + 0.05, 0.9, 6800, 1600, 0.7, 0.32); this.tone(t, 0.25, 120, 46, 0.7); break;
      case 'rustle': for (const [i, f] of [2600, 3900, 3100, 5200, 2300].entries()) this.hiss(t + i * 0.13 + Math.random() * 0.05, 0.42, f, f * 0.55, 1.1, 0.24); this.hiss(t, 1.1, 300, 900, 0.7, 0.3); break;
      case 'quench': this.hiss(t, 1.5, 7200, 700, 0.5, 0.6); for (const f of [523, 784, 1046]) this.tone(t + 0.1, 1.6, f, f, 0.09, 'triangle'); break;
      case 'growl': this.tone(t, 0.55, 74, 46, 0.5, 'sawtooth'); this.tone(t, 0.5, 79, 52, 0.35, 'sawtooth'); this.hiss(t, 0.5, 300, 160, 1.2, 0.5); break;
      case 'roar': for (const f of [58, 87, 123]) this.tone(t, 1.3, f * 1.5, f * 0.7, 0.42, 'sawtooth'); this.hiss(t, 1.4, 900, 180, 0.8, 0.9); this.hiss(t + 0.1, 1.1, 2400, 500, 1.6, 0.3); break;
      case 'leave': this.hiss(t, 0.5, 400, 5200, 0.8, 0.5, 'bandpass', this.clear); this.tone(t, 0.9, 196, 392, 0.2, 'sine', this.clear); this.tone(t + 0.12, 1.4, 587, 581, 0.07, 'triangle', this.clear); this.tone(t, 0.7, 92, 40, 0.6); break;
      case 'home': this.hiss(t, 0.36, 5200, 260, 0.7, 0.6, 'bandpass', this.clear); this.tone(t, 0.32, 520, 130, 0.22, 'sine', this.clear); this.tone(t + 0.26, 0.4, 120, 38, 0.7, 'sine', this.clear); break;
      case 'find': for (const [i, f] of [784, 1175, 1568].entries()) this.tone(t + i * 0.07, 0.8, f, f * 1.003, 0.1, 'triangle', this.clear); break;
      case 'steal': this.hiss(t, 0.45, 260, 2600, 1.4, 0.6, 'bandpass', this.clear); this.tone(t, 0.5, 110, 330, 0.3, 'sawtooth', this.clear); this.tone(t + 0.3, 0.6, 990, 985, 0.08, 'triangle', this.clear); break;
      case 'sear': this.hiss(t, 1.5, 1500, 5200, 2.2, 0.2); this.tone(t, 1.45, 62, 118, 0.16); break;
      case 'surge': this.hiss(t, 0.5, 2600, 700, 0.8, 0.45); this.tone(t, 0.34, 96, 60, 0.34, 'sawtooth'); break;
      case 'erupt': this.hiss(t, 0.24, 420, 3000, 0.7, 0.6); this.tone(t, 0.2, 150, 52, 0.5); break;
      case 'brink': this.tone(t, 0.9, 78, 30, 1, 'sine', this.clear); this.hiss(t, 0.5, 2600, 140, 0.6, 0.8); this.tone(t + 0.03, 1.3, 310, 622, 0.1, 'triangle', this.clear); this.tone(t + 0.03, 1.3, 313, 640, 0.07, 'sawtooth'); break;
      case 'beat': this.tone(t, 0.17, 62, 40, 0.95, 'sine', this.clear); this.tone(t + 0.19, 0.22, 52, 34, 0.7, 'sine', this.clear); break;
      case 'snap': this.tone(t, 0.55, 1480, 210, 0.26, 'triangle', this.clear); this.hiss(t, 0.1, 7200, 1600, 1.4, 0.5, 'bandpass', this.clear); this.tone(t, 0.5, 96, 30, 0.8); break;
      case 'swords': for (let i = 0; i < 9; i++) this.tone(t + i * 0.07 + Math.random() * 0.03, 0.5, 1500 + i * 190 + Math.random() * 120, 1480 + i * 190, 0.035, 'triangle'); this.hiss(t, 0.75, 700, 7200, 1.6, 0.34); this.tone(t, 0.8, 62, 124, 0.3); break; // three hundred blades leave the ground
      case 'loose': this.hiss(t, 0.5, 5200, 620, 0.8, 0.6); this.tone(t, 0.4, 210, 70, 0.3); break;
      case 'gleam': this.tone(t, 0.55, 1760, 1768, 0.13, 'triangle'); this.tone(t + 0.03, 0.5, 2637, 2643, 0.07, 'triangle'); this.hiss(t, 0.3, 5200, 8200, 5, 0.12); break;
      case 'ink': this.hiss(t, 1.3, 620, 2400, 0.9, 0.2); this.hiss(t + 0.15, 0.9, 3800, 5200, 2.2, 0.07); break; // a wide brush drawn over dry paper
      case 'feint': this.hiss(t, 0.42, 2400, 5600, 7, 0.2); this.tone(t, 0.44, 988, 1480, 0.09, 'triangle'); this.tone(t, 0.3, 120, 92, 0.3); break; // drawn in, and not let go
      case 'lance': this.hiss(t, 0.3, 7800, 700, 0.8, 0.85); this.tone(t, 0.24, 210, 48, 0.7); this.tone(t, 0.6, 1320, 1296, 0.12, 'triangle'); break;
      case 'gild': this.hiss(t, 0.72, 1700, 7400, 3.5, 0.2); for (const [i, f] of [587, 784, 988, 1318].entries()) this.tone(t + i * 0.16, 0.5, f, f * 1.004, 0.075, 'triangle'); break; // dust of gold, climbing
      case 'pillar': this.tone(t, 0.85, 112, 27, 1); this.hiss(t, 0.5, 8200, 500, 0.5, 0.9); for (const f of [392, 784, 1175, 1760]) this.tone(t, 1.3, f, f * 0.997, 0.08, 'triangle'); break;
      case 'turned': this.hiss(t, 0.7, 700, 6800, 1, 0.5); for (const [i, f] of [784, 1175, 1760].entries()) this.tone(t + i * 0.05, 0.9, f, f * 1.5, 0.08, 'triangle'); this.tone(t, 0.6, 70, 160, 0.35); break;
      case 'spun': for (const [i, f] of [440, 659, 988].entries()) this.tone(t + i * 0.05, 0.6, f, f * 1.002, 0.07, 'triangle'); this.hiss(t, 0.3, 900, 3600, 2, 0.12); break;
      case 'mend': for (const [i, f] of [294, 440, 587, 880].entries()) this.tone(t + i * 0.06, 1.1, f, f * 1.002, 0.1, 'triangle', this.clear); this.hiss(t, 0.5, 300, 4200, 1, 0.3); break;
      case 'ranks': for (const [i, f] of [147, 220].entries()) { this.tone(t + i * 0.17, 0.55, f, f * 1.015, 0.2, 'sawtooth'); this.tone(t + i * 0.17, 0.5, f * 2, f * 2.02, 0.07, 'triangle'); } this.hiss(t, 0.3, 500, 1500, 1.4, 0.3); break; // a horn, a fifth up
      case 'drum': this.tone(t, 0.34, 128, 54, 0.95); this.hiss(t, 0.09, 900, 240, 0.8, 0.5); break;
      case 'answer': { const f = 740 * Math.pow(2, [0, 2, 4, 7, 9][Math.min(4, n - 1)]! / 12); this.tone(t, 0.6, f, f * 0.995, 0.2, 'triangle'); this.tone(t, 0.45, f * 2, f * 1.99, 0.09, 'triangle'); break; } // one step higher each time
      case 'ward': for (const f of [622, 932, 1397]) this.tone(t, 0.42, f, f * 0.94, 0.13, 'triangle'); this.hiss(t, 0.14, 4200, 900, 1.2, 0.55); this.tone(t, 0.16, 170, 62, 0.6); break;
      case 'unweave': for (const [i, f] of [1397, 1109, 831, 622, 415].entries()) this.tone(t + i * 0.075, 1.1, f, f * 0.96, 0.11, 'triangle'); this.hiss(t, 1.3, 6200, 240, 0.6, 0.7); this.tone(t, 0.7, 120, 32, 0.9); break; // it comes apart from the top down
      case 'drop': { const w = c.createStereoPanner(); w.pan.value = Math.max(-1, Math.min(1, n)); w.connect(this.clear); const f = 900 + Math.random() * 160; this.tone(t, 0.09, f, f * 1.7, 0.16, 'sine', w); this.tone(t + 0.07, 0.5, f * 2.02, f * 2, 0.045, 'sine', w); break; } // one drop on still water
      case 'vanish': this.hiss(t, 0.9, 4200, 180, 0.7, 0.45); this.tone(t, 1.6, 392, 389, 0.07, 'triangle'); this.tone(t + 0.1, 1.5, 588, 580, 0.045, 'triangle'); break;
      case 'ui': this.tone(t, 0.12, 660, 880, 0.12, 'triangle'); break;
    }
  }
  dispose() { void this.live?.close(); this.live = this.ctx = this.air = this.score = null; }
}
