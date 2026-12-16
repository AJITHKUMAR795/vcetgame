'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  AppMode,
  DebugCoordsSnapshot,
  FloatingDamageNumber,
  GameModeType,
  GameSettings,
  HitZone,
  KillFeedEntry,
  MatchPhase,
  MatchSnapshot,
  MatchSummary,
  NetworkStatus,
  PlayerStats,
  PlayerTransform,
  PreferredTeamOption,
  RemotePlayerState,
  TeamId,
  Vec3,
  WeaponId,
} from '../types';
import { CAMPUS_SPAWN_POINTS, PLAYER_PHYSICS } from '../player/physics';
import { CampusCollider } from '../player/CampusCollider';
import { WEAPONS } from '../weapons/weaponsConfig';
import { ConnectLobbyOptions, networkManager } from '../network/NetworkManager';
import { soundEngine } from '../audio/SoundEngine';
import {
  BOT_BODY_DAMAGE,
  BOT_CRIT_DAMAGE,
  InvasionWaveState,
  WAVE_INTERMISSION_MS,
} from '../invasion/invasionCore.mjs';

export interface MobileInputState {
  moveX: number;
  moveZ: number;
  isSprinting: boolean;
  isFiring: boolean;
  jumpQueued: boolean;
  sprintLocked: boolean;
}

export interface EliminationInfo {
  killerName: string;
  isHeadshot: boolean;
  respawnAt: number;
}

export interface InvasionHudState {
  wave: number;
  totalInWave: number;
  remainingHostiles: number;
  nextWaveAt: number | null;
}

interface GameContextValue {
  mode: AppMode;
  setMode: (nextMode: AppMode) => void;
  toggleMode: () => void;

  matchPhase: MatchPhase;
  matchSnapshot: MatchSnapshot;
  matchSummary: MatchSummary | null;
  lobbyOptions: ConnectLobbyOptions;
  joinMatch: (options: ConnectLobbyOptions) => void;
  leaveToLobby: () => void;

  networkStatus: NetworkStatus;
  pingMs: number | null;
  selfTeam: TeamId;
  isPointerLocked: boolean;
  setIsPointerLocked: (locked: boolean) => void;
  isTouchDevice: boolean;
  isTouchDeviceRef: React.MutableRefObject<boolean>;
  isMobilePaused: boolean;
  setIsMobilePaused: (paused: boolean) => void;
  isMobilePausedRef: React.MutableRefObject<boolean>;
  mobileInputRef: React.MutableRefObject<MobileInputState>;
  triggerMobileShotRef: React.MutableRefObject<(() => void) | null>;
  hasEnteredArena: boolean;
  isScoreboardOpen: boolean;
  setIsScoreboardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isColliderReady: boolean;
  setIsColliderReady: (ready: boolean) => void;

  canvasElementRef: React.MutableRefObject<HTMLCanvasElement | null>;
  campusColliderRef: React.MutableRefObject<CampusCollider | null>;
  remoteHitboxMeshesRef: React.MutableRefObject<Set<THREE.Mesh>>;
  registerRemoteHitbox: (mesh: THREE.Mesh) => void;
  unregisterRemoteHitbox: (mesh: THREE.Mesh) => void;

  breakableGlassMeshesRef: React.MutableRefObject<Set<THREE.Mesh>>;
  registerBreakableGlass: (mesh: THREE.Mesh) => void;
  unregisterBreakableGlass: (mesh: THREE.Mesh) => void;
  windowHitsRef: React.MutableRefObject<Map<string, number>>;
  getWindowHits: (windowId: string) => number;
  damageWindow: (windowId: string, hitPoint: Vec3) => number;
  subscribeWindowHits: (listener: (windowId: string | null) => void) => () => void;

  isScoped: boolean;
  isScopedRef: React.MutableRefObject<boolean>;
  setScoped: (scoped: boolean) => void;
  toggleScoped: () => void;

  crosshairSpreadRef: React.MutableRefObject<{
    moveSpread: number;
    fireBloom: number;
    hitMarkerAt: number;
  }>;
  hitmarkerRef: React.MutableRefObject<{
    isHeadshot: boolean;
    triggeredAt: number;
  }>;
  damageFlashRef: React.MutableRefObject<{
    triggeredAt: number;
  }>;

  floatingDamageNumbers: FloatingDamageNumber[];
  pushFloatingDamageNumber: (
    damage: number,
    isHeadshot: boolean,
    xPct: number,
    yPct: number
  ) => void;

  killFeed: KillFeedEntry[];
  eliminationInfo: EliminationInfo | null;

  invasionHud: InvasionHudState;
  setInvasionHud: React.Dispatch<React.SetStateAction<InvasionHudState>>;
  offlineInvasionRef: React.MutableRefObject<InvasionWaveState | null>;
  hitBot: (
    botId: string,
    hitZone: HitZone,
    hitPoint: Vec3,
    weaponId: WeaponId
  ) => { damage: number; isHeadshot: boolean; confirmedLocally: boolean } | null;
  applyOfflineBotDamage: (damage: number, botId: string) => void;
  applyFallDamage: (impactSpeed: number) => void;

  requestPointerLock: () => void;

  playerTransformRef: React.MutableRefObject<PlayerTransform>;
  playerStatsRef: React.MutableRefObject<PlayerStats>;
  playerStats: PlayerStats;
  subscribeAmmo: (listener: () => void) => () => void;
  remotePlayers: RemotePlayerState[];

  isDebugCoordsEnabled: boolean;
  debugCoords: DebugCoordsSnapshot;
  setDebugCoords: (snapshot: DebugCoordsSnapshot) => void;
  toggleDebugCoords: () => void;
  logCurrentCoords: () => void;

  settings: GameSettings;
  updateSettings: (patch: Partial<GameSettings>) => void;
  resetSettings: () => void;

