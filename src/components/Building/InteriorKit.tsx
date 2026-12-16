'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '@/game/state/GameContext';

const BuildingIdContext = createContext<string>('campus');

export const BuildingIdProvider: React.FC<{
  buildingId: string;
  children: React.ReactNode;
}> = ({ buildingId, children }) => (
  <BuildingIdContext.Provider value={buildingId}>
    {children}
  </BuildingIdContext.Provider>
);

export interface BoxSpec {
  pos: [number, number, number];
  size: [number, number, number];
  rotX?: number;
}

const _mergeDummyMat = new THREE.Matrix4();
const _mergeEuler = new THREE.Euler();
const _mergeQuat = new THREE.Quaternion();
const _mergePos = new THREE.Vector3();
const _mergeScale = new THREE.Vector3();

function buildMergedBoxes(specs: BoxSpec[]): THREE.BufferGeometry | null {
  if (specs.length === 0) return null;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    if (s.size[0] <= 0.001 || s.size[1] <= 0.001 || s.size[2] <= 0.001) continue;
    const g = new THREE.BoxGeometry(s.size[0], s.size[1], s.size[2]);
    if (s.rotX) {
      _mergeEuler.set(s.rotX, 0, 0);
      _mergeQuat.setFromEuler(_mergeEuler);
    } else {
      _mergeQuat.identity();
    }
    _mergePos.set(s.pos[0], s.pos[1], s.pos[2]);
    _mergeScale.set(1, 1, 1);
    _mergeDummyMat.compose(_mergePos, _mergeQuat, _mergeScale);
    g.applyMatrix4(_mergeDummyMat);
    parts.push(g);
  }
  if (parts.length === 0) return null;
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  if (parts.length > 1) {
    for (let i = 0; i < parts.length; i++) parts[i].dispose();
  }
  return merged;
}

function createGlassCrackTexture(stage: 1 | 2): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = stage === 1 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(224, 242, 254, 0.36)';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.52;
  const cy = size * 0.48;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = stage === 1 ? 1.5 : 2.1;

  const rayCount = stage === 1 ? 7 : 13;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2 + (i % 2) * 0.18;
    const len = size * (stage === 1 ? 0.32 + (i % 3) * 0.08 : 0.45 + (i % 3) * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const midX = cx + Math.cos(ang + 0.08) * (len * 0.48);
    const midY = cy + Math.sin(ang + 0.08) * (len * 0.48);
    ctx.lineTo(midX, midY);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.stroke();
  }

  const rings = stage === 1 ? [14] : [12, 26, 40];
  for (const r of rings) {
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      const jitter = (s % 2 === 0 ? 1.08 : 0.92) * r;
      const px = cx + Math.cos(a) * jitter;
      const py = cy + Math.sin(a) * jitter;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Shared module-level interior materials for 60fps performance
export const MAT_FLOOR_GRANITE = new THREE.MeshStandardMaterial({
  color: '#cbd5e1',
  roughness: 0.45,
  metalness: 0.1,
});
export const MAT_FLOOR_TILE = new THREE.MeshStandardMaterial({
  color: '#e2e8f0',
  roughness: 0.55,
  metalness: 0.05,
});
export const MAT_FLOOR_WOOD = new THREE.MeshStandardMaterial({
  color: '#92400e',
  roughness: 0.65,
  metalness: 0.05,
});
export const MAT_INTERIOR_WALL = new THREE.MeshStandardMaterial({
  color: '#f1f5f9',
  roughness: 0.75,
  metalness: 0.05,
});
export const MAT_DESK_WOOD = new THREE.MeshStandardMaterial({
  color: '#78350f',
  roughness: 0.6,
  metalness: 0.08,
});
export const MAT_METAL_DARK = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.35,
  metalness: 0.75,
});
export const MAT_METAL_STEEL = new THREE.MeshStandardMaterial({
  color: '#64748b',
  roughness: 0.3,
  metalness: 0.8,
});
export const MAT_SCREEN_GLOW = new THREE.MeshStandardMaterial({
  color: '#38bdf8',
  emissive: '#0284c7',
  emissiveIntensity: 0.85,
  roughness: 0.2,
});
export const MAT_CEILING_LED = new THREE.MeshStandardMaterial({
  color: '#f8fafc',
  emissive: '#e0f2fe',
  emissiveIntensity: 0.85,
  roughness: 0.3,
});
export const MAT_SOFA_FABRIC = new THREE.MeshStandardMaterial({
  color: '#1d4ed8',
  roughness: 0.85,
});
export const MAT_BED_SHEET = new THREE.MeshStandardMaterial({
  color: '#e0f2fe',
  roughness: 0.85,
});
export const MAT_STAIR_TREAD = new THREE.MeshStandardMaterial({
  color: '#475569',
  roughness: 0.65,
  metalness: 0.2,
});
export const MAT_CHALKBOARD = new THREE.MeshStandardMaterial({
  color: '#064e3b',
  roughness: 0.75,
});
export const MAT_COMBAT_GLASS = new THREE.MeshStandardMaterial({
  color: '#38bdf8',
  emissive: '#0284c7',
  emissiveIntensity: 0.18,
  roughness: 0.12,
  metalness: 0.6,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide,
});
export const MAT_COMBAT_GLASS_CRACK_1 = new THREE.MeshStandardMaterial({
  color: '#bae6fd',
  emissive: '#38bdf8',
  emissiveIntensity: 0.28,
  map: createGlassCrackTexture(1),
  roughness: 0.24,
  metalness: 0.45,
  transparent: true,
  opacity: 0.48,
  depthWrite: false,
  side: THREE.DoubleSide,
});
export const MAT_COMBAT_GLASS_CRACK_2 = new THREE.MeshStandardMaterial({
  color: '#e0f2fe',
  emissive: '#7dd3fc',
  emissiveIntensity: 0.36,
  map: createGlassCrackTexture(2),
  roughness: 0.35,
  metalness: 0.35,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  side: THREE.DoubleSide,
});

