'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Crosshair, Focus, RotateCw, Zap } from 'lucide-react';
import { useGame } from './GameContext';
import { PLAYER_PHYSICS } from '../player/physics';
import { WEAPONS } from '../weapons/weaponsConfig';
import { soundEngine } from '../audio/SoundEngine';

const JOYSTICK_MAX_RADIUS = 46;
const JOYSTICK_DEADZONE = 0.14;

/**
 * Multi-touch mobile FPS controls:
 * - Left screen zone: floating 360° virtual movement joystick (outer edge auto-sprints)
 * - Right screen zone: smooth drag-to-look touch pad
 * - Right thumb buttons: FIRE (with drag-to-aim tracking), JUMP, RELOAD, and SPRINT lock
 */
export const MobileControls: React.FC = () => {
  const {
    isTouchDevice,
    matchPhase,
    isMobilePaused,
    isScoreboardOpen,
    playerStats,
    playerTransformRef,
    mobileInputRef,
    triggerMobileShotRef,
    settings,
    reloadWeapon,
    isScoped,
    isScopedRef,
    toggleScoped,
  } = useGame();

  const [joystickUi, setJoystickUi] = useState<{
    active: boolean;
    cx: number;
    cy: number;
    dx: number;
    dy: number;
    sprinting: boolean;
  }>({
    active: false,
    cx: 96,
    cy: 0,
    dx: 0,
    dy: 0,
    sprinting: false,
  });
  const [sprintLocked, setSprintLocked] = useState(false);
  const [fireHeld, setFireHeld] = useState(false);

  const joyTouchIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 96, y: 0 });
  const lookTouchIdRef = useRef<number | null>(null);
  const lookPrevRef = useRef({ x: 0, y: 0 });
  const fireTouchIdRef = useRef<number | null>(null);
  const firePrevRef = useRef({ x: 0, y: 0 });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sprintLockedRef = useRef(sprintLocked);
  sprintLockedRef.current = sprintLocked;

  const isVisible =
    isTouchDevice &&
    matchPhase === 'playing' &&
    !isMobilePaused &&
    !isScoreboardOpen &&
    playerStats.isAlive;

  useEffect(() => {
    if (!isVisible) {
      joyTouchIdRef.current = null;
      lookTouchIdRef.current = null;
      fireTouchIdRef.current = null;
      mobileInputRef.current.moveX = 0;
      mobileInputRef.current.moveZ = 0;
      mobileInputRef.current.isSprinting = false;
      mobileInputRef.current.isFiring = false;
      setFireHeld(false);
      setJoystickUi((prev) => (prev.active ? { ...prev, active: false, dx: 0, dy: 0 } : prev));
    }
  }, [isVisible, mobileInputRef]);

  if (!isVisible) return null;

  const applyLookDelta = (dx: number, dy: number, scale = 1) => {
    const scopeScale = isScopedRef.current ? 0.48 : 1.0;
    const sens = 0.0046 * settingsRef.current.mouseSensitivity * scale * scopeScale;
    const t = playerTransformRef.current;
    t.yaw -= dx * sens;
    t.pitch = Math.max(
      -PLAYER_PHYSICS.maxPitch,
      Math.min(PLAYER_PHYSICS.maxPitch, t.pitch - dy * sens)
    );
  };

  const updateJoystickFromTouch = (clientX: number, clientY: number) => {
    const ox = joyOriginRef.current.x;
    const oy = joyOriginRef.current.y;
    const rawDx = clientX - ox;
    const rawDy = clientY - oy;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(JOYSTICK_MAX_RADIUS, dist);
    const scale = dist > 1e-4 ? clampedDist / dist : 0;
    const dx = rawDx * scale;
    const dy = rawDy * scale;

    const normMag = clampedDist / JOYSTICK_MAX_RADIUS;
    if (normMag < JOYSTICK_DEADZONE) {
      mobileInputRef.current.moveX = 0;
      mobileInputRef.current.moveZ = 0;
      mobileInputRef.current.isSprinting = false;
      setJoystickUi({
        active: true,
        cx: ox,
        cy: oy,
        dx,
        dy,
        sprinting: false,
      });
      return;
    }

    const nx = dx / JOYSTICK_MAX_RADIUS;
    const ny = -dy / JOYSTICK_MAX_RADIUS; // Dragging up -> forward (+Z)
    const sprinting = (normMag > 0.78 || sprintLockedRef.current) && ny > 0.2;

    mobileInputRef.current.moveX = nx;
    mobileInputRef.current.moveZ = ny;
    mobileInputRef.current.isSprinting = sprinting;

    setJoystickUi({
      active: true,
      cx: ox,
      cy: oy,
      dx,
      dy,
      sprinting,
    });
  };

  // Left Zone: Floating Virtual Movement Joystick
  const onJoyTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soundEngine.warmup();
    if (joyTouchIdRef.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchIdRef.current = t.identifier;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = Math.max(66, Math.min(w * 0.42, t.clientX));
    const cy = Math.max(h * 0.48, Math.min(h - 70, t.clientY));
    joyOriginRef.current = { x: cx, y: cy };
    updateJoystickFromTouch(t.clientX, t.clientY);
  };

  const onJoyTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const id = joyTouchIdRef.current;
    if (id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === id) {
        updateJoystickFromTouch(t.clientX, t.clientY);
        break;
      }
    }
  };

  const onJoyTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const id = joyTouchIdRef.current;
    if (id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === id) {
        joyTouchIdRef.current = null;
        mobileInputRef.current.moveX = 0;
        mobileInputRef.current.moveZ = 0;
        mobileInputRef.current.isSprinting = false;
        setJoystickUi((prev) => ({
          ...prev,
          active: false,
          dx: 0,
          dy: 0,
          sprinting: false,
        }));
        break;
      }
    }
  };

  // Right Zone: Touch-Look Aim Pad
  const onLookTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soundEngine.warmup();
    if (lookTouchIdRef.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchIdRef.current = t.identifier;
    lookPrevRef.current = { x: t.clientX, y: t.clientY };
  };

  const onLookTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const id = lookTouchIdRef.current;
    if (id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === id) {
        const dx = t.clientX - lookPrevRef.current.x;
        const dy = t.clientY - lookPrevRef.current.y;
        lookPrevRef.current = { x: t.clientX, y: t.clientY };
        applyLookDelta(dx, dy, 1);
        break;
      }
    }
  };

  const onLookTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const id = lookTouchIdRef.current;
    if (id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === id) {
        lookTouchIdRef.current = null;
        break;
      }
    }
  };

  // FIRE Button (supports hold auto-fire AND simultaneous drag-to-aim tracking)
  const onFireTouchStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    soundEngine.warmup();
    const t = e.changedTouches[0];
    if (t && fireTouchIdRef.current === null) {
      fireTouchIdRef.current = t.identifier;
      firePrevRef.current = { x: t.clientX, y: t.clientY };
    }
    mobileInputRef.current.isFiring = true;
    setFireHeld(true);
    triggerMobileShotRef.current?.();
  };

  const onFireTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const id = fireTouchIdRef.current;
    if (id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === id) {
        const dx = t.clientX - firePrevRef.current.x;
        const dy = t.clientY - firePrevRef.current.y;
        firePrevRef.current = { x: t.clientX, y: t.clientY };
        applyLookDelta(dx, dy, 0.85);
        break;
      }
    }
  };

  const onFireTouchEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const id = fireTouchIdRef.current;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (id === null || e.changedTouches[i].identifier === id) {
        fireTouchIdRef.current = null;
        mobileInputRef.current.isFiring = false;
        setFireHeld(false);
        break;
      }
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none touch-none">
      {/* Left Half: Virtual Movement Joystick Touch Area */}
      <div
        onTouchStart={onJoyTouchStart}
        onTouchMove={onJoyTouchMove}
        onTouchEnd={onJoyTouchEnd}
        onTouchCancel={onJoyTouchEnd}
        className="fixed left-0 bottom-0 w-[44%] h-[62%] pointer-events-auto touch-none"
      >
        {/* Resting Joystick Hint Ring when untouched */}
        {!joystickUi.active && (
          <div className="absolute left-5 bottom-4 sm:left-7 sm:bottom-6 w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-white/25 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/30 border border-white/50 flex items-center justify-center text-[8px] sm:text-[9px] font-black text-white/95 tracking-wider">
              MOVE
            </div>
          </div>
        )}
      </div>

      {/* Active Floating Joystick Overlay */}
      {joystickUi.active && (
        <div
          className={`fixed w-28 h-28 -ml-14 -mt-14 rounded-full border-2 backdrop-blur-sm pointer-events-none transition-colors ${
            joystickUi.sprinting
              ? 'border-cyan-400/80 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.28)]'
              : 'border-white/35 bg-slate-950/35'
          }`}
          style={{ left: joystickUi.cx, top: joystickUi.cy }}
        >
          <div
            className={`absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full border-2 shadow-lg ${
              joystickUi.sprinting
                ? 'bg-cyan-400/85 border-white'
                : 'bg-white/75 border-slate-900/50'
            }`}
            style={{
              transform: `translate3d(${joystickUi.dx}px, ${joystickUi.dy}px, 0)`,
            }}
          />
          {joystickUi.sprinting && (
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-black uppercase tracking-widest text-cyan-300">
              SPRINT
            </div>
          )}
        </div>
      )}

      {/* Right Half: Touch-to-Look Aim Zone */}
      <div
        onTouchStart={onLookTouchStart}
        onTouchMove={onLookTouchMove}
        onTouchEnd={onLookTouchEnd}
        onTouchCancel={onLookTouchEnd}
        className="fixed right-0 top-16 bottom-0 w-[56%] pointer-events-auto touch-none"
      />

      {/* Left Sprint-Lock Toggle Pill */}
      <button
        type="button"
        onTouchStart={(e) => {
          e.stopPropagation();
          setSprintLocked((prev) => {
            const next = !prev;
            mobileInputRef.current.sprintLocked = next;
            return next;
          });
        }}
        className={`fixed left-5 bottom-28 sm:left-6 sm:bottom-32 pointer-events-auto touch-none flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider border backdrop-blur-md transition ${
          sprintLocked
            ? 'bg-cyan-500/85 text-slate-950 border-white shadow-lg'
            : 'bg-slate-950/75 text-slate-200 border-slate-700/80'
        }`}
      >
        <Zap className="w-3 h-3" />
        <span>Sprint</span>
      </button>

      {/* Right-Side Ergonomic Action Buttons */}
      <div className="fixed right-3 bottom-3 sm:right-5 sm:bottom-5 pointer-events-none flex items-end gap-2.5 sm:gap-3">
        {/* Rifle Scope Toggle Button (when Vanguard AR-15 Rifle is equipped) */}
        {WEAPONS[playerStats.activeWeaponId].hasScope && (
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              soundEngine.warmup();
              toggleScoped();
            }}
            className={`pointer-events-auto touch-none w-11 h-11 sm:w-12 sm:h-12 mb-0.5 sm:mb-1 rounded-full border flex flex-col items-center justify-center shadow-xl backdrop-blur-md transition ${
              isScoped
                ? 'bg-cyan-400 text-slate-950 border-white shadow-cyan-500/40'
                : 'bg-slate-950/85 border-cyan-400/70 text-cyan-300'
            }`}
          >
            <Focus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="text-[8px] font-black uppercase mt-0.5">2.2x</span>
          </button>
        )}

        {/* Reload Button */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
            soundEngine.warmup();
            reloadWeapon();
          }}
          className="pointer-events-auto touch-none w-11 h-11 sm:w-12 sm:h-12 mb-0.5 sm:mb-1 rounded-full bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border border-amber-400/70 text-amber-300 flex flex-col items-center justify-center shadow-xl backdrop-blur-md"
        >
          <RotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="text-[8px] font-black uppercase mt-0.5">RLD</span>
        </button>

        {/* Jump Button */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
            soundEngine.warmup();
            mobileInputRef.current.jumpQueued = true;
          }}
          className="pointer-events-auto touch-none w-12 h-12 sm:w-14 sm:h-14 mb-2 sm:mb-4 rounded-full bg-slate-950/85 active:bg-emerald-400 active:text-slate-950 border border-emerald-400/70 text-emerald-300 flex flex-col items-center justify-center shadow-xl backdrop-blur-md"
        >
          <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[8px] font-black uppercase">JUMP</span>
        </button>

        {/* Primary FIRE Button (with drag-to-aim tracking) */}
        <button
          type="button"
          onTouchStart={onFireTouchStart}
          onTouchMove={onFireTouchMove}
          onTouchEnd={onFireTouchEnd}
          onTouchCancel={onFireTouchEnd}
          className={`pointer-events-auto touch-none w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex flex-col items-center justify-center shadow-2xl backdrop-blur-md transition-transform ${
            fireHeld
              ? 'scale-95 bg-rose-500 border-white text-white shadow-rose-500/50'
              : 'bg-rose-600/90 border-rose-200/90 text-white shadow-rose-950/50'
          }`}
        >
          <Crosshair className="w-5 h-5 sm:w-7 sm:h-7" />
          <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider mt-0.5">
            FIRE
          </span>
        </button>
      </div>
    </div>
  );
};
