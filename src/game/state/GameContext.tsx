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
  KillFeedEntry,
  MatchPhase,
  NetworkStatus,
  PlayerStats,
  PlayerTransform,
  RemotePlayerState,
  WeaponId,
} from '../types';
import { CAMPUS_SPAWN_POINTS, PLAYER_PHYSICS } from '../player/physics';
import { CampusCollider } from '../player/CampusCollider';
import { WEAPONS } from '../weapons/weaponsConfig';
import { networkManager } from '../network/NetworkManager';

export interface EliminationInfo {
  killerName: string;
  isHeadshot: boolean;
  respawnAt: number;
}

interface GameContextValue {
  mode: AppMode;
  setMode: (nextMode: AppMode) => void;
  toggleMode: () => void;

  matchPhase: MatchPhase;
  networkStatus: NetworkStatus;
  pingMs: number | null;
  selfTeam: 'alpha' | 'bravo';
  isPointerLocked: boolean;
  setIsPointerLocked: (locked: boolean) => void;
  hasEnteredArena: boolean;
  isColliderReady: boolean;
  setIsColliderReady: (ready: boolean) => void;

  canvasElementRef: React.MutableRefObject<HTMLCanvasElement | null>;
  campusColliderRef: React.MutableRefObject<CampusCollider | null>;
  remoteHitboxMeshesRef: React.MutableRefObject<Set<THREE.Mesh>>;
  registerRemoteHitbox: (mesh: THREE.Mesh) => void;
  unregisterRemoteHitbox: (mesh: THREE.Mesh) => void;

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

  requestPointerLock: () => void;

  playerTransformRef: React.MutableRefObject<PlayerTransform>;
  playerStats: PlayerStats;
  remotePlayers: RemotePlayerState[];

  isDebugCoordsEnabled: boolean;
  debugCoords: DebugCoordsSnapshot;
  setDebugCoords: (snapshot: DebugCoordsSnapshot) => void;
  toggleDebugCoords: () => void;
  logCurrentCoords: () => void;

