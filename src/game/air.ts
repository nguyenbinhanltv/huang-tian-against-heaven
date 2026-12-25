import type { Stage } from './tuning';
import { clamp } from './util';

/** Where one can be listening: the places of a run, the meadow after dark, and the well between two lives. */
export type Place = Stage | 'night' | 'well';
/** What a place sounds like while nobody does anything. `wind` in the open, at `pitch` hertz; `leaves` and grass in it; `deep` is the breath of a cave, of an abyss, of thunder far off; `surf` rolls in from both sides by turns; `rain` is how much of what the picture shows is heard. `calls` seconds lie between two small voices of the place. */
interface Bed { wind: number; pitch: number; leaves: number; deep: number; surf: number; rain: number; calls: readonly [number, number] | null }
export const AIR: Record<Place, Bed> = {
  field: { wind: 0.11, pitch: 360, leaves: 0.034, deep: 0.05, surf: 0, rain: 1, calls: null },
  night: { wind: 0.06, pitch: 300, leaves: 0.022, deep: 0.05, surf: 0, rain: 1, calls: [0.7, 2.6] }, // crickets
  dell: { wind: 0.025, pitch: 220, leaves: 0.03, deep: 0.16, surf: 0, rain: 0.35, calls: [1.4, 5.5] }, // drops from the roof of leaves into still pools
  wall: { wind: 0.12, pitch: 460, leaves: 0.02, deep: 0.17, surf: 0, rain: 0, calls: null }, // sand in the wind, and it falls with it
  marsh: { wind: 0.04, pitch: 280, leaves: 0.03, deep: 0.08, surf: 0, rain: 0.6, calls: [1.1, 3.6] }, // reeds, and drops into still water
  ledge: { wind: 0.15, pitch: 520, leaves: 0.006, deep: 0.2, surf: 0, rain: 0.5, calls: null },
  court: { wind: 0.07, pitch: 640, leaves: 0, deep: 0.09, surf: 0.02, rain: 0.4, calls: [11, 24] }, // a bell somewhere in the clouds
  peak: { wind: 0.17, pitch: 700, leaves: 0, deep: 0.2, surf: 0, rain: 1, calls: null },
  altar: { wind: 0.05, pitch: 420, leaves: 0, deep: 0.17, surf: 0, rain: 0.3, calls: null },
  pavilion: { wind: 0.045, pitch: 260, leaves: 0, deep: 0.2, surf: 0, rain: 0, calls: null }, // nothing up there but a slow wind and the weight of the planet
  boss: { wind: 0.07, pitch: 420, leaves: 0, deep: 0.12, surf: 0.11, rain: 0.75, calls: null },
  well: { wind: 0, pitch: 300, leaves: 0, deep: 0.13, surf: 0.012, rain: 0, calls: [3, 9] },
};
/** How loud a shower of the picture's full strength is. */
const RAIN = 0.075;
type Layer = 'wind' | 'leaves' | 'deep' | 'left' | 'right' | 'rain';
const LAYERS: readonly Layer[] = ['wind', 'leaves', 'deep', 'left', 'right', 'rain'];