interface BreakableWindowPaneProps {
  windowId: string;
  position: [number, number, number];
  size: [number, number, number];
}

const BreakableWindowPane: React.FC<BreakableWindowPaneProps> = ({
  windowId,
  position,
  size,
}) => {
  const {
    mode,
    registerBreakableGlass,
    unregisterBreakableGlass,
    getWindowHits,
    subscribeWindowHits,
  } = useGame();
  const meshRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const applyVisualState = () => {
      const hits = mode === 'explorer' ? 0 : getWindowHits(windowId);
      mesh.visible = hits < 3;
      mesh.material =
        hits >= 2
          ? MAT_COMBAT_GLASS_CRACK_2
          : hits === 1
          ? MAT_COMBAT_GLASS_CRACK_1
          : MAT_COMBAT_GLASS;
      mesh.userData.noCollide = true;
      mesh.userData.windowId = windowId;
      mesh.userData.halfW = size[0] * 0.5;
      mesh.userData.halfH = size[1] * 0.5;
      mesh.userData.halfT = size[2] * 0.5;
    };

    applyVisualState();
    if (mode === 'game') {
      registerBreakableGlass(mesh);
    }

    const unsub = subscribeWindowHits((changedId) => {
      if (changedId === null || changedId === windowId) {
        applyVisualState();
      }
    });

    return () => {
      unsub();
      if (mode === 'game') {
        unregisterBreakableGlass(mesh);
      }
    };
  }, [
    mode,
    windowId,
    registerBreakableGlass,
    unregisterBreakableGlass,
    getWindowHits,
    subscribeWindowHits,
  ]);

  return (
    <mesh
      ref={meshRef}
      position={position}
      material={MAT_COMBAT_GLASS}
      userData={{ noCollide: true, windowId }}
    >
      <boxGeometry args={size} />
    </mesh>
  );
};
export const MAT_SAFETY_YELLOW = new THREE.MeshStandardMaterial({
  color: '#eab308',
  roughness: 0.45,
});