  switchWeapon: (weaponId: WeaponId) => void;
  reloadWeapon: () => void;
  fireWeapon: () => boolean;
  respawnPlayer: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

const INITIAL_SPAWN = CAMPUS_SPAWN_POINTS[0];

function createInitialStats(): PlayerStats {
  return {
    id: 'local-player',
    name: 'VCET Cadet',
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
  const [matchPhase] = useState<MatchPhase>('playing');
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(() =>
    networkManager.getStatus()
  );
  const [pingMs, setPingMs] = useState<number | null>(() =>
    networkManager.getPingMs()
  );
  const [selfTeam, setSelfTeam] = useState<'alpha' | 'bravo'>(() =>
    networkManager.getSelfTeam()
  );
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>(() =>
    networkManager.getRemotePlayers()
  );
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [hasEnteredArena, setHasEnteredArena] = useState<boolean>(false);
  const [isColliderReady, setIsColliderReady] = useState<boolean>(false);
  const [playerStats, setPlayerStats] = useState<PlayerStats>(createInitialStats);
  const [floatingDamageNumbers, setFloatingDamageNumbers] = useState<
    FloatingDamageNumber[]
  >([]);
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [eliminationInfo, setEliminationInfo] = useState<EliminationInfo | null>(
    null
  );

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
  const playerStatsRef = useRef<PlayerStats>(playerStats);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastShotAtRef = useRef<number>(0);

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

  const commitStats = useCallback((updater: (prev: PlayerStats) => PlayerStats) => {
    const next = updater(playerStatsRef.current);
    playerStatsRef.current = next;
    setPlayerStats(next);
  }, []);

  const registerRemoteHitbox = useCallback((mesh: THREE.Mesh) => {
    remoteHitboxMeshesRef.current.add(mesh);
  }, []);

  const unregisterRemoteHitbox = useCallback((mesh: THREE.Mesh) => {
    remoteHitboxMeshesRef.current.delete(mesh);
  }, []);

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

  // Subscribe to NetworkManager status, ping, team, combat, and remote players
  useEffect(() => {
    const unsubStatus = networkManager.onStatusChange(setNetworkStatus);
    const unsubPing = networkManager.onPingChange(setPingMs);
    const unsubTeam = networkManager.onSelfTeamChange(setSelfTeam);
    const unsubPlayers = networkManager.onPlayersUpdate(setRemotePlayers);

    const unsubHitConfirmed = networkManager.onHitConfirmed((event) => {
      hitmarkerRef.current.isHeadshot = event.isHeadshot;
      hitmarkerRef.current.triggeredAt = performance.now();
    });

    const unsubDamaged = networkManager.onPlayerDamaged((event) => {
      damageFlashRef.current.triggeredAt = performance.now();
      commitStats((prev) => ({
        ...prev,
        health: event.health,
        maxHealth: event.maxHealth || prev.maxHealth,
        isAlive: event.health > 0,
      }));
    });

    const unsubKilled = networkManager.onPlayerKilled((entry) => {
      setKillFeed((prev) => [entry, ...prev].slice(0, 5));
      setTimeout(() => {
        setKillFeed((prev) => prev.filter((k) => k.id !== entry.id));
      }, 6500);

      const selfId = networkManager.getLocalPlayerId();
      if (entry.killerId === selfId) {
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

    const randomTag = Math.floor(100 + Math.random() * 900);
    networkManager.connect('vcet-arena-1', `VCET-${randomTag}`);

    return () => {
      unsubStatus();
      unsubPing();
      unsubTeam();
      unsubPlayers();
      unsubHitConfirmed();
      unsubDamaged();
      unsubKilled();
      unsubRespawned();
      networkManager.disconnect();
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      if (campusColliderRef.current) {
        campusColliderRef.current.dispose();
        campusColliderRef.current = null;
      }
    };
  }, [commitStats]);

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

  const setMode = useCallback((nextMode: AppMode) => {
    if (nextMode === 'explorer' && typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    setModeState(nextMode);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'game' ? 'explorer' : 'game');
  }, [mode, setMode]);

  const requestPointerLock = useCallback(() => {
    if (mode !== 'game') return;
    const el = canvasElementRef.current;
    if (el && document.pointerLockElement !== el) {
      try {
        const result = el.requestPointerLock?.() as unknown;
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {
            // Browser may reject lock right after ESC cooldown
          });
        }
      } catch {
        // Ignore transient browser lock rejections
      }
    }
  }, [mode]);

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
    if (!prev.isAlive || prev.isReloading) return;

    const weapon = WEAPONS[prev.activeWeaponId];
    const currentMag = prev.magAmmo[prev.activeWeaponId];
    const currentReserve = prev.reserveAmmo[prev.activeWeaponId];

    if (currentMag >= weapon.magSize || currentReserve <= 0) {
      return;
    }

    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    const startedAt = performance.now();

    commitStats((cur) => ({
      ...cur,
      isReloading: true,
      reloadStartedAt: startedAt,
      reloadDurationMs: weapon.reloadTimeMs,
    }));

    reloadTimerRef.current = setTimeout(() => {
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
  }, [commitStats]);

  const fireWeapon = useCallback((): boolean => {
    const prev = playerStatsRef.current;
    if (!prev.isAlive || prev.isReloading) return false;

    const weapon = WEAPONS[prev.activeWeaponId];
    const now = performance.now();
    if (now - lastShotAtRef.current < weapon.fireRateMs) return false;

    if (prev.magAmmo[prev.activeWeaponId] <= 0) {
      if (prev.reserveAmmo[prev.activeWeaponId] > 0) {
        reloadWeapon();
      }
      return false;
    }

    lastShotAtRef.current = now;
    crosshairSpreadRef.current.fireBloom = Math.min(
      14,
      crosshairSpreadRef.current.fireBloom + 5.5
    );

    commitStats((cur) => ({
      ...cur,
      magAmmo: {
        ...cur.magAmmo,
        [cur.activeWeaponId]: Math.max(0, cur.magAmmo[cur.activeWeaponId] - 1),
      },
    }));

    return true;
  }, [commitStats, reloadWeapon]);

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
    const resetStats = createInitialStats();
    playerStatsRef.current = resetStats;
    setPlayerStats(resetStats);
  }, []);

  // Global keyboard shortcuts for weapon switching, reload, and debug toggle (P) in Game Mode
  useEffect(() => {
    if (mode !== 'game') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.repeat) return;

      if (e.code === 'Digit1') switchWeapon('rifle');
      if (e.code === 'Digit2') switchWeapon('smg');
      if (e.code === 'Digit3') switchWeapon('pistol');
      if (e.code === 'KeyR') reloadWeapon();
      if (e.code === 'KeyP') toggleDebugCoords();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, switchWeapon, reloadWeapon, toggleDebugCoords]);

  const value = useMemo<GameContextValue>(
    () => ({
      mode,
      setMode,
      toggleMode,
      matchPhase,
      networkStatus,
      pingMs,
      selfTeam,
      isPointerLocked,
      setIsPointerLocked,
      hasEnteredArena,
      isColliderReady,
      setIsColliderReady,
      canvasElementRef,
      campusColliderRef,
      remoteHitboxMeshesRef,
      registerRemoteHitbox,
      unregisterRemoteHitbox,
      crosshairSpreadRef,
      hitmarkerRef,
      damageFlashRef,
      floatingDamageNumbers,
      pushFloatingDamageNumber,
      killFeed,
      eliminationInfo,
      requestPointerLock,
      playerTransformRef,
      playerStats,
      remotePlayers,
      isDebugCoordsEnabled,
      debugCoords,
      setDebugCoords,
      toggleDebugCoords,
      logCurrentCoords,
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
      networkStatus,
      pingMs,
      selfTeam,
      isPointerLocked,
      hasEnteredArena,
      isColliderReady,
      registerRemoteHitbox,
      unregisterRemoteHitbox,
      floatingDamageNumbers,
      pushFloatingDamageNumber,
      killFeed,
      eliminationInfo,
      requestPointerLock,
      playerStats,
      remotePlayers,
      isDebugCoordsEnabled,
      debugCoords,
      toggleDebugCoords,
      logCurrentCoords,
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
