'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGame } from '../state/GameContext';
import { clampToCampusBounds, PLAYER_PHYSICS } from './physics';
import { CampusCollider } from './CampusCollider';
import { ARENA_COVER_PROPS } from '../mapConfig';
import { networkManager } from '../network/NetworkManager';
import { soundEngine } from '../audio/SoundEngine';
import { WEAPONS } from '../weapons/weaponsConfig';

const JUMP_PADS = ARENA_COVER_PROPS.filter((p) => p.type === 'jump-pad');

interface PlayerControllerProps {
  campusWorldRef: React.RefObject<THREE.Group | null>;
}

export const PlayerController: React.FC<PlayerControllerProps> = ({
  campusWorldRef,
}) => {
  const { camera, gl } = useThree();
  const {
    canvasElementRef,
    campusColliderRef,
    crosshairSpreadRef,
    setIsColliderReady,
    matchPhase,
    settings,
    applyFallDamage,
    playerTransformRef,
    playerStatsRef,
    isTouchDeviceRef,
    isMobilePausedRef,
    mobileInputRef,
    isDebugCoordsEnabled,
    setDebugCoords,
    isScopedRef,
  } = useGame();

  const keysRef = useRef<Record<string, boolean>>({});
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const desiredMove = useRef(new THREE.Vector3());
  const velocityVec = useRef(new THREE.Vector3());
  const capsuleSegment = useRef(new THREE.Line3());
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  const coyoteTimerRef = useRef<number>(0);
  const jumpBufferRef = useRef<number>(0);
  const lastJumpPadAtRef = useRef<number>(0);
  const stepDistAccumRef = useRef<number>(0);
  const lastNetSyncRef = useRef<number>(0);
  const lastDebugUiSyncRef = useRef<number>(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Build static campus + arena props BVH whenever Game Mode mounts
  useEffect(() => {
    if (campusWorldRef.current) {
      if (campusColliderRef.current) {
        campusColliderRef.current.dispose();
      }
      campusColliderRef.current = CampusCollider.fromObject3D(
        campusWorldRef.current
      );
      setIsColliderReady(true);
    }

    return () => {
      if (campusColliderRef.current) {
        campusColliderRef.current.dispose();
        campusColliderRef.current = null;
      }
      setIsColliderReady(false);
    };
  }, [campusWorldRef, campusColliderRef, setIsColliderReady]);

  // Register WebGL canvas for pointer lock & configure FPS camera projection
  useEffect(() => {
    canvasElementRef.current = gl.domElement;

    const perspectiveCam = camera as THREE.PerspectiveCamera;
    const prevFov = perspectiveCam.fov;
    const prevNear = perspectiveCam.near;

    perspectiveCam.fov = 72;
    perspectiveCam.near = 0.15;
    perspectiveCam.updateProjectionMatrix();

    const t = playerTransformRef.current;
    camera.position.set(t.position[0], t.position[1], t.position[2]);
    euler.current.set(t.pitch, t.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler.current);

    return () => {
      if (document.pointerLockElement === gl.domElement) {
        document.exitPointerLock?.();
      }
      perspectiveCam.fov = prevFov;
      perspectiveCam.near = prevNear;
      perspectiveCam.updateProjectionMatrix();
    };
  }, [camera, gl, canvasElementRef, playerTransformRef]);

  // Keyboard & Pointer Lock mouse look listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      keysRef.current[e.code] = true;
      if (e.code === 'Space') {
        jumpBufferRef.current = PLAYER_PHYSICS.jumpBufferSec;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== gl.domElement) return;
      const t = playerTransformRef.current;
      const scopeSensMult = isScopedRef.current ? 0.48 : 1.0;
      const sens =
        PLAYER_PHYSICS.mouseSensitivity *
        settingsRef.current.mouseSensitivity *
        scopeSensMult;
      t.yaw -= e.movementX * sens;
      t.pitch = Math.max(
        -PLAYER_PHYSICS.maxPitch,
        Math.min(PLAYER_PHYSICS.maxPitch, t.pitch - e.movementY * sens)
      );
      // Sync camera orientation immediately so mid-frame clicks aim accurately without 1-frame lag
      euler.current.set(t.pitch, t.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler.current);
      camera.updateMatrixWorld(false);
    };

    const onCanvasClick = () => {
      if (matchPhase !== 'playing') return;
      soundEngine.warmup();
      if (isTouchDeviceRef.current) return;
      if (document.pointerLockElement !== gl.domElement) {
        try {
          const res = gl.domElement.requestPointerLock?.() as unknown;
          if (res && typeof (res as Promise<void>).catch === 'function') {
            (res as Promise<void>).catch(() => {});
          }
        } catch {
          // Ignore transient lock rejections
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('mousemove', onMouseMove);
    gl.domElement.addEventListener('click', onCanvasClick);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('mousemove', onMouseMove);
      gl.domElement.removeEventListener('click', onCanvasClick);
    };
  }, [gl, camera, playerTransformRef, matchPhase]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = playerTransformRef.current;
    const keys = keysRef.current;

    // Ensure BVH collider is built if meshes mounted after initial effect
    if (!campusColliderRef.current && campusWorldRef.current) {
      campusColliderRef.current = CampusCollider.fromObject3D(
        campusWorldRef.current
      );
      setIsColliderReady(true);
    }

    // 1. Camera look orientation
    euler.current.set(t.pitch, t.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler.current);

    // 2. Smooth horizontal acceleration on XZ plane (supports desktop Pointer Lock AND mobile touch)
    const isLocked = document.pointerLockElement === gl.domElement;
    const isTouchActive = isTouchDeviceRef.current && !isMobilePausedRef.current;
    const curStats = playerStatsRef.current;
    const canMove = (isLocked || isTouchActive) && matchPhase === 'playing' && curStats.isAlive;
    const mob = mobileInputRef.current;

    const kbForward =
      (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
      (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const kbRight =
      (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
      (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);

    const moveForward = canMove
      ? Math.max(-1, Math.min(1, kbForward + mob.moveZ))
      : 0;
    const moveRight = canMove
      ? Math.max(-1, Math.min(1, kbRight + mob.moveX))
      : 0;

    const isSprinting =
      canMove &&
      !isScopedRef.current &&
      ((Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && moveForward > 0) ||
        (mob.isSprinting && Math.hypot(mob.moveX, mob.moveZ) > 0.2));
    t.isSprinting = isSprinting;

    const inputMag = Math.min(1, Math.hypot(moveForward, moveRight));
    const moveMaxSpeed = isSprinting
      ? PLAYER_PHYSICS.sprintSpeed
      : isScopedRef.current
      ? 5.5
      : PLAYER_PHYSICS.walkSpeed;
    const targetSpeed = moveMaxSpeed * (inputMag > 0 ? inputMag : 1);

    forwardVec.current.set(-Math.sin(t.yaw), 0, -Math.cos(t.yaw));
    rightVec.current.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));

    desiredMove.current
      .set(0, 0, 0)
      .addScaledVector(forwardVec.current, moveForward)
      .addScaledVector(rightVec.current, moveRight);

    if (desiredMove.current.lengthSq() > 0) {
      desiredMove.current.normalize().multiplyScalar(targetSpeed);
    }

    const accel = t.isGrounded
      ? PLAYER_PHYSICS.groundAccel
      : PLAYER_PHYSICS.airAccel;
    const blend = 1 - Math.exp(-accel * dt);

    velocityVec.current.set(t.velocity[0], t.velocity[1], t.velocity[2]);
    velocityVec.current.x = THREE.MathUtils.lerp(
      velocityVec.current.x,
      desiredMove.current.x,
      blend
    );
    velocityVec.current.z = THREE.MathUtils.lerp(
      velocityVec.current.z,
      desiredMove.current.z,
      blend
    );

    // 3. Coyote time & buffered jump (keyboard Space OR mobile Jump button)
    if (mob.jumpQueued) {
      jumpBufferRef.current = PLAYER_PHYSICS.jumpBufferSec;
      mob.jumpQueued = false;
    }
    if (t.isGrounded) {
      coyoteTimerRef.current = PLAYER_PHYSICS.coyoteTimeSec;
    } else {
      coyoteTimerRef.current = Math.max(0, coyoteTimerRef.current - dt);
    }
    jumpBufferRef.current = Math.max(0, jumpBufferRef.current - dt);

    let justJumped = false;
    if (canMove && jumpBufferRef.current > 0 && coyoteTimerRef.current > 0) {
      velocityVec.current.y = PLAYER_PHYSICS.jumpVelocity;
      t.isGrounded = false;
      coyoteTimerRef.current = 0;
      jumpBufferRef.current = 0;
      justJumped = true;
    }

    // 4. Gravity
    velocityVec.current.y -= PLAYER_PHYSICS.gravity * dt;

    // 5. Sub-stepped capsule integration (<= 0.12m/step prevents sprinting through thin walls)
    const radius = PLAYER_PHYSICS.playerRadius;
    const height = PLAYER_PHYSICS.playerHeight;
    const totalDx = velocityVec.current.x * dt;
    const totalDy = velocityVec.current.y * dt;
    const totalDz = velocityVec.current.z * dt;
    const horizDist = Math.hypot(totalDx, totalDz);
    const subSteps = Math.max(
      1,
      Math.min(
        5,
        Math.ceil(Math.max(horizDist / 0.18, Math.abs(totalDy) / 0.28))
      )
    );
    const subDt = dt / subSteps;

    const wasGrounded = t.isGrounded;
    const preLandingVelY = velocityVec.current.y;

    let resolvedGrounded = false;
    let resolvedFeetY = t.feetY;
    let curX = t.position[0];
    let curZ = t.position[2];

    for (let s = 0; s < subSteps; s++) {
      const stepDx = velocityVec.current.x * subDt;
      const stepDy = velocityVec.current.y * subDt;
      const stepDz = velocityVec.current.z * subDt;
      const nextFeetY = resolvedFeetY + stepDy;
      const nextX = curX + stepDx;
      const nextZ = curZ + stepDz;

      capsuleSegment.current.start.set(nextX, nextFeetY + radius, nextZ);
      capsuleSegment.current.end.set(nextX, nextFeetY + height - radius, nextZ);

      if (campusColliderRef.current) {
        const res = campusColliderRef.current.resolveCapsule(
          capsuleSegment.current,
          radius,
          height,
          velocityVec.current,
          s === 0 ? wasGrounded : resolvedGrounded,
          s === 0 ? justJumped : false,
          stepDx,
          stepDz,
          PLAYER_PHYSICS.maxStepHeight
        );
        resolvedGrounded = res.grounded;
        resolvedFeetY = res.feetY;
      } else {
        resolvedFeetY = nextFeetY;
        if (resolvedFeetY <= PLAYER_PHYSICS.groundY) {
          resolvedFeetY = PLAYER_PHYSICS.groundY;
          velocityVec.current.y = 0;
          resolvedGrounded = true;
        }
      }

      curX = capsuleSegment.current.start.x;
      curZ = capsuleSegment.current.start.z;
    }

    // Apply realistic fall damage if dropping from upper building floors
    if (!wasGrounded && resolvedGrounded && preLandingVelY < -19.5) {
      applyFallDamage(-preLandingVelY);
    }

    // Clamp inside campus perimeter bounds and stop outward momentum
    const clamped = clampToCampusBounds(
      capsuleSegment.current.start.x,
      capsuleSegment.current.start.z
    );
    if (clamped.x !== capsuleSegment.current.start.x) {
      velocityVec.current.x = 0;
    }
    if (clamped.z !== capsuleSegment.current.start.z) {
      velocityVec.current.z = 0;
    }

    // Jump Pad launch check
    const frameNow = performance.now();
    if (frameNow - lastJumpPadAtRef.current > 280) {
      for (let i = 0; i < JUMP_PADS.length; i++) {
        const pad = JUMP_PADS[i];
        const padRadius = (pad.radius || 1.65) + 0.15;
        const dx = clamped.x - pad.position[0];
        const dz = clamped.z - pad.position[2];
        if (
          dx * dx + dz * dz <= padRadius * padRadius &&
          resolvedFeetY >= pad.position[1] - 0.2 &&
          resolvedFeetY <= pad.position[1] + 0.85
        ) {
          velocityVec.current.y = pad.boostVelocity || 17.5;
          resolvedGrounded = false;
          coyoteTimerRef.current = 0;
          lastJumpPadAtRef.current = frameNow;
          soundEngine.playJumpPad();
          break;
        }
      }
    }

    // Footstep audio synced to ground stride distance
    const actualDx = clamped.x - t.position[0];
    const actualDz = clamped.z - t.position[2];
    const stepMoved = Math.hypot(actualDx, actualDz);
    if (resolvedGrounded && stepMoved > 0.005) {
      stepDistAccumRef.current += stepMoved;
      const stride = t.isSprinting ? 2.8 : 2.1;
      if (stepDistAccumRef.current >= stride) {
        stepDistAccumRef.current = 0;
        soundEngine.playFootstep(t.isSprinting);
      }
    } else if (!resolvedGrounded) {
      stepDistAccumRef.current = 0;
    }

    t.position[0] = clamped.x;
    t.feetY = resolvedFeetY;
    t.position[1] = resolvedFeetY + PLAYER_PHYSICS.eyeHeight;
    t.position[2] = clamped.z;
    t.velocity[0] = velocityVec.current.x;
    t.velocity[1] = velocityVec.current.y;
    t.velocity[2] = velocityVec.current.z;
    t.isGrounded = resolvedGrounded;

    camera.position.set(t.position[0], t.position[1], t.position[2]);

    // Rifle scope ADS zoom OR subtle sprint FOV kick based on user FOV setting
    const perspectiveCam = camera as THREE.PerspectiveCamera;
    const baseFov = settingsRef.current.fov;
    const scopedFov = WEAPONS.rifle.scopeFov ?? Math.max(26, Math.round(baseFov * 0.45));
    const targetFov = isScopedRef.current
      ? scopedFov
      : t.isSprinting
      ? Math.min(115, baseFov + 5)
      : baseFov;
    const fovSpeed = isScopedRef.current ? 16 : 10;
    if (Math.abs(perspectiveCam.fov - targetFov) > 0.05) {
      perspectiveCam.fov = THREE.MathUtils.lerp(
        perspectiveCam.fov,
        targetFov,
        1 - Math.exp(-fovSpeed * dt)
      );
      perspectiveCam.updateProjectionMatrix();
    }

    // Update dynamic crosshair movement spread
    const speedXZ = Math.hypot(t.velocity[0], t.velocity[2]);
    const targetMoveSpread =
      (speedXZ / PLAYER_PHYSICS.sprintSpeed) * 9 + (t.isGrounded ? 0 : 7);
    crosshairSpreadRef.current.moveSpread = THREE.MathUtils.lerp(
      crosshairSpreadRef.current.moveSpread,
      targetMoveSpread,
      1 - Math.exp(-14 * dt)
    );

    // 6. Throttled debug coordinate HUD update when P debug mode is active
    const now = performance.now();
    if (isDebugCoordsEnabled && now - lastDebugUiSyncRef.current >= 100) {
      lastDebugUiSyncRef.current = now;
      setDebugCoords({
        x: Number(t.position[0].toFixed(2)),
        y: Number(t.feetY.toFixed(2)),
        z: Number(t.position[2].toFixed(2)),
        eyeY: Number(t.position[1].toFixed(2)),
        yaw: Number(t.yaw.toFixed(3)),
        isGrounded: t.isGrounded,
      });
    }

    // 7. Throttled multiplayer state sync (25 ticks/sec)
    if (now - lastNetSyncRef.current >= 40) {
      lastNetSyncRef.current = now;
      networkManager.sendPlayerState(
        t,
        curStats.activeWeaponId,
        curStats.health,
        curStats.isAlive
      );
    }
  });

  return null;
};
