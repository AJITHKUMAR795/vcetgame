import { Vec3 } from '../types';

export interface InvasionObstacle {
  id: string;
  cx: number;
  cz: number;
  hw: number;
  hl: number;
  minY: number;
  height: number;
  cos: number;
  sin: number;
  cosFwd: number;
  sinFwd: number;
  kind: 'building' | 'cover';
}

export type BotTier = 'drone' | 'enforcer';

export interface BotState {
  id: string;
  tier: BotTier;
  position: Vec3;
  yaw: number;
  health: number;
  maxHealth: number;
  speed: number;
  fireCooldownMs: number;
  lastFiredAt: number;
  boltSpeed: number;
  boltDamage: number;
  patrolTarget: Vec3;
  strafeSign: number;
  mode: 'patrol' | 'engage';
}

export interface EnergyBoltState {
  id: string;
  botId: string;
  position: Vec3;
  velocity: Vec3;
  damage: number;
  tier: BotTier;
  ageMs: number;
  maxAgeMs: number;
}

export interface InvasionWaveState {
  wave: number;
  totalInWave: number;
  nextWaveAt: number | null;
  bots: BotState[];
  bolts: EnergyBoltState[];
  nextBotSeq: number;
  nextBoltSeq: number;
}

export const BOT_BODY_DAMAGE: number;
export const BOT_CRIT_DAMAGE: number;
export const WAVE_INTERMISSION_MS: number;

export function buildCampusObstacles(
  buildings: unknown[],
  coverProps: unknown[]
): InvasionObstacle[];

export function createInvasionState(waveNumber?: number): InvasionWaveState;

export function spawnWaveBots(
  state: InvasionWaveState,
  waveNumber: number,
  spawnPoints: { position: Vec3; yaw?: number }[],
  players: { id: string; position: Vec3; isAlive: boolean }[],
  obstacles: InvasionObstacle[]
): void;

export type WorldOcclusionFn = (
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  pad?: number
) => boolean;

export function stepInvasionSimulation(
  state: InvasionWaveState,
  dt: number,
  nowMs: number,
  players: { id: string; position: Vec3; isAlive: boolean }[],
  spawnPoints: { position: Vec3; yaw?: number }[],
  arenaBounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  obstacles: InvasionObstacle[],
  worldOcclusionFn?: WorldOcclusionFn | null
): {
  playerHits: {
    playerId: string;
    botId: string;
    damage: number;
    hitPoint: Vec3;
  }[];
};
