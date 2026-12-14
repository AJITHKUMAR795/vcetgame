'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame } from '../state/GameContext';
import { networkManager } from './NetworkManager';
import { soundEngine } from '../audio/SoundEngine';
import { KillFeedEntry, RemotePlayerState, ShootEvent } from '../types';
import { WEAPONS } from '../weapons/weaponsConfig';

const REMOTE_TRACER_POOL = 16;
const ELIM_EFFECT_POOL = 8;

const _upAxis = new THREE.Vector3(0, 1, 0);
const _targetPos = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _end = new THREE.Vector3();
const _start = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _tagPos = new THREE.Vector3();
const _tagDir = new THREE.Vector3();

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

interface RemoteAvatarProps {
  player: RemotePlayerState;
}

const RemoteAvatar: React.FC<RemoteAvatarProps> = ({ player }) => {
  const { campusColliderRef, registerRemoteHitbox, unregisterRemoteHitbox } = useGame();

  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const weaponRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const bodyHitboxRef = useRef<THREE.Mesh>(null);
  const headHitboxRef = useRef<THREE.Mesh>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const stridePhaseRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);

  const isOmega = player.team === 'omega';
  const isFfa = player.team === 'ffa';
  const armorColor = isFfa ? '#7c3aed' : isOmega ? '#b91c1c' : '#0369a1';
  const accentColor = isFfa ? '#e879f9' : isOmega ? '#fb923c' : '#38bdf8';
  const hpRatio = Math.max(0, Math.min(1, player.health / (player.maxHealth || 100)));

  // Register accurate body and headshot hitboxes for hitscan raycasting
  useEffect(() => {
    const bodyMesh = bodyHitboxRef.current;
    const headMesh = headHitboxRef.current;

    if (bodyMesh) {
      bodyMesh.userData = { targetPlayerId: player.id, hitZone: 'body' };
      registerRemoteHitbox(bodyMesh);
    }
    if (headMesh) {
      headMesh.userData = { targetPlayerId: player.id, hitZone: 'head' };
      registerRemoteHitbox(headMesh);
    }

    return () => {
      if (bodyMesh) unregisterRemoteHitbox(bodyMesh);
      if (headMesh) unregisterRemoteHitbox(headMesh);
      rootRef.current?.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    };
  }, [player.id, registerRemoteHitbox, unregisterRemoteHitbox]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const root = rootRef.current;
    if (!root) return;

    const latest = networkManager.getRemotePlayerById(player.id) || player;
    _targetPos.set(latest.position[0], latest.position[1], latest.position[2]);

    if (!initializedRef.current) {
      root.position.copy(_targetPos);
      root.rotation.y = latest.yaw;
      initializedRef.current = true;
      return;
    }

    const distSq = root.position.distanceToSquared(_targetPos);
    if (distSq > 225) {
      root.position.copy(_targetPos);
    } else {
      const posAlpha = 1 - Math.exp(-16 * dt);
      root.position.lerp(_targetPos, posAlpha);
    }

    const rotAlpha = 1 - Math.exp(-18 * dt);
    root.rotation.y = lerpAngle(root.rotation.y, latest.yaw, rotAlpha);

    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        latest.pitch,
        rotAlpha
      );
    }
    if (weaponRef.current) {
      weaponRef.current.rotation.x = THREE.MathUtils.lerp(
        weaponRef.current.rotation.x,
        latest.pitch,
        rotAlpha
      );
    }

    const moveDist = Math.hypot(
      _targetPos.x - root.position.x,
      _targetPos.z - root.position.z
    );
    if (moveDist > 0.03) {
      stridePhaseRef.current += dt * 12;
      const swing = Math.sin(stridePhaseRef.current) * 0.45;
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
    } else {
      if (leftLegRef.current) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(
          leftLegRef.current.rotation.x,
          0,
          1 - Math.exp(-12 * dt)
        );
      }
      if (rightLegRef.current) {
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(
          rightLegRef.current.rotation.x,
          0,
          1 - Math.exp(-12 * dt)
        );
      }
    }

    // Hide floating nametag when occluded behind a building wall
    if (tagRef.current) {
      camera.getWorldPosition(_camPos);
      _tagPos.set(root.position.x, root.position.y + 1.55, root.position.z);
      _tagDir.subVectors(_tagPos, _camPos);
      const dist = _tagDir.length();
      let occluded = dist > 60;
      if (!occluded && dist > 0.6 && campusColliderRef.current) {
        _tagDir.divideScalar(dist);
        const wallHit = campusColliderRef.current.raycast(
          _camPos,
          _tagDir,
          0.2,
          dist - 0.45
        );
        if (wallHit) occluded = true;
      }
      tagRef.current.style.visibility = occluded ? 'hidden' : 'visible';
      tagRef.current.style.opacity = occluded ? '0' : '1';
    }
  });

  return (
    <group ref={rootRef} name={`remote-player-${player.id}`}>
      {/* Body Hitbox (Invisible, DoubleSide for point-blank hitscan) */}
      <mesh ref={bodyHitboxRef} position={[0, 0.68, 0]}>
        <boxGeometry args={[0.76, 1.38, 0.5]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* Left & Right Armored Legs */}
      <mesh ref={leftLegRef} position={[-0.14, 0.38, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh ref={rightLegRef} position={[0.14, 0.38, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.3} />
      </mesh>

      {/* Armored Torso */}
      <mesh position={[0, 1.04, 0]} castShadow>
        <boxGeometry args={[0.52, 0.64, 0.32]} />
        <meshStandardMaterial color={armorColor} roughness={0.42} metalness={0.45} />
      </mesh>

      {/* Glowing Chest Power Core */}
      <mesh position={[0, 1.1, -0.17]}>
        <boxGeometry args={[0.16, 0.16, 0.03]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={1.2}
        />
      </mesh>

      {/* Shoulder Pauldrons */}
      {[-0.33, 0.33].map((sx, idx) => (
        <mesh key={`pauldron-${idx}`} position={[sx, 1.26, 0]} castShadow>
          <boxGeometry args={[0.16, 0.2, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.6} />
        </mesh>
      ))}

      {/* Helmeted Head, Visor & Headshot Hitbox */}
      <group ref={headRef} position={[0, 1.56, 0]}>
        <mesh ref={headHitboxRef} position={[0, 0.02, 0]}>
          <sphereGeometry args={[0.3, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
        </mesh>

        <mesh castShadow>
          <boxGeometry args={[0.34, 0.34, 0.36]} />
          <meshStandardMaterial color={armorColor} roughness={0.38} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.02, -0.185]}>
          <boxGeometry args={[0.26, 0.1, 0.03]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>

      {/* Held Tactical Rifle */}
      <group ref={weaponRef} position={[0.28, 1.08, -0.14]}>
        <mesh position={[0, 0, -0.18]}>
          <boxGeometry args={[0.08, 0.1, 0.56]} />
          <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.06, -0.2]}>
          <boxGeometry args={[0.03, 0.02, 0.36]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>

      {/* Floating Nametag & Health Bar (hidden when behind walls) */}
      <Html position={[0, 2.18, 0]} center distanceFactor={24} occlude={false}>
        <div
          ref={tagRef}
          className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-700/80 text-[10px] text-white font-bold whitespace-nowrap pointer-events-none shadow-lg"
        >
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>{player.name}</span>
          </div>
          <div className="w-20 h-1 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${hpRatio * 100}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>
      </Html>
    </group>
  );
};

interface RemoteTracerSlot {
  active: boolean;
  age: number;
  maxAge: number;
}

interface ElimEffectSlot {
  active: boolean;
  age: number;
  maxAge: number;
}

export const RemotePlayers: React.FC = () => {
  const { remotePlayers, playerTransformRef } = useGame();

  const tracerMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const tracerSlotsRef = useRef<RemoteTracerSlot[]>(
    Array.from({ length: REMOTE_TRACER_POOL }, () => ({
      active: false,
      age: 0,
      maxAge: 0.12,
    }))
  );
  const tracerCursorRef = useRef(0);

  const elimMeshesRef = useRef<(THREE.Group | null)[]>([]);
  const elimSlotsRef = useRef<ElimEffectSlot[]>(
    Array.from({ length: ELIM_EFFECT_POOL }, () => ({
      active: false,
      age: 0,
      maxAge: 0.65,
    }))
  );
  const elimCursorRef = useRef(0);

  const tracerGeo = useMemo(
    () => new THREE.CylinderGeometry(0.022, 0.022, 1, 6, 1, true),
    []
  );

  useEffect(() => {
    const tracers = tracerMeshesRef.current;
    const elims = elimMeshesRef.current;
    return () => {
      tracerGeo.dispose();
      tracers.forEach((m) => (m?.material as THREE.Material | undefined)?.dispose());
      elims.forEach((grp) => {
        grp?.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            (obj.material as THREE.Material | undefined)?.dispose();
          }
        });
      });
    };
  }, [tracerGeo]);

  // Spawn visual tracer & spatial audio when a remote peer fires
  useEffect(() => {
    const unsubShoot = networkManager.onShootEvent((event: ShootEvent) => {
      const myPos = playerTransformRef.current.position;
      const distToShot = Math.hypot(
        event.origin[0] - myPos[0],
        event.origin[1] - myPos[1],
        event.origin[2] - myPos[2]
      );
      if (distToShot < 75) {
        const attenuation = Math.max(0.08, 1 - distToShot / 75) * 0.7;
        soundEngine.playGunshot(event.weaponId, attenuation);
      }

      const idx = tracerCursorRef.current;
      tracerCursorRef.current = (idx + 1) % REMOTE_TRACER_POOL;
      const mesh = tracerMeshesRef.current[idx];
      const slot = tracerSlotsRef.current[idx];
      if (!mesh || !slot) return;

      _start.set(event.origin[0], event.origin[1] - 0.12, event.origin[2]);
      if (event.hitPoint) {
        _end.set(event.hitPoint[0], event.hitPoint[1], event.hitPoint[2]);
      } else {
        _end
          .set(event.direction[0], event.direction[1], event.direction[2])
          .normalize()
          .multiplyScalar(120)
          .add(_start);
      }

      _delta.subVectors(_end, _start);
      const dist = _delta.length();
      if (dist < 0.1) return;

      _mid.addVectors(_start, _end).multiplyScalar(0.5);
      mesh.position.copy(_mid);
      mesh.scale.set(1, dist, 1);
      mesh.quaternion.setFromUnitVectors(_upAxis, _delta.divideScalar(dist));

      const weapon = WEAPONS[event.weaponId] || WEAPONS.rifle;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(weapon.color);
      mat.opacity = 0.9;

      mesh.visible = true;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.12;
    });

    const unsubKill = networkManager.onPlayerKilled((entry: KillFeedEntry) => {
      const idx = elimCursorRef.current;
      elimCursorRef.current = (idx + 1) % ELIM_EFFECT_POOL;
      const grp = elimMeshesRef.current[idx];
      const slot = elimSlotsRef.current[idx];
      if (!grp || !slot) return;

      grp.position.set(
        entry.position[0],
        entry.position[1] + 0.85,
        entry.position[2]
      );
      grp.scale.setScalar(0.5);
      grp.visible = true;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.65;
    });

    return () => {
      unsubShoot();
      unsubKill();
    };
  }, [playerTransformRef]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    for (let i = 0; i < REMOTE_TRACER_POOL; i++) {
      const slot = tracerSlotsRef.current[i];
      const mesh = tracerMeshesRef.current[i];
      if (!slot.active || !mesh) continue;

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
      } else {
        (mesh.material as THREE.MeshBasicMaterial).opacity =
          (1 - slot.age / slot.maxAge) * 0.9;
      }
    }

    for (let i = 0; i < ELIM_EFFECT_POOL; i++) {
      const slot = elimSlotsRef.current[i];
      const grp = elimMeshesRef.current[i];
      if (!slot.active || !grp) continue;

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        grp.visible = false;
      } else {
        const progress = slot.age / slot.maxAge;
        grp.scale.setScalar(0.5 + progress * 2.2);
        grp.position.y += dt * 1.4;
        grp.children.forEach((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.material) {
            (mesh.material as THREE.MeshBasicMaterial).opacity =
              (1 - progress) * 0.85;
          }
        });
      }
    }
  });

  return (
    <group name="remote-players-layer">
      {remotePlayers.map((player) =>
        player.isAlive ? <RemoteAvatar key={player.id} player={player} /> : null
      )}

      {/* Remote Player Bullet Tracers */}
      {Array.from({ length: REMOTE_TRACER_POOL }).map((_, i) => (
        <mesh
          key={`remote-tracer-${i}`}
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

      {/* Brief Elimination Burst Effects */}
      {Array.from({ length: ELIM_EFFECT_POOL }).map((_, i) => (
        <group
          key={`elim-fx-${i}`}
          ref={(el) => {
            elimMeshesRef.current[i] = el;
          }}
          visible={false}
        >
          <mesh>
            <sphereGeometry args={[0.55, 12, 12]} />
            <meshBasicMaterial
              color="#f43f5e"
              transparent
              opacity={0.8}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.8, 0.06, 8, 20]} />
            <meshBasicMaterial
              color="#fbbf24"
              transparent
              opacity={0.85}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};