  switchWeapon: (weaponId: WeaponId) => void;
  reloadWeapon: () => void;
  fireWeapon: () => boolean;
  respawnPlayer: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

const INITIAL_SPAWN = CAMPUS_SPAWN_POINTS[0];
const MATCH_DURATION_MS = 5 * 60 * 1000;
const MATCH_SCORE_LIMIT = 25;
const SETTINGS_STORAGE_KEY = 'vcet-arena-settings';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  masterVolume: 0.7,
  fov: 75,
  graphicsQuality: 'high',
};

function createInitialStats(name = 'VCET Cadet'): PlayerStats {
  return {
    id: 'local-player',
    name,
    health: 100,
    maxHealth: 100,
    armor: 50,
    maxArmor: 100,
    kills: 0,
    deaths: 0,
    score: 0,
    isAlive: true,
    activeWeaponId: 'rifle',
    magAmmo: {
      rifle: WEAPONS.rifle.magSize,
      smg: WEAPONS.smg.magSize,
      pistol: WEAPONS.pistol.magSize,
    },
    reserveAmmo: {
      rifle: WEAPONS.rifle.reserveMax,
      smg: WEAPONS.smg.reserveMax,
      pistol: WEAPONS.pistol.reserveMax,
    },
    isReloading: false,
    reloadStartedAt: 0,
    reloadDurationMs: WEAPONS.rifle.reloadTimeMs,
  };
}

function createDefaultMatchSnapshot(
  roomId = 'VCET-ARENA-1',
  gameMode: GameModeType = 'tdm'
): MatchSnapshot {
  return {
    roomId,
    gameMode,
    phase: 'playing',
    matchEndsAt: Date.now() + MATCH_DURATION_MS,
    nextMatchAt: null,
    scoreLimit: MATCH_SCORE_LIMIT,
    teamScores: { alpha: 0, omega: 0 },
  };
}

function formatCoordsSnapshot(t: PlayerTransform): DebugCoordsSnapshot {
  return {
    x: Number(t.position[0].toFixed(2)),
    y: Number(t.feetY.toFixed(2)),
    z: Number(t.position[2].toFixed(2)),
    eyeY: Number(t.position[1].toFixed(2)),
    yaw: Number(t.yaw.toFixed(3)),
    isGrounded: t.isGrounded,
  };
}

