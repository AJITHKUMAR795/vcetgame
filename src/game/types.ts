export type AppMode = 'game' | 'explorer';

export type Vec3 = [number, number, number];

export type WeaponId = 'rifle' | 'pistol' | 'smg';

export type NetworkStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'offline-practice';

export type MatchPhase = 'lobby' | 'playing' | 'ended';

export type GameModeType = 'tdm' | 'ffa' | 'invasion';

export type TeamId = 'alpha' | 'omega' | 'ffa' | 'coop';

export type PreferredTeamOption = 'auto' | 'alpha' | 'omega';

export type GraphicsQuality = 'high' | 'low';

export interface GameSettings {
  mouseSensitivity: number; // Multiplier (e.g. 0.3 to 2.5, default 1.0)
  masterVolume: number;     // 0.0 to 1.0
  fov: number;              // Degrees (60 to 105)
  graphicsQuality: GraphicsQuality;
}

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
  hasScope?: boolean;
  scopeFov?: number;
  scopeSpread?: number;
}

export interface WindowUpdateEvent {
  windowId: string;
  hits: number;
  hitPoint?: Vec3;
  shooterId?: string;
}

export interface PlayerTransform {
  position: Vec3; // Camera eye world position
  feetY: number; // Ground contact feet Y position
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
  kills: number;
  deaths: number;
  score: number;
  pingMs: number | null;
  activeWeaponId: WeaponId;
  isAlive: boolean;
  team: TeamId;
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

export interface BotHitPayload {
  botId: string;
  hitZone: HitZone;
  hitPoint: Vec3;
  weaponId: WeaponId;
}

export interface InvasionBotView {
  id: string;
  tier: 'drone' | 'enforcer';
  position: Vec3;
  yaw: number;
  health: number;
  maxHealth: number;
  mode: 'patrol' | 'engage';
}

export interface InvasionBoltView {
  id: string;
  position: Vec3;
  velocity: Vec3;
  tier: 'drone' | 'enforcer';
}

export interface InvasionSnapshot {
  wave: number;
  totalInWave: number;
  remainingHostiles: number;
  nextWaveAt: number | null;
  bots: InvasionBotView[];
  bolts: InvasionBoltView[];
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
  armor?: number;
  timestamp: number;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam?: TeamId;
  victimId: string;
  victimName: string;
  victimTeam?: TeamId;
  weaponId: WeaponId;
  isHeadshot: boolean;
  position: Vec3;
  killerStats: { kills: number; deaths: number; score: number };
  victimStats: { kills: number; deaths: number; score: number };
  teamScores?: { alpha: number; omega: number };
  respawnInMs: number;
  timestamp: number;
}

export interface PlayerRespawnedEvent {
  id: string;
  position: Vec3;
  yaw: number;
  health: number;
  maxHealth: number;
  armor?: number;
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

export interface MatchSnapshot {
  roomId: string;
  gameMode: GameModeType;
  phase: 'playing' | 'ended';
  matchEndsAt: number;
  nextMatchAt: number | null;
  scoreLimit: number;
  teamScores: { alpha: number; omega: number };
  invasion?: InvasionSnapshot | null;
}

export interface MatchStanding {
  id: string;
  name: string;
  team: TeamId;
  kills: number;
  deaths: number;
  score: number;
  pingMs: number | null;
}

export interface MatchSummary {
  winnerTeam: 'alpha' | 'omega' | 'ffa' | 'draw';
  title: string;
  teamScores: { alpha: number; omega: number };
  mvp: MatchStanding | null;
  standings: MatchStanding[];
}

export interface MatchEndedEvent {
  match: MatchSnapshot;
  summary: MatchSummary;
  intermissionMs: number;
}

export interface MatchStartedEvent {
  match: MatchSnapshot;
  players: RemotePlayerState[];
}