/** The bed of sound under a fight: six bands of one long stretch of noise, some of them swelling and sinking with slow waves of their own, and now and then a small voice. Nothing here is a file, and no bed is a loop that could be heard to begin again. */
export class Air {
  private gain = {} as Record<Layer, GainNode>; private was = {} as Record<Layer, number>; private pitch: AudioParam; private pitched = 0; private next = 2; private place: Place = 'field'; private noise: AudioBuffer;
  constructor(private c: BaseAudioContext, private to: AudioNode) {
    const n = Math.floor(c.sampleRate * 5.3), b = (this.noise = c.createBuffer(2, n, c.sampleRate)); for (const ch of [0, 1]) { const d = b.getChannelData(ch); let s = 0x9e3779b9 + ch * 77; for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = s / 2147483648; } }
    const band = (type: BiquadFilterType, f: number, q = 0.6) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, wave = (hz: number, depth: number, into: AudioParam) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(into); o.start(); };
    const lay = (k: Layer, at: number, rate: number, chain: AudioNode[], swell: readonly (readonly [number, number])[], side = 0) => { const s = c.createBufferSource(), breath = c.createGain(), g = (this.gain[k] = c.createGain()); s.buffer = b; s.loop = true; s.playbackRate.value = rate; g.gain.value = this.was[k] = 0; for (const [hz, d] of swell) wave(hz, d, breath.gain); let last: AudioNode = s; for (const x of [...chain, breath, g]) { last.connect(x); last = x; } if (side && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = side; last.connect(p); last = p; } last.connect(to); s.start(0, at); };
    const w = band('bandpass', 360, 0.7); this.pitch = w.frequency; wave(0.083, 90, w.frequency); wave(0.21, 45, w.frequency);
    lay('wind', 0, 1, [w], [[0.071, 0.34], [0.19, 0.22]]); lay('leaves', 1.1, 1.13, [band('highpass', 2600), band('lowpass', 8200)], [[0.071, 0.42], [0.31, 0.3]]); lay('deep', 2.3, 0.61, [band('lowpass', 105, 0.9)], [[0.043, 0.3]]);
    lay('left', 3.1, 0.83, [band('lowpass', 760)], [[0.107, 0.72], [0.037, 0.2]], -0.65); lay('right', 4.2, 0.79, [band('lowpass', 690)], [[0.089, 0.72], [0.029, 0.2]], 0.65); lay('rain', 0.4, 1.31, [band('highpass', 1500), band('peaking', 5200)], [[0.13, 0.16]]);
  }
  /** What is heard follows the place, how hard the wind blows there and how hard it rains. */
  set(place: Place, wind: number, rain: number) {
    const A = AIR[place], t = this.c.currentTime, gust = 0.55 + 0.45 * wind; if (place !== this.place) { this.place = place; this.next = Math.min(this.next, A.calls ? A.calls[1] : 2); } if (this.pitched !== A.pitch) { this.pitched = A.pitch; this.pitch.setTargetAtTime(A.pitch, t, 0.8); }
    const want: Record<Layer, number> = { wind: A.wind * gust, leaves: A.leaves * gust, deep: A.deep, left: A.surf, right: A.surf, rain: RAIN * A.rain * rain }; for (const k of LAYERS) { const v = want[k]; if (Math.abs(v - this.was[k]) > 0.02 * Math.max(v, 0.01)) { this.was[k] = v; this.gain[k].gain.setTargetAtTime(v, t, 0.5); } }
  }
  /** Small voices, a little to one side each. */
  tick(dt: number) { const A = AIR[this.place]; if (!A.calls || (this.next -= dt) > 0) return; this.next = A.calls[0] + Math.random() * (A.calls[1] - A.calls[0]); const t = this.c.currentTime + 0.02, side = Math.random() * 1.5 - 0.75; if (this.place === 'night') this.cricket(t, side); else if (this.place === 'court') this.bell(t, side); else this.drip(t, side); }
  /** Light has flashed inside the clouds: its thunder comes a moment later, and from no side in particular. */
  thunder(k: number) { const c = this.c, t = c.currentTime + 0.35 + Math.random() * 0.8, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 0.5; f.type = 'lowpass'; f.frequency.setValueAtTime(190, t); f.frequency.exponentialRampToValueAtTime(58, t + 2.2); g.gain.setValueAtTime(0.0001, t); for (const [q, v] of [[0.08, 1], [0.35, 0.35], [0.6, 0.8], [1.2, 0.3], [2.6, 0.0001]] as const) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * 4.5 * clamp(k)), t + q); s.connect(f).connect(g).connect(this.to); s.start(t, Math.random() * 2); s.stop(t + 2.7); }
  private voice(t: number, side: number) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); if (this.c.createStereoPanner) { const p = this.c.createStereoPanner(); p.pan.value = side; g.connect(p).connect(this.to); } else g.connect(this.to); return g; }
  private ring(t: number, f0: number, f1: number, dur: number, g: AudioNode, type: OscillatorType = 'sine') { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.05); }
  private cricket(t: number, side: number) { const g = this.voice(t, side), f = 4100 + Math.random() * 500, n = 3 + Math.floor(Math.random() * 3), k = 0.006 + Math.random() * 0.008; for (let i = 0; i < n; i++) { const a = t + i * 0.052; g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(k, a + 0.009); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.04); } this.ring(t, f, f * 1.01, n * 0.052, g); }
  private drip(t: number, side: number) { const g = this.voice(t, side), f = 620 + Math.random() * 760, k = 0.02 + Math.random() * 0.035; g.gain.exponentialRampToValueAtTime(k, t + 0.006); g.gain.exponentialRampToValueAtTime(k * 0.2, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); this.ring(t, f, f * 1.8, 0.09, g); this.ring(t + 0.08, f * 2.02, f * 2, 0.6, g); }
  private bell(t: number, side: number) { const g = this.voice(t, side * 0.6); g.gain.exponentialRampToValueAtTime(0.028, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5); for (const f of [196, 294.8, 471, 623]) this.ring(t, f, f * 0.998, 5.4, g); }
}