interface WallWithDoorwayProps {
  position: [number, number, number];
  rotationY?: number;
  length: number;
  height: number;
  thickness?: number;
  doorWidth?: number;
  doorHeight?: number;
  doorOffset?: number;
  doorOffsets?: number[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Wall segment with one or more pass-through doorway openings.
 */
export const WallWithDoorway: React.FC<WallWithDoorwayProps> = ({
  position,
  rotationY = 0,
  length,
  height,
  thickness = 0.45,
  doorWidth = 4.4,
  doorHeight = 3.2,
  doorOffset = 0,
  doorOffsets,
  material,
  castShadow = true,
  receiveShadow = true,
}) => {
  const clampedDoorW = Math.min(doorWidth, length - 0.8);
  const clampedDoorH = Math.min(doorHeight, height - 0.2);

  if (clampedDoorW <= 0.4) {
    return (
      <mesh
        position={[position[0], position[1] + height / 2, position[2]]}
        rotation={[0, rotationY, 0]}
        material={material}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      >
        <boxGeometry args={[length, height, thickness]} />
      </mesh>
    );
  }

  const rawOffsets = doorOffsets && doorOffsets.length > 0 ? doorOffsets : [doorOffset];
  const openings = [...rawOffsets]
    .map((off) => ({
      min: Math.max(-length / 2, off - clampedDoorW / 2),
      max: Math.min(length / 2, off + clampedDoorW / 2),
    }))
    .filter((o) => o.max - o.min > 0.4)
    .sort((a, b) => a.min - b.min);

  const solidSpans: { center: number; width: number }[] = [];
  let cursor = -length / 2;
  for (const op of openings) {
    if (op.min - cursor > 0.05) {
      solidSpans.push({ center: (cursor + op.min) / 2, width: op.min - cursor });
    }
    cursor = Math.max(cursor, op.max);
  }
  if (length / 2 - cursor > 0.05) {
    solidSpans.push({ center: (cursor + length / 2) / 2, width: length / 2 - cursor });
  }
  const lintelH = Math.max(0, height - clampedDoorH);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {solidSpans.map((span, idx) => (
        <mesh
          key={`wall-span-${idx}`}
          position={[span.center, height / 2, 0]}
          material={material}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        >
          <boxGeometry args={[span.width, height, thickness]} />
        </mesh>
      ))}
      {lintelH > 0.05 &&
        openings.map((op, idx) => (
          <mesh
            key={`wall-lintel-${idx}`}
            position={[(op.min + op.max) / 2, clampedDoorH + lintelH / 2, 0]}
            material={material}
            castShadow={castShadow}
            receiveShadow={receiveShadow}
          >
            <boxGeometry args={[op.max - op.min, lintelH, thickness]} />
          </mesh>
        ))}
    </group>
  );
};

interface WindowedWallProps {
  position: [number, number, number];
  rotationY?: number;
  length: number;
  floors: number;
  floorHeight: number;
  totalHeight?: number;
  thickness?: number;
  material: THREE.Material;
  doorOffsets?: number[];
  doorWidth?: number;
  doorHeight?: number;
  windowCenters?: number[];
  bayWidth?: number;
  sillHeight?: number;
  windowHeight?: number;
  openGroundWindows?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Multi-story wall with cut-out tactical combat windows (chest-high 1.05m cover sill,
 * open/shoot-through 1.35m translucent glass bay, and solid piers/headers) plus ground doorways.
 */
export const WindowedWall: React.FC<WindowedWallProps> = ({
  position,
  rotationY = 0,
  length,
  floors,
  floorHeight,
  totalHeight,
  thickness = 0.45,
  material,
  doorOffsets,
  doorWidth = 5.0,
  doorHeight = 3.3,
  windowCenters,
  bayWidth = 4.2,
  sillHeight = 1.05,
  windowHeight = 1.38,
  openGroundWindows = true,
  castShadow = true,
  receiveShadow = true,
}) => {
  const buildingId = useContext(BuildingIdContext);
  const halfL = length / 2;
  const clampedDoorW = doorWidth > 0 ? Math.min(doorWidth, length - 1.2) : 0;
  const doorRanges = useMemo(
    () =>
      clampedDoorW > 0.4
        ? (doorOffsets && doorOffsets.length > 0 ? doorOffsets : [0])
            .map((off) => ({
              min: Math.max(-halfL, off - clampedDoorW / 2),
              max: Math.min(halfL, off + clampedDoorW / 2),
            }))
            .filter((r) => r.max - r.min > 0.4)
        : [],
    [clampedDoorW, doorOffsets, halfL]
  );

  const wallTag = `${Math.round(position[0] * 10)}_${Math.round(
    position[2] * 10
  )}_${Math.round(rotationY * 100)}_${Math.round(length * 10)}`;

  const { solidGeo, trimGeo, glassPanes } = useMemo(() => {
    let bays: { min: number; max: number }[] = [];
    if (windowCenters && windowCenters.length > 0) {
      bays = windowCenters
        .map((cx) => ({ min: cx - bayWidth / 2, max: cx + bayWidth / 2 }))
        .filter((b) => b.min >= -halfL + 0.9 && b.max <= halfL - 0.9);
    } else {
      const usable = length - 3.6;
      const pitch = bayWidth + 2.2;
      const count = Math.max(0, Math.floor(usable / pitch));
      if (count > 0) {
        const spanStart = -((count - 1) * pitch) / 2;
        for (let i = 0; i < count; i++) {
          const cx = spanStart + i * pitch;
          bays.push({ min: cx - bayWidth / 2, max: cx + bayWidth / 2 });
        }
      }
    }

    const solidSpecs: BoxSpec[] = [];
    const trimSpecs: BoxSpec[] = [];
    const panes: { id: string; pos: [number, number, number]; size: [number, number, number] }[] = [];

    for (let f = 0; f < floors; f++) {
      const yBase = f * floorHeight;
      const fH =
        f === floors - 1 && totalHeight !== undefined
          ? Math.max(2.6, totalHeight - yBase)
          : floorHeight;

      const floorDoors = f === 0 ? doorRanges : [];
      const floorWindows =
        f === 0 && !openGroundWindows
          ? []
          : bays.filter(
              (w) =>
                !floorDoors.some(
                  (d) => w.min < d.max + 0.6 && w.max > d.min - 0.6
                )
            );

      type SpanOp =
        | { kind: 'door'; min: number; max: number }
        | { kind: 'window'; min: number; max: number };

      const ops: SpanOp[] = [
        ...floorDoors.map((d) => ({ kind: 'door' as const, ...d })),
        ...floorWindows.map((w) => ({ kind: 'window' as const, ...w })),
      ].sort((a, b) => a.min - b.min);

      let cursor = -halfL;
      for (const op of ops) {
        if (op.min - cursor > 0.05) {
          solidSpecs.push({
            pos: [(cursor + op.min) / 2, yBase + fH / 2, 0],
            size: [op.min - cursor, fH, thickness],
          });
        }
        cursor = Math.max(cursor, op.max);
      }
      if (halfL - cursor > 0.05) {
        solidSpecs.push({
          pos: [(cursor + halfL) / 2, yBase + fH / 2, 0],
          size: [halfL - cursor, fH, thickness],
        });
      }

      const winH = Math.min(windowHeight, Math.max(0.8, fH - sillHeight - 0.35));
      const headH = Math.max(0, fH - (sillHeight + winH));
      const dH = Math.min(doorHeight, fH - 0.15);
      const dLintH = Math.max(0, fH - dH);

      if (dLintH > 0.05) {
        for (const d of floorDoors) {
          solidSpecs.push({
            pos: [(d.min + d.max) / 2, yBase + dH + dLintH / 2, 0],
            size: [d.max - d.min, dLintH, thickness],
          });
        }
      }

      floorWindows.forEach((w, wi) => {
        const cx = (w.min + w.max) / 2;
        const ww = w.max - w.min;
        solidSpecs.push({
          pos: [cx, yBase + sillHeight / 2, 0],
          size: [ww, sillHeight, thickness],
        });
        trimSpecs.push({
          pos: [cx, yBase + sillHeight + 0.03, 0],
          size: [ww, 0.06, thickness + 0.06],
        });
        if (headH > 0.05) {
          solidSpecs.push({
            pos: [cx, yBase + sillHeight + winH + headH / 2, 0],
            size: [ww, headH, thickness],
          });
        }
        panes.push({
          id: `${buildingId}:${wallTag}:f${f}:b${wi}`,
          pos: [cx, yBase + sillHeight + winH / 2, 0],
          size: [ww - 0.06, winH - 0.06, 0.06],
        });
        trimSpecs.push({
          pos: [cx, yBase + sillHeight + winH / 2, 0],
          size: [0.07, winH, 0.1],
        });
      });
    }

    return {
      solidGeo: buildMergedBoxes(solidSpecs),
      trimGeo: buildMergedBoxes(trimSpecs),
      glassPanes: panes,
    };
  }, [
    buildingId,
    wallTag,
    length,
    halfL,
    floors,
    floorHeight,
    totalHeight,
    thickness,
    doorRanges,
    doorHeight,
    windowCenters,
    bayWidth,
    sillHeight,
    windowHeight,
    openGroundWindows,
  ]);

  useEffect(() => {
    return () => {
      solidGeo?.dispose();
      trimGeo?.dispose();
    };
  }, [solidGeo, trimGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {solidGeo && (
        <mesh
          geometry={solidGeo}
          material={material}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      )}
      {trimGeo && (
        <mesh
          geometry={trimGeo}
          material={MAT_METAL_DARK}
          userData={{ noCollide: true }}
        />
      )}
      {glassPanes.map((pane) => (
        <BreakableWindowPane
          key={pane.id}
          windowId={pane.id}
          position={pane.pos}
          size={pane.size}
        />
      ))}
    </group>
  );
};

interface FloorSlabProps {
  width: number;
  length: number;
  y: number;
  thickness?: number;
  material?: THREE.Material;
  opening?: { x: number; z: number; w: number; l: number };
}

/**
 * Walkable floor slab with an optional rectangular stairwell cutout.
 */
export const FloorSlab: React.FC<FloorSlabProps> = ({
  width,
  length,
  y,
  thickness = 0.24,
  material = MAT_FLOOR_GRANITE,
  opening,
}) => {
  const opX = opening?.x ?? 0;
  const opZ = opening?.z ?? 0;
  const opW = opening?.w ?? 0;
  const opL = opening?.l ?? 0;
  const hasOpening = Boolean(opening && opW > 0.05 && opL > 0.05);

  const mergedSlabGeo = useMemo(() => {
    if (!hasOpening) return null;
    const minX = -width / 2;
    const maxX = width / 2;
    const minZ = -length / 2;
    const maxZ = length / 2;

    const hMinX = Math.max(minX, opX - opW / 2);
    const hMaxX = Math.min(maxX, opX + opW / 2);
    const hMinZ = Math.max(minZ, opZ - opL / 2);
    const hMaxZ = Math.min(maxZ, opZ + opL / 2);

    const westW = hMinX - minX;
    const eastW = maxX - hMaxX;
    const northL = hMinZ - minZ;
    const southL = maxZ - hMaxZ;
    const midW = hMaxX - hMinX;

    const specs: BoxSpec[] = [];
    if (westW > 0.05) {
      specs.push({ pos: [minX + westW / 2, 0, 0], size: [westW, thickness, length] });
    }
    if (eastW > 0.05) {
      specs.push({ pos: [hMaxX + eastW / 2, 0, 0], size: [eastW, thickness, length] });
    }
    if (northL > 0.05 && midW > 0.05) {
      specs.push({ pos: [(hMinX + hMaxX) / 2, 0, minZ + northL / 2], size: [midW, thickness, northL] });
    }
    if (southL > 0.05 && midW > 0.05) {
      specs.push({ pos: [(hMinX + hMaxX) / 2, 0, hMaxZ + southL / 2], size: [midW, thickness, southL] });
    }
    return buildMergedBoxes(specs);
  }, [hasOpening, width, length, thickness, opX, opZ, opW, opL]);

  useEffect(() => {
    return () => {
      mergedSlabGeo?.dispose();
    };
  }, [mergedSlabGeo]);

  if (!hasOpening) {
    return (
      <mesh position={[0, y, 0]} material={material} receiveShadow>
        <boxGeometry args={[width, thickness, length]} />
      </mesh>
    );
  }

  return mergedSlabGeo ? (
    <mesh position={[0, y, 0]} geometry={mergedSlabGeo} material={material} receiveShadow />
  ) : null;
};

interface WalkableStaircaseProps {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  totalRise?: number;
  totalRun?: number;
  stepCount?: number;
}

/**
 * Architectural staircase rising from +Z (bottom) to -Z (top).
 * Aligns its smooth sloped ramp core flush with the bottom & top floor surfaces
 * and pairs it with detailed granite treads, dark steel stringers, and dual handrails.
 */
export const WalkableStaircase: React.FC<WalkableStaircaseProps> = ({
  position,
  rotationY = 0,
  width = 3.2,
  totalRise = 3.46,
  totalRun = 6.6,
  stepCount = 16,
}) => {
  const { rampGeo, stringerDarkGeo, risersNoCollideGeo, treadsNoCollideGeo, steelRailGeo, darkRailGeo } =
    useMemo(() => {
      const angle = Math.atan2(totalRise, totalRun);
      const rampLen = Math.hypot(totalRise, totalRun);
      const rampThickness = 0.22;
      const halfT = rampThickness / 2;
      const rampCenterY = totalRise / 2 - halfT * Math.cos(angle);
      const rampCenterZ = -halfT * Math.sin(angle);
      const stepRise = totalRise / stepCount;
      const stepRun = totalRun / stepCount;
      const railHeight = 0.92;

      const rGeo = buildMergedBoxes([
        {
          pos: [0, rampCenterY, rampCenterZ],
          size: [width - 0.04, rampThickness, rampLen + 0.08],
          rotX: angle,
        },
      ]);

      const strGeo = buildMergedBoxes(
        [-width / 2 + 0.06, width / 2 - 0.06].map((sx) => ({
          pos: [sx, totalRise / 2 - 0.04, 0],
          size: [0.12, 0.32, rampLen + 0.3],
          rotX: angle,
        }))
      );

      const riserSpecs: BoxSpec[] = [];
      const treadSpecs: BoxSpec[] = [];
      for (let i = 0; i < stepCount; i++) {
        const syTop = (i + 1) * stepRise;
        const sz = totalRun / 2 - (i + 0.5) * stepRun;
        riserSpecs.push({
          pos: [0, syTop - stepRise * 0.52, sz],
          size: [width - 0.14, stepRise * 0.92, stepRun + 0.02],
        });
        treadSpecs.push({
          pos: [0, syTop - 0.025, sz],
          size: [width - 0.1, 0.05, stepRun + 0.05],
        });
      }

      const steelSpecs: BoxSpec[] = [];
      const darkRailSpecs: BoxSpec[] = [];
      for (const rx of [-width / 2 + 0.07, width / 2 - 0.07]) {
        steelSpecs.push({
          pos: [rx, totalRise / 2 + railHeight, 0],
          size: [0.06, 0.06, rampLen + 0.12],
          rotX: angle,
        });
        darkRailSpecs.push({
          pos: [rx, totalRise / 2 + railHeight * 0.52, 0],
          size: [0.035, 0.035, rampLen + 0.06],
          rotX: angle,
        });
        for (const t of [0, 0.5, 1]) {
          darkRailSpecs.push({
            pos: [rx, t * totalRise + railHeight / 2, totalRun / 2 - t * totalRun],
            size: [0.06, railHeight, 0.06],
          });
        }
      }

      return {
        rampGeo: rGeo,
        stringerDarkGeo: strGeo,
        risersNoCollideGeo: buildMergedBoxes(riserSpecs),
        treadsNoCollideGeo: buildMergedBoxes(treadSpecs),
        steelRailGeo: buildMergedBoxes(steelSpecs),
        darkRailGeo: buildMergedBoxes(darkRailSpecs),
      };
    }, [width, totalRise, totalRun, stepCount]);

  useEffect(() => {
    return () => {
      rampGeo?.dispose();
      stringerDarkGeo?.dispose();
      risersNoCollideGeo?.dispose();
      treadsNoCollideGeo?.dispose();
      steelRailGeo?.dispose();
      darkRailGeo?.dispose();
    };
  }, [rampGeo, stringerDarkGeo, risersNoCollideGeo, treadsNoCollideGeo, steelRailGeo, darkRailGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {rampGeo && <mesh geometry={rampGeo} material={MAT_STAIR_TREAD} receiveShadow />}
      {stringerDarkGeo && <mesh geometry={stringerDarkGeo} material={MAT_METAL_DARK} />}
      {risersNoCollideGeo && (
        <mesh
          geometry={risersNoCollideGeo}
          material={MAT_STAIR_TREAD}
          userData={{ noCollide: true }}
          receiveShadow
        />
      )}
      {treadsNoCollideGeo && (
        <mesh
          geometry={treadsNoCollideGeo}
          material={MAT_FLOOR_GRANITE}
          userData={{ noCollide: true }}
          receiveShadow
        />
      )}
      {steelRailGeo && <mesh geometry={steelRailGeo} material={MAT_METAL_STEEL} />}
      {darkRailGeo && <mesh geometry={darkRailGeo} material={MAT_METAL_DARK} />}
    </group>
  );
};

interface StairwellGuardrailProps {
  position: [number, number, number];
  width: number;
  length: number;
  openEnd?: 'north' | 'south';
}

/**
 * Perimeter safety guardrail around a floor stairwell cutout,
 * leaving the stair entry/exit side completely open.
 */
export const StairwellGuardrail: React.FC<StairwellGuardrailProps> = ({
  position,
  width,
  length,
  openEnd = 'north',
}) => {
  const { steelGeo, darkGeo } = useMemo(() => {
    const railH = 1.02;
    const hw = width / 2;
    const hl = length / 2;

    const spans: { pos: [number, number, number]; w: number; l: number }[] = [
      { pos: [-hw, 0, 0], w: 0.06, l: length },
      { pos: [hw, 0, 0], w: 0.06, l: length },
    ];
    if (openEnd !== 'north') spans.push({ pos: [0, 0, -hl], w: width, l: 0.06 });
    if (openEnd !== 'south') spans.push({ pos: [0, 0, hl], w: width, l: 0.06 });

    const steelSpecs: BoxSpec[] = spans.map((sp) => ({
      pos: [sp.pos[0], railH, sp.pos[2]],
      size: [sp.w, 0.06, sp.l],
    }));

    const darkSpecs: BoxSpec[] = [
      ...spans.map((sp) => ({
        pos: [sp.pos[0], railH * 0.55, sp.pos[2]] as [number, number, number],
        size: [sp.w, 0.04, sp.l] as [number, number, number],
      })),
      ...(
        [
          [-hw, -hl],
          [hw, -hl],
          [-hw, hl],
          [hw, hl],
        ] as [number, number][]
      ).map(([px, pz]) => ({
        pos: [px, railH / 2, pz] as [number, number, number],
        size: [0.08, railH, 0.08] as [number, number, number],
      })),
    ];

    return {
      steelGeo: buildMergedBoxes(steelSpecs),
      darkGeo: buildMergedBoxes(darkSpecs),
    };
  }, [width, length, openEnd]);

  useEffect(() => {
    return () => {
      steelGeo?.dispose();
      darkGeo?.dispose();
    };
  }, [steelGeo, darkGeo]);

  return (
    <group position={position}>
      {steelGeo && <mesh geometry={steelGeo} material={MAT_METAL_STEEL} />}
      {darkGeo && <mesh geometry={darkGeo} material={MAT_METAL_DARK} />}
    </group>
  );
};

export const ClassroomSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const desksGeo = useMemo(() => {
    const specs: BoxSpec[] = [{ pos: [0, 0.42, -3.2], size: [2.2, 0.84, 0.9] }];
    for (const rz of [-1.1, 0.8, 2.7]) {
      for (const rx of [-1.6, 1.6]) {
        specs.push({ pos: [rx, 0.38, rz], size: [2.2, 0.76, 0.7] });
      }
    }
    return buildMergedBoxes(specs);
  }, []);

  useEffect(() => () => desksGeo?.dispose(), [desksGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {desksGeo && <mesh geometry={desksGeo} material={MAT_DESK_WOOD} receiveShadow />}
      <mesh position={[0, 1.85, -4.4]} material={MAT_CHALKBOARD}>
        <boxGeometry args={[4.4, 1.5, 0.08]} />
      </mesh>
      <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
        <boxGeometry args={[2.6, 0.06, 1.2]} />
      </mesh>
    </group>
  );
};

export const ComputerLabSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const { benchesGeo, screensGeo } = useMemo(() => {
    const bSpecs: BoxSpec[] = [];
    const sSpecs: BoxSpec[] = [];
    for (const rz of [-2.2, 1.6]) {
      bSpecs.push({ pos: [0, 0.4, rz], size: [6.4, 0.8, 1.1] });
      for (const mx of [-2.2, -0.75, 0.75, 2.2]) {
        sSpecs.push({ pos: [mx, 1.05, rz], size: [0.7, 0.45, 0.08] });
      }
    }
    return { benchesGeo: buildMergedBoxes(bSpecs), screensGeo: buildMergedBoxes(sSpecs) };
  }, []);

  useEffect(
    () => () => {
      benchesGeo?.dispose();
      screensGeo?.dispose();
    },
    [benchesGeo, screensGeo]
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {benchesGeo && <mesh geometry={benchesGeo} material={MAT_METAL_DARK} receiveShadow />}
      {screensGeo && <mesh geometry={screensGeo} material={MAT_SCREEN_GLOW} />}
      <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
        <boxGeometry args={[3.4, 0.06, 0.9]} />
      </mesh>
    </group>
  );
};

export const LibraryBaySet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const { shelvesGeo, tablesGeo } = useMemo(() => {
    return {
      shelvesGeo: buildMergedBoxes(
        [-3.2, 0, 3.2].map((bx) => ({
          pos: [bx, 1.15, -2.5] as [number, number, number],
          size: [0.6, 2.3, 4.2] as [number, number, number],
        }))
      ),
      tablesGeo: buildMergedBoxes(
        [-2.2, 2.2].map((tx) => ({
          pos: [tx, 0.4, 2.5] as [number, number, number],
          size: [2.4, 0.8, 1.2] as [number, number, number],
        }))
      ),
    };
  }, []);

  useEffect(
    () => () => {
      shelvesGeo?.dispose();
      tablesGeo?.dispose();
    },
    [shelvesGeo, tablesGeo]
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {shelvesGeo && <mesh geometry={shelvesGeo} material={MAT_DESK_WOOD} receiveShadow />}
      {tablesGeo && <mesh geometry={tablesGeo} material={MAT_FLOOR_TILE} receiveShadow />}
      <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
        <boxGeometry args={[3.2, 0.06, 1.0]} />
      </mesh>
    </group>
  );
};

export const DiningTableSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const benchesGeo = useMemo(
    () =>
      buildMergedBoxes([
        { pos: [0, 0.24, -0.85], size: [2.0, 0.48, 0.36] },
        { pos: [0, 0.24, 0.85], size: [2.0, 0.48, 0.36] },
      ]),
    []
  );
  useEffect(() => () => benchesGeo?.dispose(), [benchesGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.42, 0]} material={MAT_FLOOR_TILE} receiveShadow>
        <boxGeometry args={[2.2, 0.84, 1.2]} />
      </mesh>
      {benchesGeo && <mesh geometry={benchesGeo} material={MAT_METAL_STEEL} />}
    </group>
  );
};

