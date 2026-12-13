'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  ARENA_BOUNDS,
  ARENA_COVER_PROPS,
  CoverPropConfig,
  getPerimeterBoundaryWalls,
} from '../mapConfig';

const EnergyBarrierProp: React.FC<{ prop: CoverPropConfig }> = ({ prop }) => {
  const [w, h, d] = prop.size || [4.8, 1.45, 0.55];
  const color = prop.color || '#38bdf8';

  return (
    <group
      name={prop.id}
      position={prop.position}
      rotation={[0, prop.rotationY || 0, 0]}
    >
      {/* Heavy Armored Base Plinth */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.36, d]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Left & Right Stanchion Pylons */}
      {[-w / 2 + 0.2, w / 2 - 0.2].map((px, i) => (
        <mesh key={`pylon-${i}`} position={[px, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, h, d * 1.15]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}

      {/* Translucent Energy Shield Wall (Solid in BVH for cover & bullets) */}
      <mesh position={[0, h / 2 + 0.08, 0]}>
        <boxGeometry args={[w - 0.65, h - 0.38, 0.14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.75}
          transparent
          opacity={0.52}
          roughness={0.15}
          metalness={0.2}
        />
      </mesh>

      {/* Top Emitter Rail */}
      <mesh position={[0, h - 0.06, 0]} castShadow>
        <boxGeometry args={[w - 0.2, 0.1, d * 0.6]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.1}
        />
      </mesh>
    </group>
  );
};

const SupplyCrateProp: React.FC<{ prop: CoverPropConfig }> = ({ prop }) => {
  const [w, h, d] = prop.size || [2.4, 1.5, 2.4];
  const accent = prop.color || '#f59e0b';

  return (
    <group
      name={prop.id}
      position={prop.position}
      rotation={[0, prop.rotationY || 0, 0]}
    >
      {/* Main Container Body */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.45} />
      </mesh>

      {/* Reinforced Top Lid Cap */}
      <mesh position={[0, h + 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.12, d + 0.12]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Glowing Accent Trim Band */}
      <mesh position={[0, h * 0.68, 0]}>
        <boxGeometry args={[w + 0.04, 0.12, d + 0.04]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.85}
        />
      </mesh>
    </group>
  );
};

const JumpPadProp: React.FC<{ prop: CoverPropConfig }> = ({ prop }) => {
  const radius = prop.radius || 1.65;
  const color = prop.color || '#22d3ee';
  const pulseRingRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!pulseRingRef.current) return;
    const t = clock.getElapsedTime();
    const wave = (t * 1.8) % 1;
    pulseRingRef.current.position.y = 0.24 + wave * 0.9;
    pulseRingRef.current.scale.setScalar(1 - wave * 0.35);
    (pulseRingRef.current.material as THREE.MeshBasicMaterial).opacity =
      (1 - wave) * 0.75;
  });

  return (
    <group name={prop.id} position={prop.position}>
      {/* Walkable Metallic Base Pad */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 0.92, radius, 0.24, 16]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Glowing Launch Core */}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[radius * 0.65, radius * 0.65, 0.04, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.4}
        />
      </mesh>

      {/* Animated Rising Energy Ring (Visual only — excluded from collision) */}
      <mesh
        ref={pulseRingRef}
        position={[0, 0.35, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        userData={{ noCollide: true }}
      >
        <torusGeometry args={[radius * 0.68, 0.05, 8, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} />
      </mesh>
    </group>
  );
};

/**
 * Renders configurable tactical cover props, jump pads, and invisible perimeter boundary walls
 * from `mapConfig.js`. Mounted inside CampusCanvas's static world group so all solid cover
 * automatically registers in the BVH for player collision and hitscan raycasting.
 */
export const ArenaProps: React.FC = () => {
  const boundaryWalls = useMemo(() => getPerimeterBoundaryWalls(), []);
  const perimeterVisuals = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = ARENA_BOUNDS;
    const wX = maxX - minX;
    const wZ = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    return [
      { id: 'vis-north', pos: [cx, 0, minZ] as [number, number, number], size: [wX, 0.35] as [number, number], rotY: 0 },
      { id: 'vis-south', pos: [cx, 0, maxZ] as [number, number, number], size: [wX, 0.35] as [number, number], rotY: 0 },
      { id: 'vis-west', pos: [minX, 0, cz] as [number, number, number], size: [wZ, 0.35] as [number, number], rotY: Math.PI / 2 },
      { id: 'vis-east', pos: [maxX, 0, cz] as [number, number, number], size: [wZ, 0.35] as [number, number], rotY: Math.PI / 2 },
    ];
  }, []);

  return (
    <group name="vcet-arena-props">
      {/* Tactical Cover Props & Jump Pads */}
      {ARENA_COVER_PROPS.map((prop) => {
        if (prop.type === 'energy-barrier') {
          return <EnergyBarrierProp key={prop.id} prop={prop} />;
        }
        if (prop.type === 'supply-crate') {
          return <SupplyCrateProp key={prop.id} prop={prop} />;
        }
        if (prop.type === 'jump-pad') {
          return <JumpPadProp key={prop.id} prop={prop} />;
        }
        return null;
      })}

      {/* Visible Campus Compound Wall & Tactical Energy Perimeter */}
      <group name="arena-visible-perimeter">
        {perimeterVisuals.map((seg) => (
          <group key={seg.id} position={seg.pos} rotation={[0, seg.rotY, 0]}>
            <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
              <boxGeometry args={[seg.size[0], 1.7, seg.size[1]]} />
              <meshStandardMaterial color="#334155" roughness={0.85} metalness={0.15} />
            </mesh>
            <mesh position={[0, 2.25, 0]} userData={{ noBulletHit: true }}>
              <boxGeometry args={[seg.size[0], 1.1, 0.12]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.6}
                transparent
                opacity={0.28}
              />
            </mesh>
            <mesh position={[0, 2.82, 0]} userData={{ noBulletHit: true }}>
              <boxGeometry args={[seg.size[0], 0.08, 0.16]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Tall Invisible Perimeter Containment Walls (Excluded from bullet hitscan; hard-block player capsule) */}
      <group name="arena-perimeter-walls">
        {boundaryWalls.map((wall) => (
          <mesh
            key={wall.id}
            name={wall.id}
            position={wall.position}
            visible={false}
            userData={{ noBulletHit: true, arenaBoundary: true }}
          >
            <boxGeometry args={wall.size} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
