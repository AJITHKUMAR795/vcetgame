'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TreeItem } from '@/types/campus';

interface VegetationAndPropsProps {
  isNight?: boolean;
  trees?: TreeItem[];
}

export const VegetationAndProps: React.FC<VegetationAndPropsProps> = ({
  isNight = false,
  trees = [],
}) => {
  // Shared geometry & materials for performance
  const trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.35, 0.55, 4.5, 8), []);
  const trunkMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.9 }),
    []
  );

  const foliageGeo1 = useMemo(() => new THREE.DodecahedronGeometry(2.6, 1), []);
  const foliageGeo2 = useMemo(() => new THREE.DodecahedronGeometry(2.0, 1), []);

  const foliageMat1 = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#166534',
        roughness: 0.8,
        flatShading: true,
      }),
    []
  );
  const foliageMat2 = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#15803d',
        roughness: 0.75,
        flatShading: true,
      }),
    []
  );

  // Streetlight geometry and materials
  const lampPoleGeo = useMemo(() => new THREE.CylinderGeometry(0.08, 0.1, 5.5, 8), []);
  const lampPoleMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.3 }),
    []
  );
  const lampArmGeo = useMemo(() => new THREE.BoxGeometry(0.9, 0.15, 0.15), []);
  const lampArmMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1e293b' }), []);
  const lampBulbGeo = useMemo(() => new THREE.SphereGeometry(0.3, 10, 10), []);
  const lampFixtureMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isNight ? '#fef08a' : '#94a3b8',
        emissive: isNight ? '#fef08a' : '#000000',
        emissiveIntensity: isNight ? 1.5 : 0,
      }),
    [isNight]
  );

  // Realistic Lamp Posts Along Main Campus Avenues
  const lampPositions: [number, number, number][] = useMemo(
    () => [
      // Along Front Highway
      [-120, 0, 93],
      [-90, 0, 93],
      [-60, 0, 93],
      [-30, 0, 93],
      [0, 0, 93],
      [30, 0, 93],
      [60, 0, 93],
      [90, 0, 93],
      [120, 0, 93],
      // Main Entrance Avenue (to Main Block)
      [24, 0, 75],
      [24, 0, 50],
      [24, 0, 25],
      [32, 0, 75],
      [32, 0, 50],
      [32, 0, 25],
      // Western Driveway to Sports
      [-15, 0, 60],
      [-15, 0, 30],
      [-15, 0, 0],
      // North spine road
      [16, 0, -60],
      [16, 0, -90],
      [16, 0, -120],
      [16, 0, -150],
    ],
    []
  );

  const trunkInstRef = useRef<THREE.InstancedMesh>(null);
  const foliage1InstRef = useRef<THREE.InstancedMesh>(null);
  const foliage2InstRef = useRef<THREE.InstancedMesh>(null);
  const lampPoleInstRef = useRef<THREE.InstancedMesh>(null);
  const lampArmInstRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbInstRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const trunks = trunkInstRef.current;
    const f1 = foliage1InstRef.current;
    const f2 = foliage2InstRef.current;

    if (trunks && f1 && f2) {
      trees.forEach((tree, i) => {
        const s = tree.scale || 1.0;
        const [tx, ty, tz] = tree.position;

        dummy.position.set(tx, ty + 2.2 * s, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, ty + 5 * s, tz);
        dummy.updateMatrix();
        f1.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx + 0.4 * s, ty + 6.4 * s, tz + 0.2 * s);
        dummy.updateMatrix();
        f2.setMatrixAt(i, dummy.matrix);
      });
      trunks.instanceMatrix.needsUpdate = true;
      f1.instanceMatrix.needsUpdate = true;
      f2.instanceMatrix.needsUpdate = true;
    }
  }, [trees]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const poles = lampPoleInstRef.current;
    const arms = lampArmInstRef.current;
    const bulbs = lampBulbInstRef.current;

    if (poles && arms && bulbs) {
      lampPositions.forEach(([lx, ly, lz], i) => {
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);

        dummy.position.set(lx, ly + 2.75, lz);
        dummy.updateMatrix();
        poles.setMatrixAt(i, dummy.matrix);

        dummy.position.set(lx + 0.4, ly + 5.4, lz);
        dummy.updateMatrix();
        arms.setMatrixAt(i, dummy.matrix);

        dummy.position.set(lx + 0.8, ly + 5.25, lz);
        dummy.updateMatrix();
        bulbs.setMatrixAt(i, dummy.matrix);
      });
      poles.instanceMatrix.needsUpdate = true;
      arms.instanceMatrix.needsUpdate = true;
      bulbs.instanceMatrix.needsUpdate = true;
    }
  }, [lampPositions]);

  return (
    <group>
      {/* 1. Instanced Campus Trees (3 draw calls total; trunks collide, upper canopy skips BVH) */}
      {trees.length > 0 && (
        <>
          <instancedMesh
            ref={trunkInstRef}
            args={[trunkGeo, trunkMat, trees.length]}
            castShadow
          />
          <instancedMesh
            ref={foliage1InstRef}
            args={[foliageGeo1, foliageMat1, trees.length]}
            castShadow
            userData={{ noCollide: true }}
          />
          <instancedMesh
            ref={foliage2InstRef}
            args={[foliageGeo2, foliageMat2, trees.length]}
            castShadow
            userData={{ noCollide: true }}
          />
        </>
      )}

      {/* 2. Instanced Campus Streetlights (3 draw calls total) */}
      <instancedMesh
        ref={lampPoleInstRef}
        args={[lampPoleGeo, lampPoleMat, lampPositions.length]}
        castShadow
      />
      <instancedMesh
        ref={lampArmInstRef}
        args={[lampArmGeo, lampArmMat, lampPositions.length]}
        userData={{ noCollide: true }}
      />
      <instancedMesh
        ref={lampBulbInstRef}
        args={[lampBulbGeo, lampFixtureMat, lampPositions.length]}
        userData={{ noCollide: true }}
      />

      {isNight &&
        lampPositions.map(([lx, ly, lz], lidx) => (
          <pointLight
            key={`lamp-light-${lidx}`}
            position={[lx + 0.8, ly + 5.0, lz]}
            intensity={25}
            distance={28}
            color="#fef08a"
            decay={2}
          />
        ))}
    </group>
  );
};
