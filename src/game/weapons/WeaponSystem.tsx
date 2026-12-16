'use client';

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGame } from '../state/GameContext';
import { WEAPONS } from './weaponsConfig';
import { networkManager } from '../network/NetworkManager';
import { soundEngine } from '../audio/SoundEngine';
import { HitZone } from '../types';

const TRACER_POOL_SIZE = 16;
const SPARK_POOL_SIZE = 120;
const IMPACT_POOL_SIZE = 12;

interface TracerSlot {
  active: boolean;
  age: number;
  maxAge: number;
}

interface SparkSlot {
  active: boolean;
  age: number;
  maxAge: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

interface ImpactSlot {
  active: boolean;
  age: number;
  maxAge: number;
}

const _upAxis = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _spreadVec = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _aimHitNormal = new THREE.Vector3();
const _aimQuat = new THREE.Quaternion();
const _tracerDelta = new THREE.Vector3();
const _tracerMid = new THREE.Vector3();
const _sparkQuat = new THREE.Quaternion();
const _sparkScale = new THREE.Vector3();
const _sparkMatrix = new THREE.Matrix4();
const _sparkVelDir = new THREE.Vector3();
const _tangent1 = new THREE.Vector3();
const _tangent2 = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _playerHitPoint = new THREE.Vector3();
const _playerRaycaster = new THREE.Raycaster();
const _glassRaycaster = new THREE.Raycaster();
const _pointBlankBox = new THREE.Box3();
const _hitboxScratch: THREE.Mesh[] = [];
const _glassScratch: THREE.Mesh[] = [];
const _rayHitsScratch: THREE.Intersection[] = [];
const _glassHitsScratch: THREE.Intersection[] = [];
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

function disposeObject3DResources(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

export const WeaponSystem: React.FC = () => {
  const {
    camera,
    gl,
    scene,
  } = useThree();
  const {
    campusColliderRef,
    remoteHitboxMeshesRef,
    breakableGlassMeshesRef,
    damageWindow,
    isScopedRef,
    setScoped,
    toggleScoped,
    hitmarkerRef,
    pushFloatingDamageNumber,
    hitBot,
    matchSnapshot,
    matchPhase,
    selfTeam,
    playerStats,
    playerStatsRef,
    playerTransformRef,
    isTouchDeviceRef,
    isMobilePausedRef,
    mobileInputRef,
    triggerMobileShotRef,
    fireWeapon,
  } = useGame();

  const matchSnapshotRef = useRef(matchSnapshot);
  matchSnapshotRef.current = matchSnapshot;
  const matchPhaseRef = useRef(matchPhase);
  matchPhaseRef.current = matchPhase;
  const selfTeamRef = useRef(selfTeam);
  selfTeamRef.current = selfTeam;

  // Camera-locked viewmodel hierarchy (zero frame-lag attachment)
  const cameraRigRef = useRef<THREE.Group | null>(null);
  const weaponPivotRef = useRef<THREE.Group | null>(null);
  const muzzleTipRef = useRef<THREE.Group | null>(null);
  const muzzleMeshRef = useRef<THREE.Mesh | null>(null);
  const muzzleLightRef = useRef<THREE.PointLight | null>(null);
  const aimCrossRef = useRef<THREE.Group | null>(null);
  const aimBar1Ref = useRef<THREE.Mesh | null>(null);
  const aimBar2Ref = useRef<THREE.Mesh | null>(null);

  // World-space VFX pools
  const tracerMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const tracerDataRef = useRef<TracerSlot[]>(
    Array.from({ length: TRACER_POOL_SIZE }, () => ({
      active: false,
      age: 0,
      maxAge: 0.11,
    }))
  );
  const tracerCursorRef = useRef(0);

  const sparkInstancedRef = useRef<THREE.InstancedMesh | null>(null);
  const sparkDataRef = useRef<SparkSlot[]>(
    Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      age: 0,
      maxAge: 0.28,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    }))
  );
  const sparkCursorRef = useRef(0);

  const impactMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const impactDataRef = useRef<ImpactSlot[]>(
    Array.from({ length: IMPACT_POOL_SIZE }, () => ({
      active: false,
      age: 0,
      maxAge: 0.16,
    }))
  );
  const impactCursorRef = useRef(0);

  // Animation & input state
  const isMouseDownRef = useRef(false);
  const isFireKeyDownRef = useRef(false);
  const fireBufferUntilRef = useRef(0);
  const recoilZRef = useRef(0);
  const recoilPitchRef = useRef(0);
  const recoilRollRef = useRef(0);
  const flashTimerRef = useRef(0);
  const bobClockRef = useRef(0);
  const reloadAnimRef = useRef(0);
  const scopeBlendRef = useRef(0);
  const rmbDownAtRef = useRef(0);

  const activeWeapon = WEAPONS[playerStats.activeWeaponId];

  // Shared geometries for pooled VFX
  const tracerGeo = useMemo(
    () => new THREE.CylinderGeometry(0.02, 0.02, 1, 6, 1, true),
    []
  );
  const sparkGeo = useMemo(() => new THREE.BoxGeometry(0.045, 0.045, 0.14), []);
  const sparkMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );
  const impactGeo = useMemo(() => new THREE.SphereGeometry(0.14, 10, 10), []);

  useEffect(() => {
    const instanced = sparkInstancedRef.current;
    const tracers = tracerMeshesRef.current;
    const impacts = impactMeshesRef.current;
    const rig = cameraRigRef.current;
    const aimCross = aimCrossRef.current;

    if (instanced) {
      for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        instanced.setMatrixAt(i, _zeroMatrix);
      }
      instanced.instanceMatrix.needsUpdate = true;
    }

    return () => {
      tracerGeo.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      impactGeo.dispose();
      instanced?.dispose();
      tracers.forEach((m) => (m?.material as THREE.Material | undefined)?.dispose());
      impacts.forEach((m) => (m?.material as THREE.Material | undefined)?.dispose());
      disposeObject3DResources(rig);
      disposeObject3DResources(aimCross);
    };
  }, [tracerGeo, sparkGeo, sparkMat, impactGeo]);

  // Attach viewmodel rig directly to camera so turning never lags by 1 frame
  useEffect(() => {
    const rig = cameraRigRef.current;
    if (!rig) return;

    const wasCameraInScene = camera.parent === scene;
    if (!wasCameraInScene) {
      scene.add(camera);
    }
    camera.add(rig);

    return () => {
      camera.remove(rig);
      if (!wasCameraInScene && camera.parent === scene) {
        scene.remove(camera);
      }
    };
  }, [camera, scene]);

  // Project server-confirmed hits into floating screen-space damage numbers
  useEffect(() => {
    const unsub = networkManager.onHitConfirmed((event) => {
      let xPct = 50;
      let yPct = 46;
      if (event.hitPoint) {
        _projVec.set(event.hitPoint[0], event.hitPoint[1], event.hitPoint[2]);
        _projVec.project(camera);
        if (_projVec.z < 1) {
          xPct = Math.max(12, Math.min(88, (_projVec.x * 0.5 + 0.5) * 100));
          yPct = Math.max(12, Math.min(88, (-_projVec.y * 0.5 + 0.5) * 100));
        }
      }
      pushFloatingDamageNumber(event.damage, event.isHeadshot, xPct, yPct);
    });
    return () => unsub();
  }, [camera, pushFloatingDamageNumber]);

  const spawnTracer = useCallback(
    (start: THREE.Vector3, end: THREE.Vector3, colorHex: string) => {
      const idx = tracerCursorRef.current;
      tracerCursorRef.current = (idx + 1) % TRACER_POOL_SIZE;

      const mesh = tracerMeshesRef.current[idx];
      const slot = tracerDataRef.current[idx];
      if (!mesh || !slot) return;

      _tracerDelta.subVectors(end, start);
      const dist = _tracerDelta.length();
      if (dist < 0.05) return;

      _tracerMid.addVectors(start, end).multiplyScalar(0.5);
      mesh.position.copy(_tracerMid);
      mesh.scale.set(1, dist, 1);
      mesh.quaternion.setFromUnitVectors(
        _upAxis,
        _tracerDelta.divideScalar(dist)
      );

      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(colorHex);
      mat.opacity = 0.95;

      mesh.visible = true;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.085;
    },
    []
  );

  const spawnImpactSparks = useCallback(
    (point: THREE.Vector3, normal: THREE.Vector3, count = 12, speedMult = 1) => {
      // Build orthonormal basis around hit surface normal
      if (Math.abs(normal.y) < 0.9) {
        _tangent1.set(0, 1, 0).cross(normal).normalize();
      } else {
        _tangent1.set(1, 0, 0).cross(normal).normalize();
      }
      _tangent2.crossVectors(normal, _tangent1).normalize();

      const sparkCount = count;
      for (let i = 0; i < sparkCount; i++) {
        const idx = sparkCursorRef.current;
        sparkCursorRef.current = (idx + 1) % SPARK_POOL_SIZE;
        const slot = sparkDataRef.current[idx];

        slot.active = true;
        slot.age = 0;
        slot.maxAge = (0.22 + Math.random() * 0.18) * (speedMult > 1 ? 1.25 : 1);
        slot.pos.copy(point).addScaledVector(normal, 0.04);

        const angle = Math.random() * Math.PI * 2;
        const radial = 0.35 + Math.random() * 0.75;
        const out = 0.45 + Math.random() * 0.85;
        const speed = (4.5 + Math.random() * 6.5) * speedMult;

        _sparkVelDir
          .set(0, 0, 0)
          .addScaledVector(normal, out)
          .addScaledVector(_tangent1, Math.cos(angle) * radial)
          .addScaledVector(_tangent2, Math.sin(angle) * radial)
          .normalize()
          .multiplyScalar(speed);

        slot.vel.copy(_sparkVelDir);
      }

      // Impact glow flash
      const impIdx = impactCursorRef.current;
      impactCursorRef.current = (impIdx + 1) % IMPACT_POOL_SIZE;
      const impMesh = impactMeshesRef.current[impIdx];
      const impSlot = impactDataRef.current[impIdx];
      if (impMesh && impSlot) {
        impMesh.position.copy(point).addScaledVector(normal, 0.05);
        impMesh.scale.setScalar(1);
        (impMesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
        impMesh.visible = true;
        impSlot.active = true;
        impSlot.age = 0;
        impSlot.maxAge = 0.14;
      }
    },
    []
  );

  const isGameplayInputReady = useCallback(() => {
    if (document.pointerLockElement === gl.domElement) return true;
    return (
      isTouchDeviceRef.current &&
      matchPhaseRef.current === 'playing' &&
      !isMobilePausedRef.current
    );
  }, [gl, isTouchDeviceRef, isMobilePausedRef]);

  const tryShoot = useCallback((): boolean => {
    if (!isGameplayInputReady()) return false;

    const didFire = fireWeapon();
    if (!didFire) return false;

    fireBufferUntilRef.current = 0;

    const weaponId = playerStatsRef.current.activeWeaponId;
    const weapon = WEAPONS[weaponId];
    soundEngine.playGunshot(weaponId);

    // Immediate recoil kickback & muzzle flash (applied synchronously before tracer read)
    recoilZRef.current = weapon.recoilKick;
    recoilPitchRef.current = weapon.recoilKick * 1.45;
    recoilRollRef.current = (Math.random() - 0.5) * 0.09;
    flashTimerRef.current = 0.05;

    if (weaponPivotRef.current) {
      weaponPivotRef.current.position.z = -0.44 + recoilZRef.current;
      weaponPivotRef.current.rotation.x = recoilPitchRef.current;
      weaponPivotRef.current.rotation.z = recoilRollRef.current;
    }
    if (muzzleMeshRef.current) {
      muzzleMeshRef.current.rotation.z = Math.random() * Math.PI * 2;
      muzzleMeshRef.current.visible = true;
    }
    if (muzzleLightRef.current) {
      muzzleLightRef.current.intensity = 8;
    }

    // Ensure camera & viewmodel world matrices are current on this exact input event
    camera.updateMatrixWorld(true);

    // Hitscan raycast from center of camera (near=0.01 supports point-blank shots)
    camera.getWorldPosition(_rayOrigin);
    camera.getWorldDirection(_rayDir);

    // Apply subtle movement + weapon spread (precision tightened when scoped)
    const speedXZ = Math.hypot(
      playerTransformRef.current.velocity[0],
      playerTransformRef.current.velocity[2]
    );
    const baseSpread =
      isScopedRef.current && weapon.scopeSpread !== undefined
        ? weapon.scopeSpread
        : weapon.spread;
    const totalSpread =
      baseSpread + (speedXZ > 0.5 ? (isScopedRef.current ? 0.002 : 0.008) : 0);
    if (totalSpread > 0) {
      _spreadVec.set(
        (Math.random() - 0.5) * totalSpread,
        (Math.random() - 0.5) * totalSpread,
        (Math.random() - 0.5) * totalSpread
      );
      _rayDir.add(_spreadVec).normalize();
    }

    const worldHit = campusColliderRef.current?.raycast(
      _rayOrigin,
      _rayDir,
      0.01,
      weapon.range
    );
    const maxWorldDist = worldHit ? worldHit.distance : weapon.range;

    // Test against unbroken breakable window glass panes
    let glassHit: THREE.Intersection | null = null;
    if (breakableGlassMeshesRef.current.size > 0) {
      _glassScratch.length = 0;
      for (const gm of breakableGlassMeshesRef.current) {
        if (gm.visible) {
          _glassScratch.push(gm);
        }
      }
      if (_glassScratch.length > 0) {
        _glassRaycaster.set(_rayOrigin, _rayDir);
        _glassRaycaster.near = 0.01;
        _glassRaycaster.far = maxWorldDist;
        _glassHitsScratch.length = 0;
        _glassRaycaster.intersectObjects(_glassScratch, false, _glassHitsScratch);
        if (_glassHitsScratch.length > 0 && _glassHitsScratch[0].distance < maxWorldDist) {
          glassHit = _glassHitsScratch[0];
        }
      }
    }

    const maxPlayerDist = glassHit ? glassHit.distance : maxWorldDist;

    // Test against remote player & invasion bot hitboxes before wall distance (zero allocations)
    let hitTargetId: string | null = null;
    let hitBotId: string | null = null;
    let hitZone: HitZone = 'body';

    const canHitEnemyMesh = (obj: THREE.Object3D): boolean => {
      const botId = obj.userData?.targetBotId as string | undefined;
      if (botId) return true;
      const targetId = obj.userData?.targetPlayerId as string | undefined;
      if (!targetId) return false;
      const targetPlayer = networkManager.getRemotePlayerById(targetId);
      if (
        (matchSnapshotRef.current.gameMode === 'tdm' &&
          targetPlayer &&
          targetPlayer.team === selfTeamRef.current) ||
        matchSnapshotRef.current.gameMode === 'invasion'
      ) {
        return false;
      }
      return true;
    };

    if (remoteHitboxMeshesRef.current.size > 0) {
      _hitboxScratch.length = 0;
      for (const hb of remoteHitboxMeshesRef.current) {
        hb.updateWorldMatrix(true, false);
        _hitboxScratch.push(hb);
      }
      _playerRaycaster.set(_rayOrigin, _rayDir);
      _playerRaycaster.near = 0.01;
      _playerRaycaster.far = maxPlayerDist;

      _rayHitsScratch.length = 0;
      _playerRaycaster.intersectObjects(_hitboxScratch, false, _rayHitsScratch);
      for (let i = 0; i < _rayHitsScratch.length; i++) {
        const hitItem = _rayHitsScratch[i];
        if (hitItem.distance >= maxPlayerDist) continue;
        if (!canHitEnemyMesh(hitItem.object)) continue;

        const botId = hitItem.object.userData?.targetBotId as string | undefined;
        if (botId) {
          hitBotId = botId;
          hitZone = (hitItem.object.userData?.hitZone as HitZone | undefined) || 'body';
          _playerHitPoint.copy(hitItem.point);
          break;
        }

        const targetId = hitItem.object.userData?.targetPlayerId as string | undefined;
        if (targetId) {
          hitTargetId = targetId;
          hitZone = (hitItem.object.userData?.hitZone as HitZone | undefined) || 'body';
          _playerHitPoint.copy(hitItem.point);
          break;
        }
      }

      // Point-blank fallback: if camera is inside a target's hitbox volume (< 0.5m)
      if (!hitBotId && !hitTargetId) {
        for (let i = 0; i < _hitboxScratch.length; i++) {
          const hb = _hitboxScratch[i];
          if (!canHitEnemyMesh(hb)) continue;
          _pointBlankBox.setFromObject(hb);
          if (_pointBlankBox.containsPoint(_rayOrigin)) {
            const botId = hb.userData?.targetBotId as string | undefined;
            const targetId = hb.userData?.targetPlayerId as string | undefined;
            if (botId) {
              hitBotId = botId;
              hitZone = (hb.userData?.hitZone as HitZone | undefined) || 'body';
              _playerHitPoint.copy(_rayOrigin).addScaledVector(_rayDir, 0.25);
              break;
            }
            if (targetId) {
              hitTargetId = targetId;
              hitZone = (hb.userData?.hitZone as HitZone | undefined) || 'body';
              _playerHitPoint.copy(_rayOrigin).addScaledVector(_rayDir, 0.25);
              break;
            }
          }
        }
      }
    }

    if (hitBotId) {
      _hitPoint.copy(_playerHitPoint);
      _hitNormal.copy(_rayDir).negate();
      spawnImpactSparks(_hitPoint, _hitNormal);
      const isCrit = hitZone === 'head';
      hitmarkerRef.current.isHeadshot = isCrit;
      hitmarkerRef.current.triggeredAt = performance.now();
      soundEngine.playHitmarker(isCrit);

      const localRes = hitBot(
        hitBotId,
        hitZone,
        [_hitPoint.x, _hitPoint.y, _hitPoint.z],
        weaponId
      );
      if (localRes?.confirmedLocally) {
        _projVec.copy(_hitPoint).project(camera);
        let xPct = 50;
        let yPct = 46;
        if (_projVec.z < 1) {
          xPct = Math.max(12, Math.min(88, (_projVec.x * 0.5 + 0.5) * 100));
          yPct = Math.max(12, Math.min(88, (-_projVec.y * 0.5 + 0.5) * 100));
        }
        pushFloatingDamageNumber(localRes.damage, localRes.isHeadshot, xPct, yPct);
      }
    } else if (hitTargetId) {
      _hitPoint.copy(_playerHitPoint);
      _hitNormal.copy(_rayDir).negate();
      spawnImpactSparks(_hitPoint, _hitNormal);
      const isHead = hitZone === 'head';
      hitmarkerRef.current.isHeadshot = isHead;
      hitmarkerRef.current.triggeredAt = performance.now();
      soundEngine.playHitmarker(isHead);

      networkManager.sendHitEvent({
        targetId: hitTargetId,
        hitZone,
        hitPoint: [_hitPoint.x, _hitPoint.y, _hitPoint.z],
        weaponId,
      });
    } else if (glassHit) {
      _hitPoint.copy(glassHit.point);
      if (glassHit.face?.normal) {
        _hitNormal.copy(glassHit.face.normal).normalize();
      } else {
        _hitNormal.copy(_rayDir).negate();
      }
      if (_hitNormal.dot(_rayDir) > 0) {
        _hitNormal.negate();
      }
      const wid = glassHit.object.userData?.windowId as string | undefined;
      const nextHits = wid
        ? damageWindow(wid, [_hitPoint.x, _hitPoint.y, _hitPoint.z])
        : 1;
      const shattered = nextHits >= 3;
      soundEngine.playGlassHit(shattered);
      spawnImpactSparks(_hitPoint, _hitNormal, shattered ? 24 : 10, shattered ? 1.35 : 0.9);
    } else if (worldHit) {
      _hitPoint.copy(worldHit.point);
      if (worldHit.face?.normal) {
        _hitNormal.copy(worldHit.face.normal).normalize();
      } else {
        _hitNormal.copy(_rayDir).negate();
      }
      // Ensure normal faces back toward shooter for double-sided planes
      if (_hitNormal.dot(_rayDir) > 0) {
        _hitNormal.negate();
      }
      spawnImpactSparks(_hitPoint, _hitNormal);
    } else {
      _hitPoint.copy(_rayOrigin).addScaledVector(_rayDir, weapon.range);
    }

    // Muzzle barrel origin for tracer line (keep tracer forward at point-blank < 0.78m)
    const hitDist = _rayOrigin.distanceTo(_hitPoint);
    if (muzzleTipRef.current && hitDist >= 0.78) {
      muzzleTipRef.current.getWorldPosition(_muzzleWorld);
    } else {
      _muzzleWorld.copy(_rayOrigin).addScaledVector(_rayDir, Math.min(0.15, hitDist * 0.25));
      _muzzleWorld.y -= 0.06;
    }

    spawnTracer(_muzzleWorld, _hitPoint, weapon.color);

    networkManager.sendShootEvent({
      shooterId: networkManager.getLocalPlayerId(),
      origin: [_muzzleWorld.x, _muzzleWorld.y, _muzzleWorld.z],
      direction: [_rayDir.x, _rayDir.y, _rayDir.z],
      hitPoint: [_hitPoint.x, _hitPoint.y, _hitPoint.z],
      weaponId,
      timestamp: Date.now(),
    });
    return true;
  }, [
    gl,
    isGameplayInputReady,
    fireWeapon,
    playerStatsRef,
    camera,
    playerTransformRef,
    campusColliderRef,
    remoteHitboxMeshesRef,
    breakableGlassMeshesRef,
    damageWindow,
    isScopedRef,
    hitmarkerRef,
    hitBot,
    pushFloatingDamageNumber,
    spawnImpactSparks,
    spawnTracer,
  ]);

  // Register instant mobile FIRE button hook + pointer/keyboard listeners
  useEffect(() => {
    triggerMobileShotRef.current = () => {
      fireBufferUntilRef.current = performance.now() + 140;
      tryShoot();
    };
    return () => {
      triggerMobileShotRef.current = null;
    };
  }, [triggerMobileShotRef, tryShoot]);

  // Pointer, mouse & keyboard fire listeners (buffered clicks + reliable moving/trackpad support)
  useEffect(() => {
    const startMouseFire = () => {
      if (document.pointerLockElement !== gl.domElement) return;
      isMouseDownRef.current = true;
      fireBufferUntilRef.current = performance.now() + 140;
      tryShoot();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button === 0) {
        startMouseFire();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        startMouseFire();
      } else if (e.button === 2) {
        if (document.pointerLockElement !== gl.domElement) return;
        if (!WEAPONS[playerStatsRef.current.activeWeaponId].hasScope) return;
        e.preventDefault();
        if (isScopedRef.current) {
          rmbDownAtRef.current = 0;
          setScoped(false);
        } else {
          rmbDownAtRef.current = performance.now();
          setScoped(true);
        }
      }
    };

    const handleButtonUp = (e: MouseEvent | PointerEvent) => {
      if (e.button === 0) {
        isMouseDownRef.current = false;
      } else if (e.button === 2 && rmbDownAtRef.current > 0) {
        const heldMs = performance.now() - rmbDownAtRef.current;
        rmbDownAtRef.current = 0;
        // Hold-to-ADS (>= 190ms) releases cleanly on up; quick tap toggles!
        if (heldMs >= 190) {
          setScoped(false);
        }
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (
        document.pointerLockElement === gl.domElement ||
        matchPhaseRef.current === 'playing'
      ) {
        e.preventDefault();
      }
    };

    const handlePointerMove = (e: MouseEvent | PointerEvent) => {
      if (document.pointerLockElement !== gl.domElement) return;
      // Recover held mouse state if a browser dropped the initial down event,
      // but never force-clear on transient 0-buttons move events.
      if ((e.buttons & 1) === 1 && !isMouseDownRef.current) {
        isMouseDownRef.current = true;
        fireBufferUntilRef.current = performance.now() + 140;
        tryShoot();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'KeyF') {
        if (document.pointerLockElement !== gl.domElement) return;
        isFireKeyDownRef.current = true;
        fireBufferUntilRef.current = performance.now() + 140;
        if (!e.repeat) {
          tryShoot();
        }
      }
      if (e.code === 'KeyQ' && !e.repeat) {
        if (document.pointerLockElement !== gl.domElement) return;
        toggleScoped();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyF') {
        isFireKeyDownRef.current = false;
      }
    };

    const resetInputs = () => {
      isMouseDownRef.current = false;
      isFireKeyDownRef.current = false;
      fireBufferUntilRef.current = 0;
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('pointerup', handleButtonUp);
    window.addEventListener('mouseup', handleButtonUp);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', resetInputs);
    document.addEventListener('pointerlockchange', resetInputs);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('pointerup', handleButtonUp);
      window.removeEventListener('mouseup', handleButtonUp);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetInputs);
      document.removeEventListener('pointerlockchange', resetInputs);
    };
  }, [gl, tryShoot, playerStatsRef, isScopedRef, setScoped, toggleScoped]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const liveStats = playerStatsRef.current;
    const liveWeapon = WEAPONS[liveStats.activeWeaponId];

    // 1. Hold-to-auto-fire (desktop mouse/F OR mobile FIRE button) + 140ms buffered tap fire
    const hasBufferedFire = performance.now() <= fireBufferUntilRef.current;
    const isHoldingAuto =
      isMouseDownRef.current ||
      isFireKeyDownRef.current ||
      mobileInputRef.current.isFiring;
    if (
      isGameplayInputReady() &&
      ((isHoldingAuto && liveWeapon.isAutomatic) || hasBufferedFire)
    ) {
      tryShoot();
    }

    // 2. Viewmodel walk/sprint bobbing, recoil recovery, and reload tilt
    const vel = playerTransformRef.current.velocity;
    const speedXZ = Math.hypot(vel[0], vel[2]);
    const isMoving = speedXZ > 0.5 && playerTransformRef.current.isGrounded;
    const bobRate = playerTransformRef.current.isSprinting ? 13 : isMoving ? 9.5 : 2.1;
    bobClockRef.current += dt * bobRate;

    const bobX = isMoving ? Math.cos(bobClockRef.current * 0.5) * 0.014 : Math.cos(bobClockRef.current) * 0.002;
    const bobY = isMoving ? Math.abs(Math.sin(bobClockRef.current)) * 0.014 : Math.sin(bobClockRef.current) * 0.0025;

    const decay = 1 - Math.exp(-18 * dt);
    recoilZRef.current = THREE.MathUtils.lerp(recoilZRef.current, 0, decay);
    recoilPitchRef.current = THREE.MathUtils.lerp(recoilPitchRef.current, 0, decay);
    recoilRollRef.current = THREE.MathUtils.lerp(recoilRollRef.current, 0, decay);

    const targetReload = liveStats.isReloading ? 1 : 0;
    reloadAnimRef.current = THREE.MathUtils.lerp(
      reloadAnimRef.current,
      targetReload,
      1 - Math.exp(-10 * dt)
    );

    const targetScope = isScopedRef.current && liveWeapon.hasScope && !liveStats.isReloading ? 1 : 0;
    scopeBlendRef.current = THREE.MathUtils.lerp(
      scopeBlendRef.current,
      targetScope,
      1 - Math.exp(-18 * dt)
    );
    const sb = scopeBlendRef.current;

    if (weaponPivotRef.current) {
      weaponPivotRef.current.visible = sb < 0.72;
      const hipX = 0.24 + bobX * (1 - sb * 0.85) - reloadAnimRef.current * 0.05;
      const hipY = -0.21 + bobY * (1 - sb * 0.85) - reloadAnimRef.current * 0.14;
      const hipZ = -0.44 + recoilZRef.current * (1 - sb * 0.5) + reloadAnimRef.current * 0.06;
      weaponPivotRef.current.position.set(
        THREE.MathUtils.lerp(hipX, 0, sb),
        THREE.MathUtils.lerp(hipY, -0.092, sb),
        THREE.MathUtils.lerp(hipZ, -0.27, sb)
      );
      weaponPivotRef.current.rotation.set(
        recoilPitchRef.current * (1 - sb * 0.55) - reloadAnimRef.current * 0.52,
        reloadAnimRef.current * 0.35,
        recoilRollRef.current * (1 - sb * 0.6) + reloadAnimRef.current * 0.42
      );
    }

    // 3. Muzzle flash light & mesh
    flashTimerRef.current = Math.max(0, flashTimerRef.current - dt);
    const flashOn = flashTimerRef.current > 0;
    if (muzzleMeshRef.current) {
      muzzleMeshRef.current.visible = flashOn;
    }
    if (muzzleLightRef.current) {
      muzzleLightRef.current.intensity = flashOn
        ? 8 * (flashTimerRef.current / 0.05)
        : 0;
    }

    // 4. Update fast-fading tracers
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const slot = tracerDataRef.current[i];
      const mesh = tracerMeshesRef.current[i];
      if (!slot.active || !mesh) continue;

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
      } else {
        const life = 1 - slot.age / slot.maxAge;
        (mesh.material as THREE.MeshBasicMaterial).opacity = life * 0.95;
      }
    }

    // 5. Update pooled impact sparks
    if (sparkInstancedRef.current) {
      let dirty = false;
      for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        const s = sparkDataRef.current[i];
        if (!s.active) continue;

        dirty = true;
        s.age += dt;
        if (s.age >= s.maxAge) {
          s.active = false;
          sparkInstancedRef.current.setMatrixAt(i, _zeroMatrix);
          continue;
        }

        s.vel.y -= 16 * dt;
        s.vel.multiplyScalar(1 - 2.5 * dt);
        s.pos.addScaledVector(s.vel, dt);

        const life = 1 - s.age / s.maxAge;
        if (s.vel.lengthSq() > 0.01) {
          _sparkVelDir.copy(s.vel).normalize();
          _sparkQuat.setFromUnitVectors(_upAxis, _sparkVelDir);
        }
        _sparkScale.set(life, life, life * 1.4);
        _sparkMatrix.compose(s.pos, _sparkQuat, _sparkScale);
        sparkInstancedRef.current.setMatrixAt(i, _sparkMatrix);
      }
      if (dirty) {
        sparkInstancedRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 6. Update pooled impact glow flashes
    for (let i = 0; i < IMPACT_POOL_SIZE; i++) {
      const imp = impactDataRef.current[i];
      const mesh = impactMeshesRef.current[i];
      if (!imp.active || !mesh) continue;

      imp.age += dt;
      if (imp.age >= imp.maxAge) {
        imp.active = false;
        mesh.visible = false;
      } else {
        const t = imp.age / imp.maxAge;
        mesh.scale.setScalar(1 + t * 1.3);
        (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      }
    }

    // 7. Update 3D small "x" laser aim marker on surface/target where gun is pointed
    const aimGrp = aimCrossRef.current;
    if (aimGrp) {
      if (!isGameplayInputReady() || !liveStats.isAlive) {
        aimGrp.visible = false;
      } else {
        camera.getWorldPosition(_rayOrigin);
        camera.getWorldDirection(_rayDir);

        const worldAimHit = campusColliderRef.current?.raycast(
          _rayOrigin,
          _rayDir,
          0.01,
          liveWeapon.range
        );
        let maxAimDist = worldAimHit ? worldAimHit.distance : liveWeapon.range;

        let aimingGlass = false;
        let glassAimHit: THREE.Intersection | null = null;
        if (breakableGlassMeshesRef.current.size > 0) {
          _glassScratch.length = 0;
          for (const gm of breakableGlassMeshesRef.current) {
            if (gm.visible) _glassScratch.push(gm);
          }
          if (_glassScratch.length > 0) {
            _glassRaycaster.set(_rayOrigin, _rayDir);
            _glassRaycaster.near = 0.01;
            _glassRaycaster.far = maxAimDist;
            _glassHitsScratch.length = 0;
            _glassRaycaster.intersectObjects(_glassScratch, false, _glassHitsScratch);
            if (_glassHitsScratch.length > 0 && _glassHitsScratch[0].distance < maxAimDist) {
              glassAimHit = _glassHitsScratch[0];
              maxAimDist = glassAimHit.distance;
            }
          }
        }

        let aimingHostile = false;
        let aimDist = glassAimHit
          ? glassAimHit.distance
          : worldAimHit
          ? worldAimHit.distance
          : -1;

        if (remoteHitboxMeshesRef.current.size > 0) {
          _hitboxScratch.length = 0;
          for (const hb of remoteHitboxMeshesRef.current) {
            hb.updateWorldMatrix(true, false);
            _hitboxScratch.push(hb);
          }
          _playerRaycaster.set(_rayOrigin, _rayDir);
          _playerRaycaster.near = 0.01;
          _playerRaycaster.far = maxAimDist;
          _rayHitsScratch.length = 0;
          _playerRaycaster.intersectObjects(_hitboxScratch, false, _rayHitsScratch);

          for (let i = 0; i < _rayHitsScratch.length; i++) {
            const h = _rayHitsScratch[i];
            if (h.distance >= maxAimDist) continue;
            const botId = h.object.userData?.targetBotId as string | undefined;
            const targetId = h.object.userData?.targetPlayerId as string | undefined;
            if (botId) {
              aimingHostile = true;
              aimDist = h.distance;
              _hitPoint.copy(h.point);
              _aimHitNormal.copy(_rayDir).negate();
              break;
            }
            if (targetId) {
              const targetPl = networkManager.getRemotePlayerById(targetId);
              if (
                matchSnapshot.gameMode === 'invasion' ||
                (matchSnapshot.gameMode === 'tdm' && targetPl && targetPl.team === selfTeam)
              ) {
                continue;
              }
              aimingHostile = true;
              aimDist = h.distance;
              _hitPoint.copy(h.point);
              _aimHitNormal.copy(_rayDir).negate();
              break;
            }
          }
        }

        if (!aimingHostile && glassAimHit) {
          aimingGlass = true;
          _hitPoint.copy(glassAimHit.point);
          if (glassAimHit.face?.normal) {
            _aimHitNormal.copy(glassAimHit.face.normal).normalize();
            if (_aimHitNormal.dot(_rayDir) > 0) _aimHitNormal.negate();
          } else {
            _aimHitNormal.copy(_rayDir).negate();
          }
        } else if (!aimingHostile && worldAimHit) {
          _hitPoint.copy(worldAimHit.point);
          if (worldAimHit.face?.normal) {
            _aimHitNormal.copy(worldAimHit.face.normal).normalize();
            if (_aimHitNormal.dot(_rayDir) > 0) _aimHitNormal.negate();
          } else {
            _aimHitNormal.copy(_rayDir).negate();
          }
        }

        if (aimDist > 0) {
          aimGrp.visible = !isScopedRef.current;
          aimGrp.position.copy(_hitPoint).addScaledVector(_aimHitNormal, 0.03);
          _aimQuat.setFromUnitVectors(_zAxis, _aimHitNormal);
          aimGrp.quaternion.copy(_aimQuat);
          const s = Math.max(0.45, Math.min(2.4, aimDist * 0.055));
          aimGrp.scale.setScalar(s);

          const aimHex = aimingHostile ? '#ef4444' : aimingGlass ? '#7dd3fc' : '#22d3ee';
          if (aimBar1Ref.current) {
            (aimBar1Ref.current.material as THREE.MeshBasicMaterial).color.set(aimHex);
          }
          if (aimBar2Ref.current) {
            (aimBar2Ref.current.material as THREE.MeshBasicMaterial).color.set(aimHex);
          }
        } else {
          aimGrp.visible = false;
        }
      }
    }
  });

  const isPistol = playerStats.activeWeaponId === 'pistol';
  const isSmg = playerStats.activeWeaponId === 'smg';
  const weaponScale = isPistol ? 0.78 : isSmg ? 0.9 : 1.0;

  return (
    <>
      {/* Camera-attached Stylized Sci-Fi Rifle Viewmodel */}
      <group ref={cameraRigRef}>
        <group
          ref={weaponPivotRef}
          position={[0.24, -0.21, -0.44]}
          scale={[weaponScale, weaponScale, weaponScale]}
        >
          {/* Upper Receiver */}
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.068, 0.068, 0.36]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
          </mesh>

          {/* Lower Receiver */}
          <mesh position={[0, -0.02, 0.03]}>
            <boxGeometry args={[0.06, 0.048, 0.24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.4} />
          </mesh>

          {/* Buttstock */}
          {!isPistol && (
            <mesh position={[0, -0.005, 0.22]}>
              <boxGeometry args={[0.052, 0.075, 0.16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.5} />
            </mesh>
          )}

          {/* Shrouded Handguard */}
          {!isPistol && (
            <mesh position={[0, 0.02, -0.22]}>
              <boxGeometry args={[0.058, 0.056, 0.2]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.32} />
            </mesh>
          )}

          {/* Main Barrel */}
          <mesh
            position={[0, 0.025, isPistol ? -0.21 : -0.35]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.013, 0.015, isPistol ? 0.16 : 0.22, 10]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
          </mesh>

          {/* Muzzle Compensator */}
          <mesh
            position={[0, 0.025, isPistol ? -0.3 : -0.46]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.02, 0.018, 0.045, 8]} />
            <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.25} />
          </mesh>

          {/* Glowing Energy Core Rail */}
          <mesh position={[0, 0.062, -0.08]}>
            <boxGeometry args={[0.02, 0.012, isPistol ? 0.16 : 0.34]} />
            <meshStandardMaterial
              color={activeWeapon.color}
              emissive={activeWeapon.color}
              emissiveIntensity={1.2}
            />
          </mesh>

          {/* Rifle Optical Scope OR SMG/Pistol Holographic Reflex Sight */}
          {!isPistol && !isSmg ? (
            <group position={[0, 0.088, 0]}>
              {/* Scope Rail Mounts */}
              <mesh position={[0, -0.022, 0.04]}>
                <boxGeometry args={[0.028, 0.018, 0.14]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Main Scope Tube */}
              <mesh position={[0, 0.002, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.017, 0.017, 0.21, 14]} />
                <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Flared Front Objective Housing */}
              <mesh position={[0, 0.002, -0.115]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.024, 0.018, 0.055, 14]} />
                <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Ocular Eyepiece Ring */}
              <mesh position={[0, 0.002, 0.102]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.021, 0.018, 0.035, 14]} />
                <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Elevation Turret Knob */}
              <mesh position={[0, 0.024, 0.0]}>
                <cylinderGeometry args={[0.009, 0.009, 0.014, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Illuminated Cyan Optic Lens */}
              <mesh position={[0, 0.002, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.016, 0.016, 0.004, 14]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.62} />
              </mesh>
            </group>
          ) : (
            <>
              <mesh position={[0, 0.082, 0.02]}>
                <boxGeometry args={[0.036, 0.032, 0.055]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.084, 0.02]}>
                <boxGeometry args={[0.024, 0.02, 0.004]} />
                <meshBasicMaterial
                  color={activeWeapon.color}
                  transparent
                  opacity={0.45}
                />
              </mesh>
            </>
          )}

          {/* Ergonomic Pistol Grip */}
          <mesh position={[0, -0.078, 0.095]} rotation={[0.28, 0, 0]}>
            <boxGeometry args={[0.044, 0.1, 0.048]} />
            <meshStandardMaterial color="#0f172a" roughness={0.75} />
          </mesh>

          {/* Magazine */}
          {!isPistol && (
            <mesh position={[0, -0.095, -0.055]} rotation={[-0.18, 0, 0]}>
              <boxGeometry args={[0.038, 0.13, 0.058]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
            </mesh>
          )}

          {/* Foregrip */}
          {!isPistol && (
            <mesh position={[0, -0.05, -0.2]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.034, 0.075, 0.038]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
          )}

          {/* Muzzle Exit Anchor + Muzzle Flash Star + Point Light */}
          <group
            ref={muzzleTipRef}
            position={[0, 0.025, isPistol ? -0.34 : -0.5]}
          >
            <mesh ref={muzzleMeshRef} visible={false}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshBasicMaterial
                color="#fef08a"
                transparent
                opacity={0.92}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
            <pointLight
              ref={muzzleLightRef}
              color="#fde047"
              intensity={0}
              distance={9}
              decay={2}
            />
          </group>
        </group>
      </group>

      {/* World-Space Pooled Bullet / Laser Tracers */}
      <group name="weapon-tracers">
        {Array.from({ length: TRACER_POOL_SIZE }).map((_, i) => (
          <mesh
            key={`tracer-${i}`}
            ref={(el) => {
              tracerMeshesRef.current[i] = el;
            }}
            geometry={tracerGeo}
            visible={false}
            frustumCulled={false}
          >
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* World-Space Pooled Impact Sparks (Single InstancedMesh Draw Call) */}
      <instancedMesh
        ref={sparkInstancedRef}
        args={[sparkGeo, sparkMat, SPARK_POOL_SIZE]}
        frustumCulled={false}
      />

      {/* World-Space Pooled Impact Glow Flashes */}
      <group name="weapon-impacts">
        {Array.from({ length: IMPACT_POOL_SIZE }).map((_, i) => (
          <mesh
            key={`impact-${i}`}
            ref={(el) => {
              impactMeshesRef.current[i] = el;
            }}
            geometry={impactGeo}
            visible={false}
            frustumCulled={false}
          >
            <meshBasicMaterial
              color="#fde047"
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      {/* World-Space Small "x" Laser Aim Marker */}
      <group ref={aimCrossRef} visible={false} userData={{ noCollide: true }}>
        <mesh ref={aimBar1Ref} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.13, 0.018, 0.012]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.92} depthWrite={false} />
        </mesh>
        <mesh ref={aimBar2Ref} rotation={[0, 0, -Math.PI / 4]}>
          <boxGeometry args={[0.13, 0.018, 0.012]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.92} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
};
