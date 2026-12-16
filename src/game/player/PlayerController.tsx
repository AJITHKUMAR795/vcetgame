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
const VAULT_CAPSULE_HEIGHT = 1.12;
const VAULT_EYE_HEIGHT = 1.02;
const _glassLocalPt = new THREE.Vector3();
const _headProbeOrigin = new THREE.Vector3();
const _upDir = new THREE.Vector3(0, 1, 0);

interface GlassBoundsCache {
  worldPos: THREE.Vector3;
  invMatrix: THREE.Matrix4;
  worldNormalZ: THREE.Vector3;
  halfW: number;
  halfH: number;
}

function getGlassBounds(mesh: THREE.Mesh): GlassBoundsCache {
  const existing = mesh.userData?.glassBounds as GlassBoundsCache | undefined;
  if (existing) return existing;
  mesh.updateWorldMatrix(true, false);
  const worldPos = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
  const invMatrix = mesh.matrixWorld.clone().invert();
  const worldNormalZ = new THREE.Vector3(0, 0, 1)
    .transformDirection(mesh.matrixWorld)
    .normalize();
  const cache: GlassBoundsCache = {
    worldPos,
    invMatrix,
    worldNormalZ,
    halfW: Number(mesh.userData?.halfW || 2.0),
    halfH: Number(mesh.userData?.halfH || 0.65),
  };
  mesh.userData.glassBounds = cache;
  return cache;
}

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
    breakableGlassMeshesRef,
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
  const windowVaultBlendRef = useRef<number>(0);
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

    // 4. Broken-window vault detection & dynamic crouch-tuck capsule height
    let wantsWindowVault = false;
    const glassSet = breakableGlassMeshesRef.current;
    if (glassSet.size > 0) {
      const px = t.position[0];
      const py = t.feetY;
      const pz = t.position[2];

      for (const gm of glassSet) {
        if (gm.visible) continue; // Only shattered windows (hits >= 3) can be jumped through
        const gb = getGlassBounds(gm);
        const dx = px - gb.worldPos.x;
        const dz = pz - gb.worldPos.z;
        if (dx * dx + dz * dz > 20 || Math.abs(py + 0.9 - gb.worldPos.y) > 2.5) {
          continue;
        }

        _glassLocalPt.set(px, gb.worldPos.y, pz).applyMatrix4(gb.invMatrix);
        const sillY = gb.worldPos.y - gb.halfH;
        const headerY = gb.worldPos.y + gb.halfH;
        const spanHalfW = Math.max(0.25, gb.halfW - 0.32);

        if (
          Math.abs(_glassLocalPt.x) <= spanHalfW &&
          Math.abs(_glassLocalPt.z) <= 1.6 &&
          py >= sillY - 1.35 &&
          py <= headerY - 0.35
        ) {
          const insideOpening = Math.abs(_glassLocalPt.z) < 0.72 && py >= sillY - 0.35;
          const sideSign = _glassLocalPt.z >= 0 ? -1 : 1; // points toward the window plane
          const intoWinNormalX = gb.worldNormalZ.x * sideSign;
          const intoWinNormalZ = gb.worldNormalZ.z * sideSign;
          const desiredDot =
            desiredMove.current.x * intoWinNormalX + desiredMove.current.z * intoWinNormalZ;
          const velDot =
            velocityVec.current.x * intoWinNormalX + velocityVec.current.z * intoWinNormalZ;
          const movingTowardWindow = desiredDot > 0.6 || velDot > 1.2;

          if (insideOpening || ((!t.isGrounded || justJumped) && movingTowardWindow)) {
            wantsWindowVault = true;
            if ((justJumped || (!t.isGrounded && py < sillY + 0.14)) && movingTowardWindow) {
              if (velocityVec.current.y > -2.5) {
                velocityVec.current.y = Math.max(velocityVec.current.y, 8.8);
              }
              if (velDot < 5.2 && Math.abs(_glassLocalPt.z) < 1.35) {
                const boost = 5.2 - Math.max(0, velDot);
                velocityVec.current.x += intoWinNormalX * boost;
                velocityVec.current.z += intoWinNormalZ * boost;
              }
            }
            break;
          }
        }
      }
    }

    // Stay crouched/tucked while directly under a low lintel until headroom is clear
    if (!wantsWindowVault && windowVaultBlendRef.current > 0.02 && campusColliderRef.current) {
      _headProbeOrigin.set(t.position[0], t.feetY + 0.5, t.position[2]);
      const headClearHit = campusColliderRef.current.raycast(
        _headProbeOrigin,
        _upDir,
        0.05,
        PLAYER_PHYSICS.playerHeight - 0.42
      );
      if (headClearHit) {
        wantsWindowVault = true;
      }
    }

    if (justJumped && wantsWindowVault && windowVaultBlendRef.current < 0.85) {
      windowVaultBlendRef.current = 0.85;
    }
    const vaultLerpRate = wantsWindowVault ? 28 : 12;
    windowVaultBlendRef.current = THREE.MathUtils.lerp(
      windowVaultBlendRef.current,
      wantsWindowVault ? 1 : 0,
      1 - Math.exp(-vaultLerpRate * dt)
    );
    const effectiveHeight = THREE.MathUtils.lerp(
      PLAYER_PHYSICS.playerHeight,
      VAULT_CAPSULE_HEIGHT,
      windowVaultBlendRef.current
    );
    const effectiveEyeHeight = THREE.MathUtils.lerp(
      PLAYER_PHYSICS.eyeHeight,
      VAULT_EYE_HEIGHT,
      windowVaultBlendRef.current
    );

    // 5. Gravity
    velocityVec.current.y -= PLAYER_PHYSICS.gravity * dt;

    // 6. Sub-stepped capsule integration
    const radius = PLAYER_PHYSICS.playerRadius;
    const height = effectiveHeight;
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

      // Enforce physical barrier for intact (unbroken) window glass panes
      if (glassSet.size > 0) {
        for (const gm of glassSet) {
          if (!gm.visible) continue;
          const gb = getGlassBounds(gm);
          const dx = curX - gb.worldPos.x;
          const dz = curZ - gb.worldPos.z;
          if (dx * dx + dz * dz > 20) continue;

          const sillY = gb.worldPos.y - gb.halfH;
          const headerY = gb.worldPos.y + gb.halfH;
          if (resolvedFeetY >= headerY - 0.05 || resolvedFeetY + height <= sillY + 0.05) {
            continue;
          }

          _glassLocalPt
            .set(curX, resolvedFeetY + height * 0.5, curZ)
            .applyMatrix4(gb.invMatrix);
          if (Math.abs(_glassLocalPt.x) > gb.halfW + radius * 0.35) continue;

          const minZClear = radius + 0.18;
          if (Math.abs(_glassLocalPt.z) < minZClear) {
            const signZ = _glassLocalPt.z >= 0 ? 1 : -1;
            const push = minZClear - Math.abs(_glassLocalPt.z);
            const nx = gb.worldNormalZ.x * signZ;
            const nz = gb.worldNormalZ.z * signZ;
            curX += nx * push;
            curZ += nz * push;
            capsuleSegment.current.start.x = curX;
            capsuleSegment.current.end.x = curX;
            capsuleSegment.current.start.z = curZ;
            capsuleSegment.current.end.z = curZ;

            const vn = velocityVec.current.x * nx + velocityVec.current.z * nz;
            if (vn < 0) {
              velocityVec.current.x -= vn * nx;
              velocityVec.current.z -= vn * nz;
            }
          }
        }
      }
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
    t.position[1] = resolvedFeetY + effectiveEyeHeight;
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
