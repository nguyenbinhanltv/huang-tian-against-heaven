import type * as THREE from 'three';
import type { Humanoid } from './humanoid';
import type { Element } from './tuning';

export interface Hit { dmg: number; dir: THREE.Vector3; kind: 'melee' | 'spell' | 'counter' | 'bolt'; heavy?: boolean; el?: Element; knock?: number; posture?: number; ang?: number; quiet?: boolean; tint?: THREE.Color }
export interface Target { h: Humanoid; pos: THREE.Vector3; radius: number; height: number; alive: boolean; hp: number; max: number; elite: boolean; markT: number; burnT: number; flareT: number; stunT: number; /** Robbed of its breath: blows bite deeper for this long. */ openT: number; takeHit(h: Hit): void }
/** What an incoming blow did to the player. */
export type Outcome = 'hit' | 'parry' | 'evade' | 'none';
