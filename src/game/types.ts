export type AppMode = 'game' | 'explorer';

export type Vec3 = [number, number, number];

export type WeaponId = 'rifle' | 'pistol' | 'smg';

export type NetworkStatus = 'disconnected' | 'connecting' | 'connected' | 'offline-practice';

export type MatchPhase = 'lobby' | 'playing' | 'ended';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  slot: 1 | 2 | 3;
  isAutomatic: boolean;
  damage: number;
  fireRateMs: number;
  magSize: number;
  reserveMax: number;
  reloadTimeMs: number;
  range: number;
  spread: number;
  recoilKick: number;
  color: string;
}

export interface PlayerTransform {
  position: Vec3; // Camera eye world position
  feetY: number;  // Ground contact feet Y position
  yaw: number;
  pitch: number;
  velocity: Vec3;
  isGrounded: boolean;
  isSprinting: boolean;
}

export interface DebugCoordsSnapshot {
  x: number;
  y: number;
  z: number;
  eyeY: number;
  yaw: number;
  isGrounded: boolean;
}

export interface PlayerStats {
  id: string;
  name: string;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  kills: number;
  deaths: number;
  score: number;
  isAlive: boolean;
  activeWeaponId: WeaponId;
  magAmmo: Record<WeaponId, number>;
  reserveAmmo: Record<WeaponId, number>;
  isReloading: boolean;
  reloadStartedAt: number;
  reloadDurationMs: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  position: Vec3;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  activeWeaponId: WeaponId;
  isAlive: boolean;
  team?: 'alpha' | 'bravo';
}

export interface ShootEvent {
  shooterId: string;
  origin: Vec3;
  direction: Vec3;
  hitPoint?: Vec3;
  weaponId: WeaponId;
  timestamp: number;
}

export type HitZone = 'body' | 'head';

export interface PlayerHitPayload {
  targetId: string;
  hitZone: HitZone;
  hitPoint: Vec3;
  weaponId: WeaponId;
}

export interface HitConfirmedEvent {
  targetId: string;
  damage: number;
  isHeadshot: boolean;
  targetHealth: number;
  hitPoint?: Vec3;
  timestamp: number;
}

export interface PlayerDamagedEvent {
  attackerId: string;
  attackerName: string;
  damage: number;
  isHeadshot: boolean;
  health: number;
  maxHealth: number;
  timestamp: number;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam?: 'alpha' | 'bravo';
  victimId: string;
  victimName: string;
  victimTeam?: 'alpha' | 'bravo';
  weaponId: WeaponId;
  isHeadshot: boolean;
  position: Vec3;
  killerStats: { kills: number; deaths: number; score: number };
  victimStats: { kills: number; deaths: number; score: number };
  respawnInMs: number;
  timestamp: number;
}

export interface PlayerRespawnedEvent {
  id: string;
  position: Vec3;
  yaw: number;
  health: number;
  maxHealth: number;
  isAlive: boolean;
}

export interface FloatingDamageNumber {
  id: string;
  damage: number;
  isHeadshot: boolean;
  xPct: number;
  yPct: number;
  createdAt: number;
}
