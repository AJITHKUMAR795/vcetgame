'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame } from '../state/GameContext';
import { networkManager } from '../network/NetworkManager';
import { InvasionBotView } from '../types';
import { ARENA_BOUNDS, ARENA_COVER_PROPS, ARENA_SPAWN_POINTS } from '../mapConfig';
import buildingsData from '@/data/buildings.json';
import {
  buildCampusObstacles,
  createInvasionState,
  spawnWaveBots,
  stepInvasionSimulation,
} from './invasionCore.mjs';

const MAX_BOLT_INSTANCES = 48;
const _boltPos = new THREE.Vector3();
const _boltScale = new THREE.Vector3();
const _boltQuat = new THREE.Quaternion();
const _boltMatrix = new THREE.Matrix4();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
const _botTargetPos = new THREE.Vector3();
const _occOrigin = new THREE.Vector3();
const _occDir = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _losTarget = new THREE.Vector3();
const _losDir = new THREE.Vector3();

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

interface DroneAvatarProps {
  bot: InvasionBotView;
  isOffline: boolean;
}

const DroneAvatar: React.FC<DroneAvatarProps> = ({ bot, isOffline }) => {
  const {
    campusColliderRef,
    registerRemoteHitbox,
    unregisterRemoteHitbox,
    offlineInvasionRef,
  } = useGame();

  const rootRef = useRef<THREE.Group>(null);
  const hoverGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const bodyHitboxRef = useRef<THREE.Mesh>(null);
  const coreHitboxRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  const isEnforcer = bot.tier === 'enforcer';
  const bodyColor = isEnforcer ? '#7f1d1d' : '#1e293b';
  const glowColor = isEnforcer ? '#f43f5e' : '#fb923c';
  const scale = isEnforcer ? 1.24 : 1.0;

  useEffect(() => {
    const body = bodyHitboxRef.current;
    const core = coreHitboxRef.current;

    if (body) {
      body.userData = { targetBotId: bot.id, hitZone: 'body' };
      registerRemoteHitbox(body);
    }
    if (core) {
      core.userData = { targetBotId: bot.id, hitZone: 'head' };
      registerRemoteHitbox(core);
    }

    const root = rootRef.current;
    return () => {
      if (body) unregisterRemoteHitbox(body);
      if (core) unregisterRemoteHitbox(core);
      root?.traverse((obj) => {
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
  }, [bot.id, registerRemoteHitbox, unregisterRemoteHitbox]);

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const root = rootRef.current;
    if (!root) return;

    let targetBot: InvasionBotView | undefined;
    if (isOffline) {
      targetBot = offlineInvasionRef.current?.bots.find((b) => b.id === bot.id);
    } else {
      targetBot = networkManager
        .getLatestInvasion()
        ?.bots.find((b) => b.id === bot.id);
    }
    if (!targetBot) return;

    _botTargetPos.set(
      targetBot.position[0],
      targetBot.position[1],
      targetBot.position[2]
    );

    if (!initializedRef.current) {
      root.position.copy(_botTargetPos);
      root.rotation.y = targetBot.yaw;
      initializedRef.current = true;
    } else {
      const alpha = 1 - Math.exp(-15 * dt);
      root.position.lerp(_botTargetPos, alpha);
      root.rotation.y = lerpAngle(root.rotation.y, targetBot.yaw, alpha);
    }

    if (hoverGroupRef.current) {
      hoverGroupRef.current.position.y =
        1.25 + Math.sin(clock.getElapsedTime() * 3.6 + bot.position[0]) * 0.14;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * (isEnforcer ? 3.2 : 2.0);
    }

    // Hide floating nameplate whenever drone is occluded behind a wall/building
    if (labelRef.current) {
      camera.getWorldPosition(_camPos);
      _losTarget.set(
        root.position.x,
        root.position.y + 1.25,
        root.position.z
      );
      _losDir.subVectors(_losTarget, _camPos);
      const dist = _losDir.length();
      let occluded = dist > 55;
      if (!occluded && dist > 0.6 && campusColliderRef.current) {
        _losDir.divideScalar(dist);
        const wallHit = campusColliderRef.current.raycast(
          _camPos,
          _losDir,
          0.2,
          dist - 0.55
        );
        if (wallHit) occluded = true;
      }
      labelRef.current.style.visibility = occluded ? 'hidden' : 'visible';
      labelRef.current.style.opacity = occluded ? '0' : '1';
    }
  });

  const hpPct = Math.max(0, Math.min(100, (bot.health / bot.maxHealth) * 100));

  return (
    <group ref={rootRef} name={`invasion-bot-${bot.id}`} scale={[scale, scale, scale]}>
      <group ref={hoverGroupRef} position={[0, 1.25, 0]}>
        {/* Double-Sided Body Hitbox for reliable point-blank hitscan */}
        <mesh ref={bodyHitboxRef}>
          <boxGeometry args={[1.16, 1.12, 1.16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
        </mesh>

        {/* Double-Sided Critical Core / Headshot Hitbox */}
        <mesh ref={coreHitboxRef} position={[0, 0.05, -0.28]}>
          <sphereGeometry args={[0.34, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
        </mesh>

        {/* Armored Drone Chassis */}
        <mesh castShadow>
          <octahedronGeometry args={[0.48, 1]} />
          <meshStandardMaterial color={bodyColor} metalness={0.75} roughness={0.3} />
        </mesh>

        {/* Glowing Eye / Crit Core (Faces -Z forward) */}
        <mesh position={[0, 0.05, -0.34]}>
          <sphereGeometry args={[0.19, 12, 12]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={1.6}
          />
        </mesh>

        {/* Side Thruster Pods */}
        {[-0.56, 0.56].map((tx, idx) => (
          <mesh key={`pod-${idx}`} position={[tx, 0.02, 0.05]} castShadow>
            <boxGeometry args={[0.18, 0.28, 0.58]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.28} />
          </mesh>
        ))}

        {/* Rotating Stabilizer Energy Ring */}
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.64, 0.04, 8, 24]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={1.2}
          />
        </mesh>

        {/* Floating Drone Health Bar (hidden when behind walls) */}
        <Html position={[0, 0.85, 0]} center distanceFactor={26} occlude={false}>
          <div
            ref={labelRef}
            className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 text-[9px] font-bold text-white whitespace-nowrap pointer-events-none"
          >
            <div className="text-center tracking-wider text-rose-300">
              {isEnforcer ? 'ENFORCER' : 'DRONE'}
            </div>
            <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full transition-all duration-100"
                style={{ width: `${hpPct}%`, backgroundColor: glowColor }}
              />
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
};

export const InvasionSystem: React.FC = () => {
  const {
    campusColliderRef,
    matchPhase,
    matchSnapshot,
    networkStatus,
    playerStats,
    playerTransformRef,
    offlineInvasionRef,
    setInvasionHud,
    applyOfflineBotDamage,
  } = useGame();

  const isInvasionActive =
    matchPhase === 'playing' && matchSnapshot.gameMode === 'invasion';
  const isOffline = networkStatus !== 'connected';

  const obstacles = useMemo(
    () => buildCampusObstacles(buildingsData, ARENA_COVER_PROPS),
    []
  );

  const [renderedBots, setRenderedBots] = useState<InvasionBotView[]>([]);
  const boltCoreInstancedRef = useRef<THREE.InstancedMesh | null>(null);
  const boltGlowInstancedRef = useRef<THREE.InstancedMesh | null>(null);

  const boltCoreGeo = useMemo(() => new THREE.SphereGeometry(0.16, 10, 10), []);
  const boltCoreMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
      }),
    []
  );
  const boltGlowGeo = useMemo(() => new THREE.SphereGeometry(0.32, 10, 10), []);
  const boltGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    const coreInst = boltCoreInstancedRef.current;
    const glowInst = boltGlowInstancedRef.current;

    if (coreInst && glowInst) {
      for (let i = 0; i < MAX_BOLT_INSTANCES; i++) {
        coreInst.setMatrixAt(i, _zeroMatrix);
        glowInst.setMatrixAt(i, _zeroMatrix);
      }
      coreInst.instanceMatrix.needsUpdate = true;
      glowInst.instanceMatrix.needsUpdate = true;
    }

    return () => {
      boltCoreGeo.dispose();
      boltCoreMat.dispose();
      boltGlowGeo.dispose();
      boltGlowMat.dispose();
      coreInst?.dispose();
      glowInst?.dispose();
    };
  }, [boltCoreGeo, boltCoreMat, boltGlowGeo, boltGlowMat]);

  const playerIdRef = useRef(playerStats.id);
  const playerAliveRef = useRef(playerStats.isAlive);
  playerIdRef.current = playerStats.id;
  playerAliveRef.current = playerStats.isAlive;

  // Initialize Solo Offline Wave 1 once when entering Invasion offline
  useEffect(() => {
    if (!isInvasionActive) {
      offlineInvasionRef.current = null;
      setRenderedBots([]);
      return;
    }

    if (isOffline) {
      const inv = createInvasionState(1);
      const t = playerTransformRef.current;
      spawnWaveBots(
        inv,
        1,
        ARENA_SPAWN_POINTS,
        [
          {
            id: playerIdRef.current,
            position: [t.position[0], t.feetY, t.position[2]],
            isAlive: playerAliveRef.current,
          },
        ],
        obstacles
      );
      offlineInvasionRef.current = inv;
      setInvasionHud({
        wave: inv.wave,
        totalInWave: inv.totalInWave,
        remainingHostiles: inv.bots.length,
        nextWaveAt: inv.nextWaveAt,
      });
      setRenderedBots(inv.bots.map((b) => ({ ...b })));
    }
  }, [
    isInvasionActive,
    isOffline,
    obstacles,
    offlineInvasionRef,
    playerTransformRef,
    setInvasionHud,
  ]);

  // Sync rendered bot roster in online co-op only when bot IDs/count change
  const lastBotSignatureRef = useRef<string>('');
  useEffect(() => {
    if (!isInvasionActive || isOffline) return;

    const unsub = networkManager.onMatchUpdate((snapshot) => {
      const inv = snapshot.invasion;
      if (!inv) return;
      const sig = `${inv.wave}:${inv.bots.map((b) => `${b.id}:${b.health}`).join(',')}`;
      if (sig !== lastBotSignatureRef.current) {
        lastBotSignatureRef.current = sig;
        setRenderedBots(inv.bots);
      }
    });
    return () => unsub();
  }, [isInvasionActive, isOffline]);

  const offlinePlayersScratch = useMemo(
    () => [{ id: 'local-player', position: [0, 0, 0] as [number, number, number], isAlive: true }],
    []
  );

  useFrame((_, rawDelta) => {
    if (!isInvasionActive) return;
    const dt = Math.min(rawDelta, 0.05);
    const nowMs = Date.now();

    let activeBolts: { position: [number, number, number]; tier: string }[] = [];

    if (isOffline && offlineInvasionRef.current) {
      const inv = offlineInvasionRef.current;

      if (inv.nextWaveAt !== null && nowMs >= inv.nextWaveAt) {
        const t = playerTransformRef.current;
        offlinePlayersScratch[0].position[0] = t.position[0];
        offlinePlayersScratch[0].position[1] = t.feetY;
        offlinePlayersScratch[0].position[2] = t.position[2];
        offlinePlayersScratch[0].isAlive = playerStats.isAlive;

        spawnWaveBots(
          inv,
          inv.wave + 1,
          ARENA_SPAWN_POINTS,
          offlinePlayersScratch,
          obstacles
        );
        setInvasionHud({
          wave: inv.wave,
          totalInWave: inv.totalInWave,
          remainingHostiles: inv.bots.length,
          nextWaveAt: inv.nextWaveAt,
        });
        setRenderedBots(inv.bots.map((b) => ({ ...b })));
      }

      const t = playerTransformRef.current;
      offlinePlayersScratch[0].position[0] = t.position[0];
      offlinePlayersScratch[0].position[1] = t.feetY;
      offlinePlayersScratch[0].position[2] = t.position[2];
      offlinePlayersScratch[0].isAlive = playerStats.isAlive;

      const worldOcclusionFn = campusColliderRef.current
        ? (
            ax: number,
            ay: number,
            az: number,
            bx: number,
            by: number,
            bz: number,
            pad = 0
          ) => {
            const collider = campusColliderRef.current;
            if (!collider) return false;
            _occOrigin.set(ax, ay, az);
            _occDir.set(bx - ax, by - ay, bz - az);
            const dist = _occDir.length();
            if (dist < 1e-5) {
              return false;
            }
            _occDir.divideScalar(dist);
            const hit = collider.raycast(
              _occOrigin,
              _occDir,
              0.01,
              dist + pad
            );
            return hit !== null;
          }
        : null;

      const simResult = stepInvasionSimulation(
        inv,
        dt,
        nowMs,
        offlinePlayersScratch,
        ARENA_SPAWN_POINTS,
        ARENA_BOUNDS,
        obstacles,
        worldOcclusionFn
      );

      if (campusColliderRef.current) {
        for (let bi = 0; bi < inv.bots.length; bi++) {
          inv.bots[bi].position = campusColliderRef.current.resolveHorizontalCircle(
            inv.bots[bi].position,
            0.94,
            1.05
          );
        }
      }

      for (let h = 0; h < simResult.playerHits.length; h++) {
        const hit = simResult.playerHits[h];
        applyOfflineBotDamage(hit.damage, hit.botId);
      }

      const sig = `${inv.wave}:${inv.bots.map((b) => `${b.id}:${b.health}`).join(',')}`;
      if (sig !== lastBotSignatureRef.current) {
        lastBotSignatureRef.current = sig;
        setRenderedBots(inv.bots.map((b) => ({ ...b })));
      }

      activeBolts = inv.bolts;
    } else if (!isOffline) {
      const inv = networkManager.getLatestInvasion();
      if (inv) {
        activeBolts = inv.bolts;
      }
    }

    // Update energy bolt InstancedMeshes with zero allocations
    const coreInst = boltCoreInstancedRef.current;
    const glowInst = boltGlowInstancedRef.current;
    if (coreInst && glowInst) {
      const count = Math.min(MAX_BOLT_INSTANCES, activeBolts.length);
      for (let i = 0; i < MAX_BOLT_INSTANCES; i++) {
        if (i < count) {
          const b = activeBolts[i];
          _boltPos.set(b.position[0], b.position[1], b.position[2]);
          const s = b.tier === 'enforcer' ? 1.35 : 1.0;
          _boltScale.set(s, s, s);
          _boltMatrix.compose(_boltPos, _boltQuat, _boltScale);
          coreInst.setMatrixAt(i, _boltMatrix);
          glowInst.setMatrixAt(i, _boltMatrix);
        } else {
          coreInst.setMatrixAt(i, _zeroMatrix);
          glowInst.setMatrixAt(i, _zeroMatrix);
        }
      }
      coreInst.instanceMatrix.needsUpdate = true;
      glowInst.instanceMatrix.needsUpdate = true;
    }
  });

  if (!isInvasionActive) return null;

  return (
    <group name="vcet-invasion-system">
      {renderedBots.map((bot) => (
        <DroneAvatar key={bot.id} bot={bot} isOffline={isOffline} />
      ))}

      {/* Hostile Energy Bolts (2 InstancedMesh draw calls total) */}
      <instancedMesh
        ref={boltCoreInstancedRef}
        args={[boltCoreGeo, boltCoreMat, MAX_BOLT_INSTANCES]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={boltGlowInstancedRef}
        args={[boltGlowGeo, boltGlowMat, MAX_BOLT_INSTANCES]}
        frustumCulled={false}
      />
    </group>
  );
};