export const HostelRoomSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[-1.4, 0.28, 0]} material={MAT_METAL_DARK} receiveShadow>
      <boxGeometry args={[1.1, 0.56, 2.2]} />
    </mesh>
    <mesh position={[-1.4, 0.6, 0]} material={MAT_BED_SHEET}>
      <boxGeometry args={[1.0, 0.12, 2.05]} />
    </mesh>
    <mesh position={[1.3, 0.38, -0.5]} material={MAT_DESK_WOOD}>
      <boxGeometry args={[1.1, 0.76, 0.7]} />
    </mesh>
  </group>
);

export const LoungeFurnitureSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const sofaGeo = useMemo(
    () =>
      buildMergedBoxes([
        { pos: [0, 0.32, -1.6], size: [3.4, 0.64, 1.1] },
        { pos: [0, 0.72, -2.02], size: [3.4, 0.55, 0.28] },
      ]),
    []
  );
  useEffect(() => () => sofaGeo?.dispose(), [sofaGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {sofaGeo && <mesh geometry={sofaGeo} material={MAT_SOFA_FABRIC} receiveShadow />}
      <mesh position={[0, 0.25, 0]} material={MAT_DESK_WOOD} receiveShadow>
        <boxGeometry args={[2.0, 0.5, 1.1]} />
      </mesh>
      <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
        <boxGeometry args={[2.8, 0.06, 0.8]} />
      </mesh>
    </group>
  );
};