export const GameProvider: React.FC<{
  children: React.ReactNode;
  initialMode?: AppMode;
}> = ({ children, initialMode = 'game' }) => {
  const [mode, setModeState] = useState<AppMode>(initialMode);
  const [matchPhase, setMatchPhase] = useState<MatchPhase>('lobby');
  const [lobbyOptions, setLobbyOptions] = useState<ConnectLobbyOptions>(() => ({
    roomId: 'VCET-ARENA-1',
    playerName: `VCET-${Math.floor(100 + Math.random() * 900)}`,
    gameMode: 'tdm',
    preferredTeam: 'auto' as PreferredTeamOption,
  }));
  const [matchSnapshot, setMatchSnapshot] = useState<MatchSnapshot>(() =>
    createDefaultMatchSnapshot()
  );
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);

  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(() =>
    networkManager.getStatus()
  );
  const [pingMs, setPingMs] = useState<number | null>(() =>
    networkManager.getPingMs()
  );
  const [selfTeam, setSelfTeam] = useState<TeamId>(() =>
    networkManager.getSelfTeam()
  );
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>(() =>
    networkManager.getRemotePlayers()
  );
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);
  const [isMobilePaused, setIsMobilePaused] = useState<boolean>(false);
  const [hasEnteredArena, setHasEnteredArena] = useState<boolean>(false);
  const [isScoreboardOpen, setIsScoreboardOpen] = useState<boolean>(false);
  const [isColliderReady, setIsColliderReady] = useState<boolean>(false);
  const [playerStats, setPlayerStats] = useState<PlayerStats>(() =>
    createInitialStats(lobbyOptions.playerName)
  );
  const [floatingDamageNumbers, setFloatingDamageNumbers] = useState<
    FloatingDamageNumber[]
  >([]);
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [eliminationInfo, setEliminationInfo] = useState<EliminationInfo | null>(
    null
  );
  const [invasionHud, setInvasionHud] = useState<InvasionHudState>({
    wave: 1,
    totalInWave: 0,
    remainingHostiles: 0,
    nextWaveAt: null,
  });
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);

  // Hydrate persisted settings from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    soundEngine.setMasterVolume(settings.masterVolume);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_GAME_SETTINGS);
  }, []);

  const [isDebugCoordsEnabled, setIsDebugCoordsEnabled] = useState<boolean>(false);
  const [debugCoords, setDebugCoords] = useState<DebugCoordsSnapshot>({
    x: INITIAL_SPAWN.position[0],
    y: INITIAL_SPAWN.position[1],
    z: INITIAL_SPAWN.position[2],
    eyeY: INITIAL_SPAWN.position[1] + PLAYER_PHYSICS.eyeHeight,
    yaw: INITIAL_SPAWN.yaw,
    isGrounded: true,
  });

  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const campusColliderRef = useRef<CampusCollider | null>(null);
  const remoteHitboxMeshesRef = useRef<Set<THREE.Mesh>>(new Set());
  const breakableGlassMeshesRef = useRef<Set<THREE.Mesh>>(new Set());
  const windowHitsRef = useRef<Map<string, number>>(new Map());
  const windowListenersRef = useRef<Set<(windowId: string | null) => void>>(new Set());
  const offlineMatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isScoped, setIsScopedState] = useState<boolean>(false);
  const isScopedRef = useRef<boolean>(false);
  const offlineInvasionRef = useRef<InvasionWaveState | null>(null);
  const offlineRespawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playerStatsRef = useRef<PlayerStats>(playerStats);
  const isTouchDeviceRef = useRef<boolean>(false);
  const isMobilePausedRef = useRef<boolean>(false);
  isTouchDeviceRef.current = isTouchDevice;
  isMobilePausedRef.current = isMobilePaused;
  const mobileInputRef = useRef<MobileInputState>({
    moveX: 0,
    moveZ: 0,
    isSprinting: false,
    isFiring: false,
    jumpQueued: false,
    sprintLocked: false,
  });
  const triggerMobileShotRef = useRef<(() => void) | null>(null);
  const ammoListenersRef = useRef<Set<() => void>>(new Set());
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastShotAtRef = useRef<number>(0);

  const subscribeAmmo = useCallback((listener: () => void) => {
    ammoListenersRef.current.add(listener);
    return () => {
      ammoListenersRef.current.delete(listener);
    };
  }, []);

  const notifyAmmoListeners = useCallback(() => {
    ammoListenersRef.current.forEach((cb) => cb());
  }, []);

  const crosshairSpreadRef = useRef({
    moveSpread: 0,
    fireBloom: 0,
    hitMarkerAt: 0,
  });

  const hitmarkerRef = useRef({
    isHeadshot: false,
    triggeredAt: 0,
  });

  const damageFlashRef = useRef({
    triggeredAt: 0,
  });

  const playerTransformRef = useRef<PlayerTransform>({
    position: [
      INITIAL_SPAWN.position[0],
      INITIAL_SPAWN.position[1] + PLAYER_PHYSICS.eyeHeight,
      INITIAL_SPAWN.position[2],
    ],
    feetY: INITIAL_SPAWN.position[1],
    yaw: INITIAL_SPAWN.yaw,
    pitch: 0,
    velocity: [0, 0, 0],
    isGrounded: true,
    isSprinting: false,
  });

  const commitStats = useCallback(
    (updater: (prev: PlayerStats) => PlayerStats) => {
      const next = updater(playerStatsRef.current);
      playerStatsRef.current = next;
      setPlayerStats(next);
      notifyAmmoListeners();
    },
    [notifyAmmoListeners]
  );

  const registerRemoteHitbox = useCallback((mesh: THREE.Mesh) => {
    remoteHitboxMeshesRef.current.add(mesh);
  }, []);

  const unregisterRemoteHitbox = useCallback((mesh: THREE.Mesh) => {
    remoteHitboxMeshesRef.current.delete(mesh);
  }, []);

  const registerBreakableGlass = useCallback((mesh: THREE.Mesh) => {
    breakableGlassMeshesRef.current.add(mesh);
  }, []);

  const unregisterBreakableGlass = useCallback((mesh: THREE.Mesh) => {
    breakableGlassMeshesRef.current.delete(mesh);
  }, []);

  const subscribeWindowHits = useCallback((listener: (windowId: string | null) => void) => {
    windowListenersRef.current.add(listener);
    return () => {
      windowListenersRef.current.delete(listener);
    };
  }, []);

  const notifyWindowListeners = useCallback((windowId: string | null) => {
    windowListenersRef.current.forEach((cb) => cb(windowId));
  }, []);

  const getWindowHits = useCallback((windowId: string): number => {
    return windowHitsRef.current.get(windowId) || 0;
  }, []);

  const resetAllWindows = useCallback(() => {
    windowHitsRef.current.clear();
    notifyWindowListeners(null);
  }, [notifyWindowListeners]);

  const damageWindow = useCallback(
    (windowId: string, hitPoint: Vec3): number => {
      const prev = windowHitsRef.current.get(windowId) || 0;
      if (prev >= 3) return 3;
      const next = Math.min(3, prev + 1);
      windowHitsRef.current.set(windowId, next);
      notifyWindowListeners(windowId);
      if (networkManager.getStatus() === 'connected') {
        networkManager.sendWindowHit(windowId, hitPoint);
      }
      return next;
    },
    [notifyWindowListeners]
  );

  const setScoped = useCallback(
    (scoped: boolean) => {
      const canScope =
        scoped &&
        mode === 'game' &&
        matchPhase === 'playing' &&
        playerStatsRef.current.isAlive &&
        !playerStatsRef.current.isReloading &&
        Boolean(WEAPONS[playerStatsRef.current.activeWeaponId].hasScope);
      if (isScopedRef.current === canScope) return;
      isScopedRef.current = canScope;
      setIsScopedState(canScope);
      soundEngine.playScopeToggle(canScope);
    },
    [mode, matchPhase]
  );

  const toggleScoped = useCallback(() => {
    setScoped(!isScopedRef.current);
  }, [setScoped]);

  const pushFloatingDamageNumber = useCallback(
    (damage: number, isHeadshot: boolean, xPct: number, yPct: number) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const createdAt = performance.now();
      setFloatingDamageNumbers((prev) => [
        ...prev.slice(-10),
        { id, damage, isHeadshot, xPct, yPct, createdAt },
      ]);
      setTimeout(() => {
        setFloatingDamageNumbers((prev) => prev.filter((item) => item.id !== id));
      }, 800);
    },
    []
  );

  // Subscribe to NetworkManager events
  useEffect(() => {
    const unsubStatus = networkManager.onStatusChange(setNetworkStatus);
    const unsubPing = networkManager.onPingChange(setPingMs);
    const unsubTeam = networkManager.onSelfTeamChange(setSelfTeam);
    const unsubPlayers = networkManager.onPlayersUpdate(setRemotePlayers);

    const unsubHitConfirmed = networkManager.onHitConfirmed((event) => {
      const now = performance.now();
      const alreadyPlayedLocally = now - hitmarkerRef.current.triggeredAt < 120;
      hitmarkerRef.current.isHeadshot = event.isHeadshot;
      hitmarkerRef.current.triggeredAt = now;
      if (!alreadyPlayedLocally) {
        soundEngine.playHitmarker(event.isHeadshot);
      }
    });

    const unsubDamaged = networkManager.onPlayerDamaged((event) => {
      damageFlashRef.current.triggeredAt = performance.now();
      commitStats((prev) => ({
        ...prev,
        health: event.health,
        maxHealth: event.maxHealth || prev.maxHealth,
        armor: typeof event.armor === 'number' ? event.armor : prev.armor,
        isAlive: event.health > 0,
      }));
    });

    const unsubKilled = networkManager.onPlayerKilled((entry) => {
      setKillFeed((prev) => [entry, ...prev].slice(0, 5));
      setTimeout(() => {
        setKillFeed((prev) => prev.filter((k) => k.id !== entry.id));
      }, 6500);

      if (entry.teamScores) {
        setMatchSnapshot((prev) => ({
          ...prev,
          teamScores: entry.teamScores!,
        }));
      }

      const selfId = networkManager.getLocalPlayerId();
      if (entry.killerId === selfId) {
        soundEngine.playEliminationChime();
        commitStats((prev) => ({
          ...prev,
          kills: entry.killerStats.kills,
          score: entry.killerStats.score,
        }));
      }

      if (entry.victimId === selfId) {
        if (reloadTimerRef.current) {
          clearTimeout(reloadTimerRef.current);
          reloadTimerRef.current = null;
        }
        isScopedRef.current = false;
        setIsScopedState(false);
        commitStats((prev) => ({
          ...prev,
          health: 0,
          isAlive: false,
          isReloading: false,
          deaths: entry.victimStats.deaths,
        }));
        setEliminationInfo({
          killerName: entry.killerName,
          isHeadshot: entry.isHeadshot,
          respawnAt: Date.now() + (entry.respawnInMs || 3000),
        });
      }
    });

    const unsubRespawned = networkManager.onPlayerRespawned((event) => {
      const selfId = networkManager.getLocalPlayerId();
      if (event.id !== selfId) return;

      playerTransformRef.current = {
        position: [
          event.position[0],
          event.position[1] + PLAYER_PHYSICS.eyeHeight,
          event.position[2],
        ],
        feetY: event.position[1],
        yaw: event.yaw,
        pitch: 0,
        velocity: [0, 0, 0],
        isGrounded: true,
        isSprinting: false,
      };
      setEliminationInfo(null);

      commitStats((prev) => ({
        ...prev,
        health: event.health,
        maxHealth: event.maxHealth || 100,
        armor: typeof event.armor === 'number' ? event.armor : 50,
        isAlive: true,
        isReloading: false,
        reloadStartedAt: 0,
        magAmmo: {
          rifle: WEAPONS.rifle.magSize,
          smg: WEAPONS.smg.magSize,
          pistol: WEAPONS.pistol.magSize,
        },
        reserveAmmo: {
          rifle: WEAPONS.rifle.reserveMax,
          smg: WEAPONS.smg.reserveMax,
          pistol: WEAPONS.pistol.reserveMax,
        },
      }));
    });

    const unsubMatchUpdate = networkManager.onMatchUpdate((snapshot) => {
      setMatchSnapshot(snapshot);
      if (snapshot.invasion) {
        const inv = snapshot.invasion;
        setInvasionHud((prev) =>
          prev.wave === inv.wave &&
          prev.totalInWave === inv.totalInWave &&
          prev.remainingHostiles === inv.remainingHostiles &&
          prev.nextWaveAt === inv.nextWaveAt
            ? prev
            : {
                wave: inv.wave,
                totalInWave: inv.totalInWave,
                remainingHostiles: inv.remainingHostiles,
                nextWaveAt: inv.nextWaveAt,
              }
        );
      }
    });

    const unsubMatchEnded = networkManager.onMatchEnded((event) => {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      isScopedRef.current = false;
      setIsScopedState(false);
      setMatchSnapshot(event.match);
      setMatchSummary(event.summary);
      setMatchPhase('ended');
      setEliminationInfo(null);
      setIsScoreboardOpen(false);
    });

    const unsubMatchStarted = networkManager.onMatchStarted((event) => {
      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      isScopedRef.current = false;
      setIsScopedState(false);
      setMatchSnapshot(event.match);
      setMatchSummary(null);
      setMatchPhase('playing');
      setKillFeed([]);
      setEliminationInfo(null);

      const selfId = networkManager.getLocalPlayerId();
      const me = event.players?.find((p) => p.id === selfId);
      const spawnPos = me?.position || INITIAL_SPAWN.position;
      const spawnYaw = typeof me?.yaw === 'number' ? me.yaw : INITIAL_SPAWN.yaw;

      playerTransformRef.current = {
        position: [
          spawnPos[0],
          spawnPos[1] + PLAYER_PHYSICS.eyeHeight,
          spawnPos[2],
        ],
        feetY: spawnPos[1],
        yaw: spawnYaw,
        pitch: 0,
        velocity: [0, 0, 0],
        isGrounded: true,
        isSprinting: false,
      };

      commitStats((prev) => createInitialStats(prev.name));
    });

    const unsubWindowsSync = networkManager.onWindowsSync((hitsMap) => {
      windowHitsRef.current.clear();
      if (hitsMap) {
        for (const [wid, cnt] of Object.entries(hitsMap)) {
          const val = Number(cnt || 0);
          if (val > 0) windowHitsRef.current.set(wid, Math.min(3, val));
        }
      }
      notifyWindowListeners(null);
    });

    const unsubWindowUpdated = networkManager.onWindowUpdated((event) => {
      const prev = windowHitsRef.current.get(event.windowId) || 0;
      const next = Math.max(prev, Math.min(3, Number(event.hits || 0)));
      if (next !== prev) {
        windowHitsRef.current.set(event.windowId, next);
        notifyWindowListeners(event.windowId);
        if (event.shooterId && event.shooterId !== networkManager.getLocalPlayerId()) {
          const pos = event.hitPoint;
          if (pos) {
            const p = playerTransformRef.current.position;
            const d = Math.hypot(pos[0] - p[0], pos[1] - p[1], pos[2] - p[2]);
            if (d < 48) {
              soundEngine.playGlassHit(next >= 3, Math.max(0.15, 1 - d / 48));
            }
          }
        }
      }
    });

    return () => {
      unsubStatus();
      unsubPing();
      unsubTeam();
      unsubPlayers();
      unsubHitConfirmed();
      unsubDamaged();
      unsubKilled();
      unsubRespawned();
      unsubMatchUpdate();
      unsubMatchEnded();
      unsubMatchStarted();
      unsubWindowsSync();
      unsubWindowUpdated();
      networkManager.disconnect();
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      if (offlineRespawnTimerRef.current) clearTimeout(offlineRespawnTimerRef.current);
      if (offlineMatchTimerRef.current) clearTimeout(offlineMatchTimerRef.current);
      if (campusColliderRef.current) {
        campusColliderRef.current.dispose();
        campusColliderRef.current = null;
      }
    };
  }, [commitStats, notifyWindowListeners]);

  // Track browser Pointer Lock state
  useEffect(() => {
    const handleLockChange = () => {
      const locked =
        typeof document !== 'undefined' &&
        document.pointerLockElement !== null &&
        document.pointerLockElement === canvasElementRef.current;
      setIsPointerLocked(locked);
      if (locked) {
        setHasEnteredArena(true);
      } else {
        isScopedRef.current = false;
        setIsScopedState(false);
      }
    };

    const handleLockError = () => {
      setIsPointerLocked(false);
    };

    document.addEventListener('pointerlockchange', handleLockChange);
    document.addEventListener('pointerlockerror', handleLockError);
    return () => {
      document.removeEventListener('pointerlockchange', handleLockChange);
      document.removeEventListener('pointerlockerror', handleLockError);
    };
  }, []);

  // Detect phone/tablet touch devices & switch smoothly if user uses touch input
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
    if (coarse || (hasTouch && window.innerWidth < 1024)) {
      setIsTouchDevice(true);
    }

    const onTouchStart = () => {
      if (!isTouchDeviceRef.current) {
        setIsTouchDevice(true);
      }
      soundEngine.warmup();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && window.innerWidth >= 1024 && !coarse) {
        if (isTouchDeviceRef.current) {
          setIsTouchDevice(false);
        }
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const setMode = useCallback((nextMode: AppMode) => {
    if (nextMode === 'explorer' && typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (nextMode === 'explorer') {
      isScopedRef.current = false;
      setIsScopedState(false);
    }
    setIsScoreboardOpen(false);
    setModeState(nextMode);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'game' ? 'explorer' : 'game');
  }, [mode, setMode]);

  const requestPointerLock = useCallback(() => {
    if (mode !== 'game' || matchPhase !== 'playing') return;
    soundEngine.warmup();
    if (isTouchDeviceRef.current) {
      setIsMobilePaused(false);
      setHasEnteredArena(true);
      return;
    }
    const el = canvasElementRef.current;
    if (el && document.pointerLockElement !== el) {
      try {
        const result = el.requestPointerLock?.() as unknown;
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch {
        // Ignore transient browser lock rejections
      }
    }
  }, [mode, matchPhase]);

  const joinMatch = useCallback(
    (options: ConnectLobbyOptions) => {
      const cleanName = options.playerName.trim() || 'VCET Cadet';
      const cleanRoom = (options.roomId.trim() || 'VCET-ARENA-1').toUpperCase();
      const normalized: ConnectLobbyOptions = {
        ...options,
        playerName: cleanName,
        roomId: cleanRoom,
      };
      if (offlineMatchTimerRef.current) {
        clearTimeout(offlineMatchTimerRef.current);
        offlineMatchTimerRef.current = null;
      }
      isScopedRef.current = false;
      setIsScopedState(false);
      resetAllWindows();
      setLobbyOptions(normalized);
      setMatchSummary(null);
      setKillFeed([]);
      setEliminationInfo(null);
      setIsMobilePaused(false);
      mobileInputRef.current = {
        moveX: 0,
        moveZ: 0,
        isSprinting: false,
        isFiring: false,
        jumpQueued: false,
        sprintLocked: false,
      };
      offlineInvasionRef.current = null;
      setInvasionHud({
        wave: 1,
        totalInWave: 0,
        remainingHostiles: 0,
        nextWaveAt: null,
      });
      setMatchSnapshot(createDefaultMatchSnapshot(cleanRoom, normalized.gameMode));

      const freshStats = createInitialStats(cleanName);
      playerStatsRef.current = freshStats;
      setPlayerStats(freshStats);
      notifyAmmoListeners();
      soundEngine.warmup();

      const spawn = INITIAL_SPAWN;
      playerTransformRef.current = {
        position: [
          spawn.position[0],
          spawn.position[1] + PLAYER_PHYSICS.eyeHeight,
          spawn.position[2],
        ],
        feetY: spawn.position[1],
        yaw: spawn.yaw,
        pitch: 0,
        velocity: [0, 0, 0],
        isGrounded: true,
        isSprinting: false,
      };

      setMatchPhase('playing');
      networkManager.connect(normalized);

      if (isTouchDeviceRef.current) {
        setHasEnteredArena(true);
        return;
      }

      const el = canvasElementRef.current;
      if (el && document.pointerLockElement !== el) {
        try {
          const res = el.requestPointerLock?.() as unknown;
          if (res && typeof (res as Promise<void>).catch === 'function') {
            (res as Promise<void>).catch(() => {});
          }
        } catch {
          // Ignore lock rejection
        }
      }
    },
    [notifyAmmoListeners, resetAllWindows]
  );

  const leaveToLobby = useCallback(() => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (offlineRespawnTimerRef.current) {
      clearTimeout(offlineRespawnTimerRef.current);
      offlineRespawnTimerRef.current = null;
    }
    if (offlineMatchTimerRef.current) {
      clearTimeout(offlineMatchTimerRef.current);
      offlineMatchTimerRef.current = null;
    }
    isScopedRef.current = false;
    setIsScopedState(false);
    resetAllWindows();
    offlineInvasionRef.current = null;
    networkManager.disconnect();
    mobileInputRef.current.isFiring = false;
    mobileInputRef.current.moveX = 0;
    mobileInputRef.current.moveZ = 0;
    setIsMobilePaused(false);
    setHasEnteredArena(false);
    setIsScoreboardOpen(false);
    setMatchSummary(null);
    setEliminationInfo(null);
    setMatchPhase('lobby');
  }, [resetAllWindows]);

  // Offline 5-minute match lifecycle: ends match when timer expires and restores all windows on next match
  useEffect(() => {
    if (
      networkStatus === 'connected' ||
      matchPhase !== 'playing' ||
      matchSnapshot.gameMode === 'invasion'
    ) {
      return;
    }

    const timer = setInterval(() => {
      if (Date.now() < matchSnapshot.matchEndsAt) return;
      clearInterval(timer);
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      isScopedRef.current = false;
      setIsScopedState(false);

      const cur = playerStatsRef.current;
      const nextMatchAt = Date.now() + 10000;
      const standing = {
        id: cur.id,
        name: cur.name,
        team: selfTeam,
        kills: cur.kills,
        deaths: cur.deaths,
        score: cur.score,
        pingMs: null,
      };
      setMatchSnapshot((prev) => ({
        ...prev,
        phase: 'ended',
        nextMatchAt,
      }));
      setMatchSummary({
        winnerTeam: selfTeam === 'omega' ? 'omega' : selfTeam === 'ffa' ? 'ffa' : 'alpha',
        title: `${cur.name} Practice Complete`,
        teamScores: { ...matchSnapshot.teamScores },
        mvp: standing,
        standings: [standing],
      });
      setMatchPhase('ended');
      setIsScoreboardOpen(false);

      if (offlineMatchTimerRef.current) clearTimeout(offlineMatchTimerRef.current);
      offlineMatchTimerRef.current = setTimeout(() => {
        offlineMatchTimerRef.current = null;
        resetAllWindows();
        setMatchSummary(null);
        setKillFeed([]);
        setEliminationInfo(null);
        setMatchSnapshot((prev) =>
          createDefaultMatchSnapshot(prev.roomId, prev.gameMode)
        );
        const spawn = INITIAL_SPAWN;
        playerTransformRef.current = {
          position: [
            spawn.position[0],
            spawn.position[1] + PLAYER_PHYSICS.eyeHeight,
            spawn.position[2],
          ],
          feetY: spawn.position[1],
          yaw: spawn.yaw,
          pitch: 0,
          velocity: [0, 0, 0],
          isGrounded: true,
          isSprinting: false,
        };
        commitStats((prev) => createInitialStats(prev.name));
        setMatchPhase('playing');
      }, 10000);
    }, 500);

    return () => clearInterval(timer);
  }, [
    networkStatus,
    matchPhase,
    matchSnapshot.gameMode,
    matchSnapshot.matchEndsAt,
    matchSnapshot.teamScores,
    selfTeam,
    commitStats,
    resetAllWindows,
  ]);

  const hitBot = useCallback(
    (
      botId: string,
      hitZone: HitZone,
      hitPoint: Vec3,
      weaponId: WeaponId
    ): { damage: number; isHeadshot: boolean; confirmedLocally: boolean } | null => {
      if (networkStatus === 'connected') {
        networkManager.sendBotHitEvent({
          botId,
          hitZone,
          hitPoint,
          weaponId,
        });
        return null;
      }

      const inv = offlineInvasionRef.current;
      if (!inv) return null;
      const idx = inv.bots.findIndex((b) => b.id === botId);
      if (idx === -1) return null;

      const bot = inv.bots[idx];
      const isHeadshot = hitZone === 'head';
      const damage = isHeadshot ? BOT_CRIT_DAMAGE : BOT_BODY_DAMAGE;
      bot.health = Math.max(0, bot.health - damage);

      hitmarkerRef.current.isHeadshot = isHeadshot;
      hitmarkerRef.current.triggeredAt = performance.now();
      soundEngine.playHitmarker(isHeadshot);

      if (bot.health <= 0) {
        const botPos: Vec3 = [...bot.position];
        const botTier = bot.tier;
        inv.bots.splice(idx, 1);
        soundEngine.playEliminationChime();

        const waveCleared = inv.bots.length === 0;
        commitStats((prev) => ({
          ...prev,
          kills: prev.kills + 1,
          score: prev.score + (isHeadshot ? 150 : 100),
          reserveAmmo: waveCleared
            ? {
                rifle: WEAPONS.rifle.reserveMax,
                smg: WEAPONS.smg.reserveMax,
                pistol: WEAPONS.pistol.reserveMax,
              }
            : {
                rifle: Math.min(WEAPONS.rifle.reserveMax, prev.reserveAmmo.rifle + 15),
                smg: Math.min(WEAPONS.smg.reserveMax, prev.reserveAmmo.smg + 20),
                pistol: Math.min(WEAPONS.pistol.reserveMax, prev.reserveAmmo.pistol + 5),
              },
        }));

        const entry: KillFeedEntry = {
          id: `${Date.now()}-${botId}`,
          killerId: playerStatsRef.current.id,
          killerName: playerStatsRef.current.name,
          killerTeam: 'coop',
          victimId: botId,
          victimName: botTier === 'enforcer' ? 'Enforcer Drone' : 'Recon Drone',
          victimTeam: 'omega',
          weaponId,
          isHeadshot,
          position: botPos,
          killerStats: {
            kills: playerStatsRef.current.kills,
            deaths: playerStatsRef.current.deaths,
            score: playerStatsRef.current.score,
          },
          victimStats: { kills: 0, deaths: 0, score: 0 },
          respawnInMs: 0,
          timestamp: Date.now(),
        };
        setKillFeed((prev) => [entry, ...prev].slice(0, 5));
        setTimeout(() => {
          setKillFeed((prev) => prev.filter((k) => k.id !== entry.id));
        }, 6500);

        if (inv.bots.length === 0 && inv.nextWaveAt === null) {
          inv.nextWaveAt = Date.now() + WAVE_INTERMISSION_MS;
        }

        setInvasionHud({
          wave: inv.wave,
          totalInWave: inv.totalInWave,
          remainingHostiles: inv.bots.length,
          nextWaveAt: inv.nextWaveAt,
        });
      }

      return { damage, isHeadshot, confirmedLocally: true };
    },
    [networkStatus, commitStats]
  );

  const applyOfflineBotDamage = useCallback(
    (damage: number, _botId: string) => {
      const cur = playerStatsRef.current;
      if (!cur.isAlive || matchPhase !== 'playing') return;

      damageFlashRef.current.triggeredAt = performance.now();
      const armorAbsorb =
        cur.armor > 0 ? Math.min(cur.armor, Math.floor(damage * 0.3)) : 0;
      const hpLoss = Math.max(1, damage - armorAbsorb);
      const nextHp = Math.max(0, cur.health - hpLoss);
      const nextArmor = Math.max(0, cur.armor - armorAbsorb);

      if (nextHp > 0) {
        commitStats((prev) => ({
          ...prev,
          health: nextHp,
          armor: nextArmor,
        }));
        return;
      }

      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }

      commitStats((prev) => ({
        ...prev,
        health: 0,
        armor: 0,
        isAlive: false,
        isReloading: false,
        deaths: prev.deaths + 1,
      }));
      isScopedRef.current = false;
      setIsScopedState(false);
      setEliminationInfo({
        killerName: 'Hostile Drone',
        isHeadshot: false,
        respawnAt: Date.now() + 3000,
      });

      if (offlineRespawnTimerRef.current) {
        clearTimeout(offlineRespawnTimerRef.current);
      }
      offlineRespawnTimerRef.current = setTimeout(() => {
        offlineRespawnTimerRef.current = null;
        respawnPlayer();
      }, 3000);
    },
    [commitStats, matchPhase] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const logCurrentCoords = useCallback(() => {
    const snap = formatCoordsSnapshot(playerTransformRef.current);
    setDebugCoords(snap);
    console.log(
      `[VCET Spawn Debug] position: [${snap.x}, ${snap.y}, ${snap.z}], yaw: ${snap.yaw} (eyeY: ${snap.eyeY}, grounded: ${snap.isGrounded})`
    );
  }, []);

  const toggleDebugCoords = useCallback(() => {
    setIsDebugCoordsEnabled((prev) => {
      const next = !prev;
      const snap = formatCoordsSnapshot(playerTransformRef.current);
      setDebugCoords(snap);
      console.log(
        `[VCET Spawn Debug ${next ? 'ON' : 'OFF'}] position: [${snap.x}, ${snap.y}, ${snap.z}], yaw: ${snap.yaw}`
      );
      return next;
    });
  }, []);

  const switchWeapon = useCallback(
    (weaponId: WeaponId) => {
      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      if (!WEAPONS[weaponId].hasScope && isScopedRef.current) {
        isScopedRef.current = false;
        setIsScopedState(false);
      }
      commitStats((prev) => ({
        ...prev,
        activeWeaponId: weaponId,
        isReloading: false,
        reloadStartedAt: 0,
        reloadDurationMs: WEAPONS[weaponId].reloadTimeMs,
      }));
    },
    [commitStats]
  );

  const reloadWeapon = useCallback(() => {
    const prev = playerStatsRef.current;
    if (!prev.isAlive || prev.isReloading || matchPhase !== 'playing') return;

    const weapon = WEAPONS[prev.activeWeaponId];
    const currentMag = prev.magAmmo[prev.activeWeaponId];
    const currentReserve = prev.reserveAmmo[prev.activeWeaponId];

    if (currentMag >= weapon.magSize || currentReserve <= 0) {
      return;
    }

    if (isScopedRef.current) {
      isScopedRef.current = false;
      setIsScopedState(false);
    }

    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    const startedAt = performance.now();
    soundEngine.playReloadClick('start');

    commitStats((cur) => ({
      ...cur,
      isReloading: true,
      reloadStartedAt: startedAt,
      reloadDurationMs: weapon.reloadTimeMs,
    }));

    reloadTimerRef.current = setTimeout(() => {
      soundEngine.playReloadClick('finish');
      commitStats((latest) => {
        const wId = latest.activeWeaponId;
        const w = WEAPONS[wId];
        const needed = w.magSize - latest.magAmmo[wId];
        const transfer = Math.min(needed, latest.reserveAmmo[wId]);
        return {
          ...latest,
          isReloading: false,
          reloadStartedAt: 0,
          magAmmo: {
            ...latest.magAmmo,
            [wId]: latest.magAmmo[wId] + transfer,
          },
          reserveAmmo: {
            ...latest.reserveAmmo,
            [wId]: latest.reserveAmmo[wId] - transfer,
          },
        };
      });
      reloadTimerRef.current = null;
    }, weapon.reloadTimeMs);
  }, [commitStats, matchPhase]);

  const fireWeapon = useCallback((): boolean => {
    if (matchPhase !== 'playing') return false;
    const prev = playerStatsRef.current;
    if (!prev.isAlive || prev.isReloading) return false;

    const wId = prev.activeWeaponId;
    const weapon = WEAPONS[wId];
    const now = performance.now();
    const elapsed = now - lastShotAtRef.current;
    if (elapsed < weapon.fireRateMs) return false;

    if (prev.magAmmo[wId] <= 0) {
      if (prev.reserveAmmo[wId] > 0) {
        reloadWeapon();
      } else if (elapsed >= 250) {
        lastShotAtRef.current = now;
        soundEngine.playDryFire();
      }
      return false;
    }

    lastShotAtRef.current =
      elapsed > weapon.fireRateMs * 1.5
        ? now
        : Math.min(now, lastShotAtRef.current + weapon.fireRateMs);
    crosshairSpreadRef.current.fireBloom = Math.min(
      14,
      crosshairSpreadRef.current.fireBloom + 5.5
    );

    // Mutate ammo ref synchronously & notify only the lightweight HUD ammo subscriber
    // to eliminate full React tree re-renders during rapid shooting.
    prev.magAmmo[wId] = Math.max(0, prev.magAmmo[wId] - 1);
    notifyAmmoListeners();

    return true;
  }, [matchPhase, reloadWeapon, notifyAmmoListeners]);

  const applyFallDamage = useCallback(
    (impactSpeed: number) => {
      if (impactSpeed <= 19.5 || matchPhase !== 'playing') return;
      const cur = playerStatsRef.current;
      if (!cur.isAlive) return;

      const dmg = Math.min(45, Math.round((impactSpeed - 18.5) * 3.5));
      if (dmg <= 0) return;

      if (networkStatus === 'connected') {
        networkManager.sendFallDamage(dmg);
        return;
      }

      damageFlashRef.current.triggeredAt = performance.now();
      const nextHp = Math.max(0, cur.health - dmg);
      if (nextHp > 0) {
        commitStats((prev) => ({ ...prev, health: nextHp }));
        return;
      }

      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      commitStats((prev) => ({
        ...prev,
        health: 0,
        isAlive: false,
        isReloading: false,
        deaths: prev.deaths + 1,
      }));
      setEliminationInfo({
        killerName: 'Fall Impact',
        isHeadshot: false,
        respawnAt: Date.now() + 3000,
      });

      if (offlineRespawnTimerRef.current) {
        clearTimeout(offlineRespawnTimerRef.current);
      }
      offlineRespawnTimerRef.current = setTimeout(() => {
        offlineRespawnTimerRef.current = null;
        respawnPlayer();
      }, 3000);
    },
    [commitStats, matchPhase, networkStatus] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const respawnPlayer = useCallback(() => {
    if (reloadTimerRef.current) {
      clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = null;
    }
    const spawn =
      CAMPUS_SPAWN_POINTS[
        Math.floor(Math.random() * CAMPUS_SPAWN_POINTS.length)
      ] || INITIAL_SPAWN;
    playerTransformRef.current = {
      position: [
        spawn.position[0],
        spawn.position[1] + PLAYER_PHYSICS.eyeHeight,
        spawn.position[2],
      ],
      feetY: spawn.position[1],
      yaw: spawn.yaw,
      pitch: 0,
      velocity: [0, 0, 0],
      isGrounded: true,
      isSprinting: false,
    };
    setEliminationInfo(null);
    commitStats((prev) => ({
      ...createInitialStats(prev.name),
      kills: prev.kills,
      deaths: prev.deaths,
      score: prev.score,
    }));
  }, [commitStats]);

  // Global keyboard shortcuts for weapon switching, reload, debug toggle (P), and Tab scoreboard
  useEffect(() => {
    if (mode !== 'game') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === 'Tab' && matchPhase === 'playing') {
        e.preventDefault();
        setIsScoreboardOpen(true);
        return;
      }

      if (e.repeat || matchPhase !== 'playing') return;

      if (e.code === 'Digit1') switchWeapon('rifle');
      if (e.code === 'Digit2') switchWeapon('smg');
      if (e.code === 'Digit3') switchWeapon('pistol');
      if (e.code === 'KeyR') reloadWeapon();
      if (e.code === 'KeyP') toggleDebugCoords();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setIsScoreboardOpen(false);
      }
    };

    const handleBlur = () => {
      setIsScoreboardOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [mode, matchPhase, switchWeapon, reloadWeapon, toggleDebugCoords]);

  const value = useMemo<GameContextValue>(
    () => ({
      mode,
      setMode,
      toggleMode,
      matchPhase,
      matchSnapshot,
      matchSummary,
      lobbyOptions,
      joinMatch,
      leaveToLobby,
      networkStatus,
      pingMs,
      selfTeam,
      isPointerLocked,
      setIsPointerLocked,
      isTouchDevice,
      isTouchDeviceRef,
      isMobilePaused,
      setIsMobilePaused,
      isMobilePausedRef,
      mobileInputRef,
      triggerMobileShotRef,
      hasEnteredArena,
      isScoreboardOpen,
      setIsScoreboardOpen,
      isColliderReady,
      setIsColliderReady,
      canvasElementRef,
      campusColliderRef,
      remoteHitboxMeshesRef,
      registerRemoteHitbox,
      unregisterRemoteHitbox,
      breakableGlassMeshesRef,
      registerBreakableGlass,
      unregisterBreakableGlass,
      windowHitsRef,
      getWindowHits,
      damageWindow,
      subscribeWindowHits,
      isScoped,
      isScopedRef,
      setScoped,
      toggleScoped,
      crosshairSpreadRef,
      hitmarkerRef,
      damageFlashRef,
      floatingDamageNumbers,
      pushFloatingDamageNumber,
      killFeed,
      eliminationInfo,
      invasionHud,
      setInvasionHud,
      offlineInvasionRef,
      hitBot,
      applyOfflineBotDamage,
      applyFallDamage,
      requestPointerLock,
      playerTransformRef,
      playerStatsRef,
      playerStats,
      subscribeAmmo,
      remotePlayers,
      isDebugCoordsEnabled,
      debugCoords,
      setDebugCoords,
      toggleDebugCoords,
      logCurrentCoords,
      settings,
      updateSettings,
      resetSettings,
      switchWeapon,
      reloadWeapon,
      fireWeapon,
      respawnPlayer,
    }),
    [
      mode,
      setMode,
      toggleMode,
      matchPhase,
      matchSnapshot,
      matchSummary,
      lobbyOptions,
      joinMatch,
      leaveToLobby,
      networkStatus,
      pingMs,
      selfTeam,
      isPointerLocked,
      isTouchDevice,
      isMobilePaused,
      hasEnteredArena,
      isScoreboardOpen,
      isColliderReady,
      registerRemoteHitbox,
      unregisterRemoteHitbox,
      registerBreakableGlass,
      unregisterBreakableGlass,
      getWindowHits,
      damageWindow,
      subscribeWindowHits,
      isScoped,
      setScoped,
      toggleScoped,
      floatingDamageNumbers,
      pushFloatingDamageNumber,
      killFeed,
      eliminationInfo,
      invasionHud,
      setInvasionHud,
      offlineInvasionRef,
      hitBot,
      applyOfflineBotDamage,
      applyFallDamage,
      requestPointerLock,
      playerStats,
      subscribeAmmo,
      remotePlayers,
      isDebugCoordsEnabled,
      debugCoords,
      toggleDebugCoords,
      logCurrentCoords,
      settings,
      updateSettings,
      resetSettings,
      switchWeapon,
      reloadWeapon,
      fireWeapon,
      respawnPlayer,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside a GameProvider');
  }
  return ctx;
}
