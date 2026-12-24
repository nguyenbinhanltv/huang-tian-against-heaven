import type * as THREE from 'three';
import type { Humanoid } from './humanoid';
import type { Element } from './tuning';

export interface Hit { dmg: number; dir: THREE.Vector3; kind: 'melee' | 'spell' | 'counter' | 'bolt'; heavy?: boolean; el?: Element; knock?: number; posture?: number; ang?: number; /** No cut of light, no spray: the caller shows the blow itself. With a `tint` the body only glimmers in that colour. */ quiet?: boolean; tint?: THREE.Color; /** How white the body goes, where the usual would drown something else. */ blaze?: number }
export interface Target { h: Humanoid; pos: THREE.Vector3; radius: number; height: number; alive: boolean; hp: number; max: number; elite: boolean; markT: number; burnT: number; flareT: number; stunT: number; /** Robbed of its breath: blows bite deeper for this long. */ openT: number; takeHit(h: Hit): void; /** Roots it to the spot for at least `secs`, frozen as it stands; whatever it was about to do is over. Only soldiers can be held like that. */ bind?(secs: number): void;
  /** The blow it is in the middle of is struck with a blade, so another blade can meet it. */ readonly steel?: boolean; /** Seconds until that blade lands on somebody at `p`, 99 when none is on its way. */ due?(p: THREE.Vector3): number; /** Blades met: its blow is spent, and it is thrown back along `dir`. */ rebound?(secs: number, dir: THREE.Vector3, push: number): void }
/** What an incoming blow did to the player. */
export type Outcome = 'hit' | 'parry' | 'clash' | 'evade' | 'none';