export const ConferenceTableSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const chairsGeo = useMemo(() => {
    const specs: BoxSpec[] = [];
    for (const cx of [-1.5, 0, 1.5]) {
      specs.push({ pos: [cx, 0.28, -1.25], size: [0.6, 0.56, 0.55] });
      specs.push({ pos: [cx, 0.28, 1.25], size: [0.6, 0.56, 0.55] });
    }
    return buildMergedBoxes(specs);
  }, []);
  useEffect(() => () => chairsGeo?.dispose(), [chairsGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.42, 0]} material={MAT_DESK_WOOD} receiveShadow>
        <boxGeometry args={[4.8, 0.84, 1.8]} />
      </mesh>
      {chairsGeo && <mesh geometry={chairsGeo} material={MAT_METAL_DARK} />}
      <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
        <boxGeometry args={[3.8, 0.06, 1.0]} />
      </mesh>
    </group>
  );
};

export const WorkshopMachinerySet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Heavy Lathe / Engineering Workbench */}
    <mesh position={[0, 0.55, -1.4]} material={MAT_METAL_STEEL} receiveShadow>
      <boxGeometry args={[4.4, 1.1, 1.2]} />
    </mesh>
    <mesh position={[-1.4, 1.45, -1.4]} material={MAT_METAL_DARK}>
      <boxGeometry args={[1.1, 0.7, 0.85]} />
    </mesh>
    <mesh position={[1.2, 1.38, -1.4]} material={MAT_SAFETY_YELLOW}>
      <boxGeometry args={[1.2, 0.55, 0.7]} />
    </mesh>
    {/* Drafting / Assembly Table */}
    <mesh position={[0, 0.45, 1.4]} material={MAT_DESK_WOOD} receiveShadow>
      <boxGeometry args={[3.6, 0.9, 1.1]} />
    </mesh>
    <mesh position={[0, 3.3, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[3.6, 0.06, 1.1]} />
    </mesh>
  </group>
);

