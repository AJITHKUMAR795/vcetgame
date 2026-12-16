'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Shield,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  Users,
  MapPin,
  RotateCcw,
  Play,
  Skull,
  Crosshair,
  LogOut,
  Clock,
  Sliders,
  Bot,
  Pause,
  Trophy,
} from 'lucide-react';
import { useGame } from './GameContext';
import { ModeToggle } from './ModeToggle';
import { LobbyOverlay } from './LobbyOverlay';
import { ScoreboardOverlay } from './ScoreboardOverlay';
import { MatchEndOverlay } from './MatchEndOverlay';
import { SettingsPanel } from './SettingsPanel';
import { MobileControls } from './MobileControls';
import { WEAPON_LIST, WEAPONS } from '../weapons/weaponsConfig';
import { SolarState } from '@/utils/solarTime';

interface GameHUDProps {
  solarState: SolarState;
  onToggleTimePanel: () => void;
}

function formatMatchTime(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DynamicCrosshair: React.FC<{ isReloading: boolean }> = ({ isReloading }) => {
  const { crosshairSpreadRef, hitmarkerRef } = useGame();
  const topRef = useRef<HTMLSpanElement>(null);
  const bottomRef = useRef<HTMLSpanElement>(null);
  const leftRef = useRef<HTMLSpanElement>(null);
  const rightRef = useRef<HTMLSpanElement>(null);
  const hitmarkerBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const spread = crosshairSpreadRef.current;
      spread.fireBloom *= Math.exp(-12 * dt);
      if (spread.fireBloom < 0.05) spread.fireBloom = 0;

      const gap = 5 + spread.moveSpread + spread.fireBloom + (isReloading ? 6 : 0);

      if (topRef.current) {
        topRef.current.style.transform = `translate(-50%, ${-gap}px)`;
      }
      if (bottomRef.current) {
        bottomRef.current.style.transform = `translate(-50%, ${gap}px)`;
      }
      if (leftRef.current) {
        leftRef.current.style.transform = `translate(${-gap}px, -50%)`;
      }
      if (rightRef.current) {
        rightRef.current.style.transform = `translate(${gap}px, -50%)`;
      }

      if (hitmarkerBoxRef.current) {
        const elapsed = now - hitmarkerRef.current.triggeredAt;
        if (hitmarkerRef.current.triggeredAt > 0 && elapsed < 190) {
          const alpha = 1 - elapsed / 190;
          const isHead = hitmarkerRef.current.isHeadshot;
          const scale = isHead ? 1.25 - (elapsed / 190) * 0.2 : 1.0;
          hitmarkerBoxRef.current.style.opacity = String(alpha);
          hitmarkerBoxRef.current.style.transform = `translate(-50%, -50%) scale(${scale})`;
          hitmarkerBoxRef.current.style.color = isHead ? '#ef4444' : '#ffffff';
        } else {
          hitmarkerBoxRef.current.style.opacity = '0';
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [crosshairSpreadRef, hitmarkerRef, isReloading]);

  return (
    <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
      <div className="relative w-16 h-16">
        {/* Small Center "x" Aim Point */}
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-[1.5px] bg-cyan-300 rotate-45 rounded-full shadow-[0_0_5px_#22d3ee]" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-[1.5px] bg-cyan-300 -rotate-45 rounded-full shadow-[0_0_5px_#22d3ee]" />

        <span
          ref={topRef}
          className="absolute left-1/2 top-1/2 w-0.5 h-2.5 bg-white/90 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.8)] -mt-2.5"
        />
        <span
          ref={bottomRef}
          className="absolute left-1/2 top-1/2 w-0.5 h-2.5 bg-white/90 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.8)]"
        />
        <span
          ref={leftRef}
          className="absolute left-1/2 top-1/2 h-0.5 w-2.5 bg-white/90 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.8)] -ml-2.5"
        />
        <span
          ref={rightRef}
          className="absolute left-1/2 top-1/2 h-0.5 w-2.5 bg-white/90 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.8)]"
        />

        <div
          ref={hitmarkerBoxRef}
          className="absolute left-1/2 top-1/2 w-7 h-7 opacity-0 pointer-events-none"
        >
          <span className="absolute left-1/2 top-1/2 w-2.5 h-0.5 bg-current rounded-full -translate-x-[115%] -translate-y-[115%] rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-2.5 h-0.5 bg-current rounded-full translate-x-[15%] -translate-y-[115%] -rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-2.5 h-0.5 bg-current rounded-full -translate-x-[115%] translate-y-[15%] -rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-2.5 h-0.5 bg-current rounded-full translate-x-[15%] translate-y-[15%] rotate-45 shadow-[0_0_6px_currentColor]" />
        </div>
      </div>
    </div>
  );
};

const ScopeReticleOverlay: React.FC = () => {
  const { hitmarkerRef } = useGame();
  const hitmarkerBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (hitmarkerBoxRef.current) {
        const elapsed = now - hitmarkerRef.current.triggeredAt;
        if (hitmarkerRef.current.triggeredAt > 0 && elapsed < 190) {
          const alpha = 1 - elapsed / 190;
          const isHead = hitmarkerRef.current.isHeadshot;
          const scale = isHead ? 1.25 - (elapsed / 190) * 0.2 : 1.0;
          hitmarkerBoxRef.current.style.opacity = String(alpha);
          hitmarkerBoxRef.current.style.transform = `translate(-50%, -50%) scale(${scale})`;
          hitmarkerBoxRef.current.style.color = isHead ? '#ef4444' : '#ffffff';
        } else {
          hitmarkerBoxRef.current.style.opacity = '0';
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hitmarkerRef]);

  return (
    <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
      {/* Darkened peripheral lens shroud outside circular optic */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 27%, rgba(2, 6, 23, 0.72) 33%, rgba(2, 6, 23, 0.96) 52%)',
        }}
      />

      {/* Circular Tactical 2.2x Scope Lens */}
      <div className="relative w-[min(70vmin,520px)] h-[min(70vmin,520px)] rounded-full border-2 border-slate-900 ring-1 ring-cyan-400/45 shadow-[inset_0_0_48px_rgba(2,6,23,0.9)]">
        {/* Horizontal & Vertical Hairlines */}
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-slate-950/85" />
        <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-slate-950/85" />

        {/* Illuminated Cyan Center Cross & Precision Dot */}
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-[1.5px] bg-cyan-300/65" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-16 w-[1.5px] bg-cyan-300/65" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />

        {/* Stadia Mil-Dot Ticks */}
        {[-24, -14, 14, 24].map((offset) => (
          <React.Fragment key={`mil-${offset}`}>
            <span
              className="absolute left-1/2 -translate-x-1/2 w-2 h-[1px] bg-cyan-200/75"
              style={{ top: `calc(50% + ${offset}%)` }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 h-2 w-[1px] bg-cyan-200/75"
              style={{ left: `calc(50% + ${offset}%)` }}
            />
          </React.Fragment>
        ))}

        {/* Hitmarker X inside Scope */}
        <div
          ref={hitmarkerBoxRef}
          className="absolute left-1/2 top-1/2 w-8 h-8 opacity-0 pointer-events-none"
        >
          <span className="absolute left-1/2 top-1/2 w-3 h-0.5 bg-current rounded-full -translate-x-[115%] -translate-y-[115%] rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-3 h-0.5 bg-current rounded-full translate-x-[15%] -translate-y-[115%] -rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-3 h-0.5 bg-current rounded-full -translate-x-[115%] translate-y-[15%] -rotate-45 shadow-[0_0_6px_currentColor]" />
          <span className="absolute left-1/2 top-1/2 w-3 h-0.5 bg-current rounded-full translate-x-[15%] translate-y-[15%] rotate-45 shadow-[0_0_6px_currentColor]" />
        </div>

        {/* Optic Telemetry Tag */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-cyan-500/35 text-[9px] font-mono font-bold tracking-widest text-cyan-300">
          2.2x OPTIC • [RMB / Q] EXIT
        </div>
      </div>
    </div>
  );
};

const DamageVignette: React.FC<{ health: number; isAlive: boolean }> = ({
  health,
  isAlive,
}) => {
  const { damageFlashRef } = useGame();
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      if (overlayRef.current) {
        const elapsed = now - damageFlashRef.current.triggeredAt;
        let flashOpacity = 0;
        if (damageFlashRef.current.triggeredAt > 0 && elapsed < 480) {
          flashOpacity = (1 - elapsed / 480) * 0.85;
        }
        const lowHpBase = !isAlive
          ? 0.6
          : health <= 35
          ? 0.25 + Math.sin(now * 0.008) * 0.1
          : 0;
        overlayRef.current.style.opacity = String(
          Math.max(flashOpacity, lowHpBase)
        );
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [damageFlashRef, health, isAlive]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 pointer-events-none opacity-0"
      style={{
        background:
          'radial-gradient(circle at center, transparent 42%, rgba(220, 38, 38, 0.72) 100%)',
      }}
    />
  );
};

const WeaponAmmoHUD: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { playerStatsRef, subscribeAmmo, switchWeapon } = useGame();
  const [, setAmmoVersion] = useState(0);

  useEffect(() => {
    return subscribeAmmo(() => {
      setAmmoVersion((v) => v + 1);
    });
  }, [subscribeAmmo]);

  const stats = playerStatsRef.current;
  const activeWeapon = WEAPONS[stats.activeWeaponId];
  const magCount = stats.magAmmo[stats.activeWeaponId];
  const reserveCount = stats.reserveAmmo[stats.activeWeaponId];
  const isLowAmmo = magCount > 0 && magCount <= Math.ceil(activeWeapon.magSize * 0.3);

  const [reloadProgress, setReloadProgress] = useState(0);
  const [reloadRemainingSec, setReloadRemainingSec] = useState(0);

  useEffect(() => {
    if (!stats.isReloading) {
      setReloadProgress(0);
      setReloadRemainingSec(0);
      return;
    }

    let rafId = 0;
    const updateReload = () => {
      const latest = playerStatsRef.current;
      if (!latest.isReloading) {
        setReloadProgress(0);
        setReloadRemainingSec(0);
        return;
      }
      const elapsed = performance.now() - latest.reloadStartedAt;
      const duration = Math.max(1, latest.reloadDurationMs);
      const pct = Math.max(0, Math.min(1, elapsed / duration));
      setReloadProgress(pct);
      setReloadRemainingSec(Math.max(0, (duration - elapsed) / 1000));
      if (pct < 1) {
        rafId = requestAnimationFrame(updateReload);
      }
    };

    rafId = requestAnimationFrame(updateReload);
    return () => cancelAnimationFrame(rafId);
  }, [stats.isReloading, stats.reloadStartedAt, stats.reloadDurationMs, playerStatsRef]);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
      <div className="flex items-center gap-1 sm:gap-1.5">
        {WEAPON_LIST.map((w) => {
          const active = w.id === stats.activeWeaponId;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => switchWeapon(w.id)}
              className={`rounded-lg font-bold border transition ${
                compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
              } ${
                active
                  ? 'bg-slate-100 text-slate-950 border-white shadow-md'
                  : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {compact ? w.id.toUpperCase() : `[${w.slot}] ${w.id.toUpperCase()}`}
            </button>
          );
        })}
      </div>

      <div
        className={`rounded-2xl bg-slate-950/85 border border-slate-800/90 backdrop-blur-xl shadow-2xl space-y-1.5 ${
          compact ? 'min-w-[148px] px-2.5 py-1.5' : 'min-w-[235px] px-4 py-3 space-y-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-bold text-slate-200 uppercase tracking-wider ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                {compact ? activeWeapon.id.toUpperCase() : activeWeapon.name}
              </span>
              {!compact && (
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-mono font-bold text-sky-300">
                  {activeWeapon.isAutomatic ? 'AUTO' : 'SEMI'}
                </span>
              )}
            </div>
            <div className={`text-slate-400 mt-0.5 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
              {stats.isReloading ? (
                <span className="text-amber-400 font-bold">
                  RELOADING {reloadRemainingSec.toFixed(1)}s
                </span>
              ) : magCount === 0 ? (
                <span className="text-rose-400 font-bold animate-pulse">
                  {compact ? 'EMPTY' : 'EMPTY • PRESS [R] TO RELOAD'}
                </span>
              ) : (
                <span>
                  {compact
                    ? 'Ready'
                    : activeWeapon.hasScope
                    ? '[R] Reload • [RMB/Q] Scope'
                    : '[R] Reload • [LMB/F] Fire'}
                </span>
              )}
            </div>
          </div>

          <div className="text-right font-mono">
            <span
              className={`${compact ? 'text-lg' : 'text-2xl'} font-black ${
                magCount === 0
                  ? 'text-rose-400'
                  : isLowAmmo
                  ? 'text-amber-400'
                  : 'text-white'
              }`}
            >
              {magCount}
            </span>
            <span className="text-[10px] sm:text-xs text-slate-400 font-bold">
              {' '}
              / {reserveCount}
            </span>
          </div>
        </div>

        {stats.isReloading && (
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-75"
              style={{ width: `${reloadProgress * 100}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  solarState,
  onToggleTimePanel,
}) => {
  const {
    matchPhase,
    matchSnapshot,
    playerStats,
    remotePlayers,
    networkStatus,
    pingMs,
    selfTeam,
    isPointerLocked,
    isTouchDevice,
    isMobilePaused,
    setIsMobilePaused,
    hasEnteredArena,
    isScoreboardOpen,
    setIsScoreboardOpen,
    isColliderReady,
    isScoped,
    isDebugCoordsEnabled,
    debugCoords,
    floatingDamageNumbers,
    killFeed,
    eliminationInfo,
    invasionHud,
    lobbyOptions,
    joinMatch,
    logCurrentCoords,
    requestPointerLock,
    respawnPlayer,
    leaveToLobby,
    setMode,
  } = useGame();

  const [respawnCountdown, setRespawnCountdown] = useState(0);
  const [matchTimeRemainingMs, setMatchTimeRemainingMs] = useState(5 * 60 * 1000);
  const [waveCountdownSec, setWaveCountdownSec] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    if (matchPhase !== 'playing') return;
    const updateClock = () => {
      setMatchTimeRemainingMs(Math.max(0, matchSnapshot.matchEndsAt - Date.now()));
    };
    updateClock();
    const id = setInterval(updateClock, 250);
    return () => clearInterval(id);
  }, [matchPhase, matchSnapshot.matchEndsAt]);

  useEffect(() => {
    if (!eliminationInfo) {
      setRespawnCountdown(0);
      return;
    }
    const updateTimer = () => {
      const rem = Math.max(0, (eliminationInfo.respawnAt - Date.now()) / 1000);
      setRespawnCountdown(rem);
    };
    updateTimer();
    const id = setInterval(updateTimer, 100);
    return () => clearInterval(id);
  }, [eliminationInfo]);

  useEffect(() => {
    if (!invasionHud.nextWaveAt) {
      setWaveCountdownSec(0);
      return;
    }
    const updateWave = () => {
      const rem = Math.max(0, (invasionHud.nextWaveAt! - Date.now()) / 1000);
      setWaveCountdownSec(rem);
    };
    updateWave();
    const id = setInterval(updateWave, 100);
    return () => clearInterval(id);
  }, [invasionHud.nextWaveAt]);

  if (matchPhase === 'lobby') {
    return <LobbyOverlay />;
  }

  if (matchPhase === 'ended') {
    return <MatchEndOverlay />;
  }

  const isTdm = matchSnapshot.gameMode === 'tdm';
  const isInvasion = matchSnapshot.gameMode === 'invasion';
  const showPlayHud = isTouchDevice ? !isMobilePaused : isPointerLocked;
  const ffaLeaderKills = Math.max(
    playerStats.kills,
    ...remotePlayers.map((p) => p.kills)
  );

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none touch-none font-sans">
      {/* Red Damage Vignette Flash */}
      <DamageVignette health={playerStats.health} isAlive={playerStats.isAlive} />

      {/* Mobile Touch Controls (Joystick, Aim Drag, Fire/Jump/Reload) */}
      <MobileControls />

      {/* Tab-Held Scoreboard */}
      {isScoreboardOpen && <ScoreboardOverlay />}

      {/* Floating Damage Numbers */}
      {floatingDamageNumbers.map((dmg) => (
        <div
          key={dmg.id}
          className={`fixed pointer-events-none font-mono font-black tracking-tight animate-damage-float drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
            dmg.isHeadshot ? 'text-lg text-rose-400' : 'text-sm text-white'
          }`}
          style={{
            left: `${dmg.xPct}%`,
            top: `${dmg.yPct}%`,
          }}
        >
          -{dmg.damage}
          {dmg.isHeadshot && (
            <span className="ml-1 text-[10px] font-extrabold uppercase text-amber-300">
              HEADSHOT
            </span>
          )}
        </div>
      ))}

      {/* Top HUD Row */}
      <div className="flex items-start justify-between p-2 sm:p-4 gap-2 sm:gap-3">
        {/* Top-Left: Arena Branding + Mode Switcher + Solar Time + Mobile Pause/Board */}
        <div className="flex flex-col items-start gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950/85 border border-slate-800/90 backdrop-blur-xl shadow-xl">
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-600 flex items-center justify-center font-black text-slate-950 text-[10px] sm:text-[11px] tracking-wider">
                VCET
              </div>
              <div className="hidden lg:block">
                <div className="text-xs font-extrabold text-white tracking-wide">
                  {matchSnapshot.roomId}
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold">
                  {isColliderReady ? 'BVH Active • [Tab] Board' : 'Loading Colliders...'}
                </div>
              </div>
            </div>

            {!isTouchDevice && <ModeToggle />}

            <button
              type="button"
              onClick={onToggleTimePanel}
              title="Adjust Erode Solar Lighting"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-slate-800 text-xs font-mono font-bold text-slate-200 backdrop-blur-xl transition shadow-lg"
            >
              {solarState.isNight ? (
                <Moon className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{solarState.formattedTime}</span>
            </button>

            {isTouchDevice && (
              <>
                <button
                  type="button"
                  onClick={() => setIsMobilePaused(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-slate-700 text-xs font-bold text-white backdrop-blur-xl shadow-lg"
                >
                  <Pause className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden xs:inline">Menu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsScoreboardOpen((prev) => !prev)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-slate-700 text-xs font-bold text-white backdrop-blur-xl shadow-lg"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                </button>
              </>
            )}
          </div>

          {isDebugCoordsEnabled && (
            <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-950/90 border border-cyan-500/40 backdrop-blur-xl shadow-xl text-[11px] font-mono">
              <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <div className="text-slate-200">
                <span className="text-cyan-400 font-bold">SPAWN DEBUG</span>{' '}
                <span>
                  ({debugCoords.x.toFixed(2)}, {debugCoords.y.toFixed(2)},{' '}
                  {debugCoords.z.toFixed(2)})
                </span>
                <span className="text-slate-500"> • </span>
                <span className="text-slate-300">yaw {debugCoords.yaw.toFixed(2)}</span>
                <span className="text-slate-500"> • </span>
                <span
                  className={
                    debugCoords.isGrounded ? 'text-emerald-400' : 'text-amber-400'
                  }
                >
                  {debugCoords.isGrounded ? 'GROUND' : 'AIR'}
                </span>
              </div>
              <button
                type="button"
                onClick={logCurrentCoords}
                className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold border border-cyan-500/30 transition"
              >
                Log
              </button>
            </div>
          )}
        </div>

        {/* Top-Center: Match Timer / Score Limit OR Invasion Wave & Hostiles */}
        <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-4 py-1 sm:py-2 rounded-xl sm:rounded-2xl bg-slate-950/90 border border-slate-700/80 backdrop-blur-xl shadow-2xl">
          {isInvasion ? (
            <>
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-rose-400" />
                <div>
                  <div className="text-[9px] font-black uppercase tracking-wider text-rose-400">
                    Invasion
                  </div>
                  <div className="font-mono text-sm font-black text-white leading-tight">
                    WAVE {String(invasionHud.wave).padStart(2, '0')}
                  </div>
                </div>
              </div>

              <div className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-center">
                {invasionHud.nextWaveAt ? (
                  <>
                    <div className="font-mono text-xs font-black text-emerald-400">
                      WAVE CLEARED
                    </div>
                    <div className="text-[10px] font-mono text-amber-300">
                      Next in {waveCountdownSec.toFixed(1)}s
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-sm font-black text-rose-300">
                      {invasionHud.remainingHostiles} / {invasionHud.totalInWave}
                    </div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Hostiles Remaining
                    </div>
                  </>
                )}
              </div>

              <div className="text-right">
                <div className="text-[9px] font-black uppercase tracking-wider text-amber-400">
                  Score
                </div>
                <div className="font-mono text-sm font-black text-white leading-tight">
                  {playerStats.score}
                </div>
              </div>
            </>
          ) : isTdm ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                  Alpha
                </span>
                <span className="font-mono text-xl font-black text-white">
                  {matchSnapshot.teamScores.alpha}
                </span>
              </div>

              <div className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 font-mono text-sm font-black text-white">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{formatMatchTime(matchTimeRemainingMs)}</span>
                </div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  First to {matchSnapshot.scoreLimit}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-black text-white">
                  {matchSnapshot.teamScores.omega}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-orange-400">
                  Omega
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                  You
                </span>
                <span className="font-mono text-xl font-black text-white">
                  {playerStats.kills}
                </span>
              </div>

              <div className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 font-mono text-sm font-black text-white">
                  <Clock className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>{formatMatchTime(matchTimeRemainingMs)}</span>
                </div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  FFA • First to {matchSnapshot.scoreLimit}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-black text-white">
                  {ffaLeaderKills}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-400">
                  Leader
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right: Connection Status, Ping/Latency, Telemetry & Kill Feed */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950/85 border border-slate-800 backdrop-blur-xl text-[10px] sm:text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  networkStatus === 'connected'
                    ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                    : networkStatus === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-rose-400'
                }`}
              />
              {networkStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="font-semibold text-slate-200">
                {networkStatus === 'connected'
                  ? 'Live'
                  : networkStatus === 'connecting'
                  ? 'Connecting'
                  : 'Offline'}
              </span>
              <span className="text-slate-600">|</span>
              <span
                className={`font-mono font-bold ${
                  pingMs === null
                    ? 'text-slate-400'
                    : pingMs < 60
                    ? 'text-emerald-400'
                    : pingMs < 140
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
                title="Network Round-Trip Latency"
              >
                {pingMs !== null ? `${pingMs}ms` : '--ms'}
              </span>
              <span className="text-slate-600">|</span>
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-mono font-bold text-white">
                {remotePlayers.length + 1}
              </span>
              {networkStatus === 'connected' && (
                <>
                  <span className="text-slate-600">|</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                      selfTeam === 'omega'
                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                        : selfTeam === 'ffa'
                        ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30'
                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    }`}
                  >
                    {selfTeam}
                  </span>
                </>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-800 backdrop-blur-xl text-xs font-mono">
              <div>
                <span className="text-slate-400">K </span>
                <span className="text-emerald-400 font-bold">{playerStats.kills}</span>
              </div>
              <div>
                <span className="text-slate-400">D </span>
                <span className="text-rose-400 font-bold">{playerStats.deaths}</span>
              </div>
              <div>
                <span className="text-slate-400">PTS </span>
                <span className="text-amber-400 font-bold">{playerStats.score}</span>
              </div>
            </div>
          </div>

          {killFeed.length > 0 && (
            <div className="flex flex-col items-end gap-1.5 mt-1">
              {killFeed.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/85 border border-slate-800/90 backdrop-blur-md text-[11px] font-semibold shadow-lg"
                >
                  <span
                    className={
                      entry.killerTeam === 'omega'
                        ? 'text-orange-400'
                        : entry.killerTeam === 'ffa'
                        ? 'text-fuchsia-400'
                        : 'text-sky-400'
                    }
                  >
                    {entry.killerName}
                  </span>
                  <span className="flex items-center gap-1 text-slate-400">
                    {entry.isHeadshot ? (
                      <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Skull className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    {entry.isHeadshot && (
                      <span className="text-[9px] font-black text-rose-400 uppercase">
                        HS
                      </span>
                    )}
                  </span>
                  <span
                    className={
                      entry.victimTeam === 'omega'
                        ? 'text-orange-400'
                        : entry.victimTeam === 'ffa'
                        ? 'text-fuchsia-400'
                        : 'text-sky-400'
                    }
                  >
                    {entry.victimName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Eliminated / 3-Second Respawn Banner */}
      {eliminationInfo && (
        <div className="fixed inset-x-0 top-24 flex justify-center p-4 pointer-events-none">
          <div className="px-6 py-4 rounded-2xl bg-slate-950/90 border border-rose-500/50 backdrop-blur-xl text-center shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-widest text-rose-400">
              {eliminationInfo.isHeadshot ? 'Headshot Elimination' : 'Eliminated'}
            </div>
            <div className="text-base font-extrabold text-white mt-0.5">
              Eliminated by {eliminationInfo.killerName}
            </div>
            <div className="text-xs font-mono text-amber-300 mt-1">
              Respawning in {respawnCountdown.toFixed(1)}s...
            </div>
          </div>
        </div>
      )}

      {/* Center Dynamic Crosshair / Scope Lens (when active) OR Pause / Settings Menu */}
      {showPlayHud ? (
        playerStats.isAlive &&
        !isScoreboardOpen &&
        (isScoped && WEAPONS[playerStats.activeWeaponId].hasScope ? (
          <ScopeReticleOverlay />
        ) : (
          <DynamicCrosshair isReloading={playerStats.isReloading} />
        ))
      ) : (
        !isScoreboardOpen && (
          <div className="fixed inset-0 z-40 overflow-y-auto flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]">
            {isSettingsOpen ? (
              <SettingsPanel onClose={() => setIsSettingsOpen(false)} />
            ) : (
              <div className="pointer-events-auto max-w-md w-full rounded-2xl bg-slate-950/92 border border-slate-700/80 backdrop-blur-xl p-5 sm:p-6 text-center shadow-2xl">
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-1">
                  {isTouchDevice
                    ? 'Touch Controls Ready'
                    : hasEnteredArena
                    ? 'Paused • ESC to Unlock'
                    : 'Match Active'}
                </div>
                <h2 className="text-xl font-extrabold text-white mb-2">
                  {isTouchDevice
                    ? 'Game Paused'
                    : hasEnteredArena
                    ? 'Game Paused'
                    : 'Click to Lock Aim'}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  {isTouchDevice
                    ? 'Use the left joystick to move/sprint and drag the right side to aim.'
                    : (
                      <>
                        Hold <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">Tab</kbd> anytime to view the live scoreboard.
                      </>
                    )}
                </p>

                {isTouchDevice ? (
                  <div className="grid grid-cols-2 gap-1.5 text-left text-[11px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-xl p-3 mb-5">
                    <div><span className="font-bold text-white">Left Pad</span> Move &amp; Sprint</div>
                    <div><span className="font-bold text-white">Right Drag</span> Aim Camera</div>
                    <div><span className="font-bold text-white">FIRE</span> Shoot &amp; Track</div>
                    <div><span className="font-bold text-white">JUMP / RLD</span> Action</div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 text-left text-[11px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-xl p-3 mb-5">
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">WASD</kbd>{' '}
                      Move
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">LMB / F</kbd>{' '}
                      Shoot (Hold Auto)
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">RMB / Q</kbd>{' '}
                      Rifle Scope (ADS)
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">Shift</kbd>{' '}
                      Sprint
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">Space</kbd>{' '}
                      Jump
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">Tab</kbd>{' '}
                      Scoreboard
                    </div>
                    <div>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-mono">P</kbd>{' '}
                      Debug Coords
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      requestPointerLock();
                    }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black tracking-wide shadow-lg shadow-emerald-500/25 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{hasEnteredArena ? 'Resume' : 'Click to Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                  >
                    <Sliders className="w-3.5 h-3.5 text-sky-400" />
                    <span>Settings</span>
                  </button>

                  {hasEnteredArena && (
                    <button
                      type="button"
                      onClick={() => {
                        respawnPlayer();
                        requestPointerLock();
                      }}
                      className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Respawn</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      joinMatch({
                        ...lobbyOptions,
                        gameMode: isInvasion ? 'tdm' : 'invasion',
                      });
                    }}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition ${
                      isInvasion
                        ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/40'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-rose-400" />
                    <span>{isInvasion ? 'Switch to PvP' : 'Bot Invasion'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={leaveToLobby}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Lobby</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('explorer')}
                    className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                  >
                    Explore
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* Health & Weapon HUD: upper compact row on mobile (keeps bottom thumb zones clear), bottom corners on desktop */}
      <div
        className={`fixed inset-x-0 flex items-start justify-between gap-2 pointer-events-none ${
          isTouchDevice
            ? 'top-12 px-2.5'
            : 'bottom-0 p-4 items-end'
        }`}
      >
        <div
          className={`rounded-2xl bg-slate-950/85 border border-slate-800/90 backdrop-blur-xl shadow-2xl ${
            isTouchDevice ? 'w-36 p-2 space-y-1' : 'w-60 p-3.5 space-y-2'
          }`}
        >
          <div className={`flex items-center justify-between ${isTouchDevice ? 'text-[10px]' : 'text-xs'}`}>
            <span className="flex items-center gap-1 font-bold text-rose-400">
              <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              HP
            </span>
            <span className="font-mono font-extrabold text-white">
              {playerStats.health} / {playerStats.maxHealth}
            </span>
          </div>
          <div className="h-1.5 sm:h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                playerStats.health <= 30
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-rose-500 to-emerald-400'
              }`}
              style={{
                width: `${(playerStats.health / playerStats.maxHealth) * 100}%`,
              }}
            />
          </div>

          <div className={`flex items-center justify-between pt-0.5 ${isTouchDevice ? 'text-[10px]' : 'text-xs'}`}>
            <span className="flex items-center gap-1 font-bold text-sky-400">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              ARMOR
            </span>
            <span className="font-mono font-extrabold text-white">
              {playerStats.armor}
            </span>
          </div>
          <div className="h-1 sm:h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-150"
              style={{
                width: `${(playerStats.armor / playerStats.maxArmor) * 100}%`,
              }}
            />
          </div>
        </div>

        <WeaponAmmoHUD compact={isTouchDevice} />
      </div>
    </div>
  );
};