export const GymEquipmentSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Twin Treadmills */}
    {[-1.2, 1.2].map((tx, i) => (
      <group key={`tread-${i}`} position={[tx, 0, -1.2]}>
        <mesh position={[0, 0.14, 0]} material={MAT_METAL_DARK}>
          <boxGeometry args={[0.9, 0.28, 2.0]} />
        </mesh>
        <mesh position={[0, 0.8, -0.85]} material={MAT_METAL_STEEL}>
          <boxGeometry args={[0.9, 1.1, 0.2]} />
        </mesh>
      </group>
    ))}
    {/* Weight Bench & Dumbbell Rack */}
    <mesh position={[0, 0.25, 1.3]} material={MAT_SOFA_FABRIC}>
      <boxGeometry args={[1.6, 0.5, 0.65]} />
    </mesh>
    <mesh position={[2.2, 0.48, 1.3]} material={MAT_METAL_DARK}>
      <boxGeometry args={[1.8, 0.96, 0.6]} />
    </mesh>
  </group>
);

export const CafeteriaCounterSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  width?: number;
}> = ({ position, rotationY = 0, width = 16 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.55, 0]} material={MAT_METAL_STEEL} receiveShadow>
      <boxGeometry args={[width, 1.1, 1.2]} />
    </mesh>
    <mesh position={[0, 1.14, 0]} material={MAT_FLOOR_GRANITE}>
      <boxGeometry args={[width + 0.15, 0.08, 1.3]} />
    </mesh>
    {/* Illuminated Menu Board on Wall Behind Counter */}
    <mesh position={[0, 2.5, -1.6]} material={MAT_SCREEN_GLOW} userData={{ noCollide: true }}>
      <boxGeometry args={[width * 0.55, 0.9, 0.08]} />
    </mesh>
  </group>
);

export const LockerBankSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.95, 0]} material={MAT_METAL_STEEL} receiveShadow>
      <boxGeometry args={[3.8, 1.9, 0.55]} />
    </mesh>
    <mesh position={[0, 1.45, 0.29]} material={MAT_METAL_DARK} userData={{ noCollide: true }}>
      <boxGeometry args={[3.6, 0.06, 0.04]} />
    </mesh>
  </group>
);

export const PowerSubstationSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 1.1, 0]} material={MAT_METAL_DARK} receiveShadow>
      <boxGeometry args={[3.4, 2.2, 1.1]} />
    </mesh>
    <mesh position={[-0.7, 1.5, 0.57]} material={MAT_SCREEN_GLOW} userData={{ noCollide: true }}>
      <boxGeometry args={[0.8, 0.5, 0.05]} />
    </mesh>
    <mesh position={[0.7, 1.5, 0.57]} material={MAT_SAFETY_YELLOW} userData={{ noCollide: true }}>
      <boxGeometry args={[0.6, 0.4, 0.05]} />
    </mesh>
  </group>
);

interface EnterableShellProps {
  width: number;
  length: number;
  height: number;
  walkableHeight?: number;
  floorCount?: number;
  floorHeight?: number;
  wallMaterial: THREE.Material;
  upperWallMaterial?: THREE.Material;
  lowerBandHeight?: number;
  floorMaterial?: THREE.Material;
  doors?: { north?: boolean; south?: boolean; east?: boolean; west?: boolean };
  southDoorOffsets?: number[];
  doorWidth?: number;
  windowedWalls?: boolean;
  hasStaircase?: boolean;
  stairPos?: [number, number];
  stairRotY?: number;
  children?: React.ReactNode;
}

/**
 * Reusable enterable building shell preserving exact exterior bounds & materials
 * while making ground + upper floors hollow, doorway/window-accessible, and stair-connected.
 */
export const EnterableBuildingShell: React.FC<EnterableShellProps> = ({
  width,
  length,
  height,
  walkableHeight,
  floorCount = 2,
  floorHeight = 3.5,
  wallMaterial,
  upperWallMaterial,
  lowerBandHeight,
  floorMaterial = MAT_FLOOR_GRANITE,
  doors = { south: true, north: true },
  southDoorOffsets,
  doorWidth = 4.6,
  windowedWalls = true,
  hasStaircase = true,
  stairPos,
  stairRotY = 0,
  children,
}) => {
  const activeWalkH = Math.min(height, walkableHeight ?? floorCount * floorHeight);
  const solidUpperH = Math.max(0, height - activeWalkH);
  const wallThickness = 0.45;

  const sx = stairPos ? stairPos[0] : width * 0.28;
  const sz = stairPos ? stairPos[1] : 0;
  const stairOpening = hasStaircase
    ? { x: sx, z: sz, w: 3.6, l: 7.2 }
    : undefined;

  const getMatForHeight = (midY: number) =>
    upperWallMaterial && lowerBandHeight !== undefined && midY > lowerBandHeight
      ? upperWallMaterial
      : wallMaterial;

  const shellMat = getMatForHeight(activeWalkH / 2);

  return (
    <group>
      {/* Ground Floor Interior Slab */}
      <FloorSlab width={width - 0.2} length={length - 0.2} y={0.08} thickness={0.16} material={floorMaterial} />

      {/* Outer Perimeter Walls (Shoot-Through Windows + Ground Doorways) */}
      {windowedWalls ? (
        <>
          <WindowedWall
            position={[0, 0, length / 2 - wallThickness / 2]}
            length={width}
            floors={floorCount}
            floorHeight={floorHeight}
            totalHeight={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.south ? doorWidth : 0}
            doorOffsets={doors.south ? southDoorOffsets : undefined}
            material={shellMat}
          />
          <WindowedWall
            position={[0, 0, -(length / 2 - wallThickness / 2)]}
            length={width}
            floors={floorCount}
            floorHeight={floorHeight}
            totalHeight={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.north ? doorWidth : 0}
            material={shellMat}
          />
          <WindowedWall
            position={[width / 2 - wallThickness / 2, 0, 0]}
            rotationY={Math.PI / 2}
            length={length - wallThickness * 2}
            floors={floorCount}
            floorHeight={floorHeight}
            totalHeight={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.east ? doorWidth : 0}
            material={shellMat}
          />
          <WindowedWall
            position={[-(width / 2 - wallThickness / 2), 0, 0]}
            rotationY={Math.PI / 2}
            length={length - wallThickness * 2}
            floors={floorCount}
            floorHeight={floorHeight}
            totalHeight={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.west ? doorWidth : 0}
            material={shellMat}
          />
        </>
      ) : (
        <>
          <WallWithDoorway
            position={[0, 0, length / 2 - wallThickness / 2]}
            length={width}
            height={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.south ? doorWidth : 0}
            doorHeight={3.2}
            doorOffsets={doors.south ? southDoorOffsets : undefined}
            material={shellMat}
          />
          <WallWithDoorway
            position={[0, 0, -(length / 2 - wallThickness / 2)]}
            length={width}
            height={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.north ? doorWidth : 0}
            doorHeight={3.2}
            material={shellMat}
          />
          <WallWithDoorway
            position={[width / 2 - wallThickness / 2, 0, 0]}
            rotationY={Math.PI / 2}
            length={length - wallThickness * 2}
            height={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.east ? doorWidth : 0}
            doorHeight={3.2}
            material={shellMat}
          />
          <WallWithDoorway
            position={[-(width / 2 - wallThickness / 2), 0, 0]}
            rotationY={Math.PI / 2}
            length={length - wallThickness * 2}
            height={activeWalkH}
            thickness={wallThickness}
            doorWidth={doors.west ? doorWidth : 0}
            doorHeight={3.2}
            material={shellMat}
          />
        </>
      )}

      {/* Upper Walkable Floor Slabs & Guardrailed Staircases */}
      {Array.from({ length: Math.max(0, floorCount - 1) }).map((_, idx) => {
        const y = (idx + 1) * floorHeight;
        return (
          <React.Fragment key={`upper-floor-${idx}`}>
            <FloorSlab
              width={width - 0.4}
              length={length - 0.4}
              y={y}
              thickness={0.22}
              material={floorMaterial}
              opening={stairOpening}
            />
            {hasStaircase && (
              <>
                <WalkableStaircase
                  position={[sx, y - floorHeight + 0.16, sz]}
                  rotationY={stairRotY}
                  width={3.16}
                  totalRise={floorHeight - 0.05}
                  totalRun={6.2}
                  stepCount={16}
                />
                <StairwellGuardrail
                  position={[sx, y + 0.11, sz]}
                  width={3.64}
                  length={7.24}
                  openEnd={stairRotY === Math.PI ? 'south' : 'north'}
                />
              </>
            )}
          </React.Fragment>
        );
      })}

      {/* Top Ceiling Slab (or Solid Upper Facade Block if building > walkableHeight) */}
      {solidUpperH > 0.25 ? (
        <mesh
          position={[0, activeWalkH + solidUpperH / 2, 0]}
          castShadow
          receiveShadow
          material={upperWallMaterial || wallMaterial}
        >
          <boxGeometry args={[width, solidUpperH, length]} />
        </mesh>
      ) : (
        <FloorSlab
          width={width}
          length={length}
          y={activeWalkH - 0.12}
          thickness={0.24}
          material={MAT_INTERIOR_WALL}
        />
      )}

      {/* Interior Furniture & Room Partitions */}
      {children}
    </group>
  );
};
