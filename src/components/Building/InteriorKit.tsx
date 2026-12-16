'use client';

import React from 'react';
import * as THREE from 'three';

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
  const halfL = length / 2;
  const clampedDoorW = doorWidth > 0 ? Math.min(doorWidth, length - 1.2) : 0;
  const doorRanges =
    clampedDoorW > 0.4
      ? (doorOffsets && doorOffsets.length > 0 ? doorOffsets : [0])
          .map((off) => ({
            min: Math.max(-halfL, off - clampedDoorW / 2),
            max: Math.min(halfL, off + clampedDoorW / 2),
          }))
          .filter((r) => r.max - r.min > 0.4)
      : [];

  // Derive symmetric window centers if caller didn't provide custom alignment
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

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {Array.from({ length: floors }).map((_, f) => {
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

        const piers: { center: number; width: number }[] = [];
        let cursor = -halfL;
        for (const op of ops) {
          if (op.min - cursor > 0.05) {
            piers.push({ center: (cursor + op.min) / 2, width: op.min - cursor });
          }
          cursor = Math.max(cursor, op.max);
        }
        if (halfL - cursor > 0.05) {
          piers.push({ center: (cursor + halfL) / 2, width: halfL - cursor });
        }

        const winH = Math.min(windowHeight, Math.max(0.8, fH - sillHeight - 0.35));
        const headH = Math.max(0, fH - (sillHeight + winH));
        const dH = Math.min(doorHeight, fH - 0.15);
        const dLintH = Math.max(0, fH - dH);

        return (
          <group key={`winwall-floor-${f}`}>
            {/* Solid Vertical Structural Piers between doors & window bays */}
            {piers.map((pier, pi) => (
              <mesh
                key={`pier-${pi}`}
                position={[pier.center, yBase + fH / 2, 0]}
                material={material}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              >
                <boxGeometry args={[pier.width, fH, thickness]} />
              </mesh>
            ))}

            {/* Doorway Lintels (Ground Floor) */}
            {dLintH > 0.05 &&
              floorDoors.map((d, di) => (
                <mesh
                  key={`dlint-${di}`}
                  position={[(d.min + d.max) / 2, yBase + dH + dLintH / 2, 0]}
                  material={material}
                  castShadow={castShadow}
                  receiveShadow={receiveShadow}
                >
                  <boxGeometry args={[d.max - d.min, dLintH, thickness]} />
                </mesh>
              ))}

            {/* Window Bays: Solid Waist-High Cover Sill + Shoot-Through Tinted Glass + Header */}
            {floorWindows.map((w, wi) => {
              const cx = (w.min + w.max) / 2;
              const ww = w.max - w.min;
              return (
                <group key={`wbay-${wi}`} position={[cx, yBase, 0]}>
                  {/* Solid Chest-High Wall Sill */}
                  <mesh
                    position={[0, sillHeight / 2, 0]}
                    material={material}
                    castShadow={castShadow}
                    receiveShadow={receiveShadow}
                  >
                    <boxGeometry args={[ww, sillHeight, thickness]} />
                  </mesh>
                  {/* Trim Sill Cap */}
                  <mesh
                    position={[0, sillHeight + 0.03, 0]}
                    material={MAT_METAL_DARK}
                    userData={{ noCollide: true }}
                  >
                    <boxGeometry args={[ww, 0.06, thickness + 0.06]} />
                  </mesh>
                  {/* Solid Upper Header / Spandrel */}
                  {headH > 0.05 && (
                    <mesh
                      position={[0, sillHeight + winH + headH / 2, 0]}
                      material={material}
                      castShadow={castShadow}
                      receiveShadow={receiveShadow}
                    >
                      <boxGeometry args={[ww, headH, thickness]} />
                    </mesh>
                  )}
                  {/* Translucent Combat Window Glass (Shots & Sightlines Pass Through!) */}
                  <mesh
                    position={[0, sillHeight + winH / 2, 0]}
                    material={MAT_COMBAT_GLASS}
                    userData={{ noCollide: true }}
                  >
                    <boxGeometry args={[ww - 0.06, winH - 0.06, 0.06]} />
                  </mesh>
                  {/* Center Vertical Slender Mullion (Visual Frame Only) */}
                  <mesh
                    position={[0, sillHeight + winH / 2, 0]}
                    material={MAT_METAL_DARK}
                    userData={{ noCollide: true }}
                  >
                    <boxGeometry args={[0.07, winH, 0.1]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}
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
  if (!opening) {
    return (
      <mesh position={[0, y, 0]} material={material} receiveShadow castShadow>
        <boxGeometry args={[width, thickness, length]} />
      </mesh>
    );
  }

  const minX = -width / 2;
  const maxX = width / 2;
  const minZ = -length / 2;
  const maxZ = length / 2;

  const hMinX = Math.max(minX, opening.x - opening.w / 2);
  const hMaxX = Math.min(maxX, opening.x + opening.w / 2);
  const hMinZ = Math.max(minZ, opening.z - opening.l / 2);
  const hMaxZ = Math.min(maxZ, opening.z + opening.l / 2);

  const westW = hMinX - minX;
  const eastW = maxX - hMaxX;
  const northL = hMinZ - minZ;
  const southL = maxZ - hMaxZ;
  const midW = hMaxX - hMinX;

  return (
    <group position={[0, y, 0]}>
      {westW > 0.05 && (
        <mesh position={[minX + westW / 2, 0, 0]} material={material} receiveShadow>
          <boxGeometry args={[westW, thickness, length]} />
        </mesh>
      )}
      {eastW > 0.05 && (
        <mesh position={[hMaxX + eastW / 2, 0, 0]} material={material} receiveShadow>
          <boxGeometry args={[eastW, thickness, length]} />
        </mesh>
      )}
      {northL > 0.05 && midW > 0.05 && (
        <mesh
          position={[(hMinX + hMaxX) / 2, 0, minZ + northL / 2]}
          material={material}
          receiveShadow
        >
          <boxGeometry args={[midW, thickness, northL]} />
        </mesh>
      )}
      {southL > 0.05 && midW > 0.05 && (
        <mesh
          position={[(hMinX + hMaxX) / 2, 0, hMaxZ + southL / 2]}
          material={material}
          receiveShadow
        >
          <boxGeometry args={[midW, thickness, southL]} />
        </mesh>
      )}
    </group>
  );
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
  const angle = Math.atan2(totalRise, totalRun);
  const rampLen = Math.hypot(totalRise, totalRun);
  const rampThickness = 0.22;
  const halfT = rampThickness / 2;
  const rampCenterY = totalRise / 2 - halfT * Math.cos(angle);
  const rampCenterZ = -halfT * Math.sin(angle);
  const stepRise = totalRise / stepCount;
  const stepRun = totalRun / stepCount;
  const railHeight = 0.92;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Smooth Flush Walkable Ramp Core aligned cleanly with bottom & top slabs */}
      <mesh
        position={[0, rampCenterY, rampCenterZ]}
        rotation={[angle, 0, 0]}
        material={MAT_STAIR_TREAD}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width - 0.04, rampThickness, rampLen + 0.08]} />
      </mesh>

      {/* Architectural Dark Steel Side Stringer Beams */}
      {[-width / 2 + 0.06, width / 2 - 0.06].map((sx, idx) => (
        <mesh
          key={`stringer-${idx}`}
          position={[sx, totalRise / 2 - 0.04, 0]}
          rotation={[angle, 0, 0]}
          material={MAT_METAL_DARK}
          castShadow
        >
          <boxGeometry args={[0.12, 0.32, rampLen + 0.3]} />
        </mesh>
      ))}

      {/* Visual Steps: Slate Risers + Granite Treads (non-colliding for silk-smooth traversal) */}
      {Array.from({ length: stepCount }).map((_, i) => {
        const syTop = (i + 1) * stepRise;
        const sz = totalRun / 2 - (i + 0.5) * stepRun;
        return (
          <group key={`step-${i}`}>
            <mesh
              position={[0, syTop - stepRise * 0.52, sz]}
              material={MAT_STAIR_TREAD}
              userData={{ noCollide: true }}
              receiveShadow
            >
              <boxGeometry args={[width - 0.14, stepRise * 0.92, stepRun + 0.02]} />
            </mesh>
            <mesh
              position={[0, syTop - 0.025, sz]}
              material={MAT_FLOOR_GRANITE}
              userData={{ noCollide: true }}
              receiveShadow
            >
              <boxGeometry args={[width - 0.1, 0.05, stepRun + 0.05]} />
            </mesh>
          </group>
        );
      })}

      {/* Twin Sloped Steel Handrails with Mid Rail & Newel Posts */}
      {[-width / 2 + 0.07, width / 2 - 0.07].map((rx, idx) => (
        <group key={`rail-${idx}`} position={[rx, 0, 0]}>
          <mesh
            position={[0, totalRise / 2 + railHeight, 0]}
            rotation={[angle, 0, 0]}
            material={MAT_METAL_STEEL}
          >
            <boxGeometry args={[0.06, 0.06, rampLen + 0.12]} />
          </mesh>
          <mesh
            position={[0, totalRise / 2 + railHeight * 0.52, 0]}
            rotation={[angle, 0, 0]}
            material={MAT_METAL_DARK}
          >
            <boxGeometry args={[0.035, 0.035, rampLen + 0.06]} />
          </mesh>
          {[0, 0.5, 1].map((t, pi) => (
            <mesh
              key={`post-${pi}`}
              position={[
                0,
                t * totalRise + railHeight / 2,
                totalRun / 2 - t * totalRun,
              ]}
              material={MAT_METAL_DARK}
            >
              <boxGeometry args={[0.06, railHeight, 0.06]} />
            </mesh>
          ))}
        </group>
      ))}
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
  const railH = 1.02;
  const hw = width / 2;
  const hl = length / 2;

  const renderSpan = (
    key: string,
    pos: [number, number, number],
    spanX: number,
    spanZ: number
  ) => (
    <group key={key} position={pos}>
      <mesh position={[0, railH, 0]} material={MAT_METAL_STEEL}>
        <boxGeometry args={[spanX, 0.06, spanZ]} />
      </mesh>
      <mesh position={[0, railH * 0.55, 0]} material={MAT_METAL_DARK}>
        <boxGeometry args={[spanX, 0.04, spanZ]} />
      </mesh>
    </group>
  );

  return (
    <group position={position}>
      {renderSpan('west-rail', [-hw, 0, 0], 0.06, length)}
      {renderSpan('east-rail', [hw, 0, 0], 0.06, length)}
      {openEnd !== 'north' && renderSpan('north-rail', [0, 0, -hl], width, 0.06)}
      {openEnd !== 'south' && renderSpan('south-rail', [0, 0, hl], width, 0.06)}
      {[
        [-hw, -hl],
        [hw, -hl],
        [-hw, hl],
        [hw, hl],
      ].map(([px, pz], idx) => (
        <mesh
          key={`corner-post-${idx}`}
          position={[px, railH / 2, pz]}
          material={MAT_METAL_DARK}
        >
          <boxGeometry args={[0.08, railH, 0.08]} />
        </mesh>
      ))}
    </group>
  );
};

export const ClassroomSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Teacher Desk */}
    <mesh position={[0, 0.42, -3.2]} material={MAT_DESK_WOOD} castShadow receiveShadow>
      <boxGeometry args={[2.2, 0.84, 0.9]} />
    </mesh>
    {/* Chalkboard */}
    <mesh position={[0, 1.85, -4.4]} material={MAT_CHALKBOARD}>
      <boxGeometry args={[4.4, 1.5, 0.08]} />
    </mesh>
    {/* Student Desk Rows */}
    {[-1.1, 0.8, 2.7].map((rz, ri) => (
      <group key={`row-${ri}`} position={[0, 0, rz]}>
        {[-1.6, 1.6].map((rx, ci) => (
          <mesh
            key={`desk-${ci}`}
            position={[rx, 0.38, 0]}
            material={MAT_DESK_WOOD}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[2.2, 0.76, 0.7]} />
          </mesh>
        ))}
      </group>
    ))}
    {/* Ceiling LED Panel */}
    <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[2.6, 0.06, 1.2]} />
    </mesh>
  </group>
);

export const ComputerLabSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {[-2.2, 1.6].map((rz, ri) => (
      <group key={`labrow-${ri}`} position={[0, 0, rz]}>
        <mesh position={[0, 0.4, 0]} material={MAT_METAL_DARK} castShadow receiveShadow>
          <boxGeometry args={[6.4, 0.8, 1.1]} />
        </mesh>
        {[-2.2, -0.75, 0.75, 2.2].map((mx, mi) => (
          <mesh key={`mon-${mi}`} position={[mx, 1.05, 0]} material={MAT_SCREEN_GLOW}>
            <boxGeometry args={[0.7, 0.45, 0.08]} />
          </mesh>
        ))}
      </group>
    ))}
    <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[3.4, 0.06, 0.9]} />
    </mesh>
  </group>
);

export const LibraryBaySet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {[-3.2, 0, 3.2].map((bx, i) => (
      <mesh key={`shelf-${i}`} position={[bx, 1.15, -2.5]} material={MAT_DESK_WOOD} castShadow receiveShadow>
        <boxGeometry args={[0.6, 2.3, 4.2]} />
      </mesh>
    ))}
    {[-2.2, 2.2].map((tx, i) => (
      <mesh key={`rtable-${i}`} position={[tx, 0.4, 2.5]} material={MAT_FLOOR_TILE} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.8, 1.2]} />
      </mesh>
    ))}
    <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[3.2, 0.06, 1.0]} />
    </mesh>
  </group>
);

export const DiningTableSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.42, 0]} material={MAT_FLOOR_TILE} castShadow receiveShadow>
      <boxGeometry args={[2.2, 0.84, 1.2]} />
    </mesh>
    {[-0.85, 0.85].map((bz, i) => (
      <mesh key={`bench-${i}`} position={[0, 0.24, bz]} material={MAT_METAL_STEEL} castShadow>
        <boxGeometry args={[2.0, 0.48, 0.36]} />
      </mesh>
    ))}
  </group>
);

export const HostelRoomSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[-1.4, 0.28, 0]} material={MAT_METAL_DARK} castShadow receiveShadow>
      <boxGeometry args={[1.1, 0.56, 2.2]} />
    </mesh>
    <mesh position={[-1.4, 0.6, 0]} material={MAT_BED_SHEET}>
      <boxGeometry args={[1.0, 0.12, 2.05]} />
    </mesh>
    <mesh position={[1.3, 0.38, -0.5]} material={MAT_DESK_WOOD} castShadow>
      <boxGeometry args={[1.1, 0.76, 0.7]} />
    </mesh>
  </group>
);

export const LoungeFurnitureSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Sofa */}
    <mesh position={[0, 0.32, -1.6]} material={MAT_SOFA_FABRIC} castShadow receiveShadow>
      <boxGeometry args={[3.4, 0.64, 1.1]} />
    </mesh>
    <mesh position={[0, 0.72, -2.02]} material={MAT_SOFA_FABRIC} castShadow>
      <boxGeometry args={[3.4, 0.55, 0.28]} />
    </mesh>
    {/* Coffee Table */}
    <mesh position={[0, 0.25, 0]} material={MAT_DESK_WOOD} castShadow receiveShadow>
      <boxGeometry args={[2.0, 0.5, 1.1]} />
    </mesh>
    {/* Ceiling LED */}
    <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[2.8, 0.06, 0.8]} />
    </mesh>
  </group>
);

export const ConferenceTableSet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.42, 0]} material={MAT_DESK_WOOD} castShadow receiveShadow>
      <boxGeometry args={[4.8, 0.84, 1.8]} />
    </mesh>
    {[-1.5, 0, 1.5].map((cx, i) => (
      <React.Fragment key={`conf-ch-${i}`}>
        <mesh position={[cx, 0.28, -1.25]} material={MAT_METAL_DARK} castShadow>
          <boxGeometry args={[0.6, 0.56, 0.55]} />
        </mesh>
        <mesh position={[cx, 0.28, 1.25]} material={MAT_METAL_DARK} castShadow>
          <boxGeometry args={[0.6, 0.56, 0.55]} />
        </mesh>
      </React.Fragment>
    ))}
    <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
      <boxGeometry args={[3.8, 0.06, 1.0]} />
    </mesh>
  </group>
);

export const WorkshopMachinerySet: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Heavy Lathe / Engineering Workbench */}
    <mesh position={[0, 0.55, -1.4]} material={MAT_METAL_STEEL} castShadow receiveShadow>
      <boxGeometry args={[4.4, 1.1, 1.2]} />
    </mesh>
    <mesh position={[-1.4, 1.45, -1.4]} material={MAT_METAL_DARK} castShadow>
      <boxGeometry args={[1.1, 0.7, 0.85]} />
    </mesh>
    <mesh position={[1.2, 1.38, -1.4]} material={MAT_SAFETY_YELLOW} castShadow>
      <boxGeometry args={[1.2, 0.55, 0.7]} />
    </mesh>
    {/* Drafting / Assembly Table */}
    <mesh position={[0, 0.45, 1.4]} material={MAT_DESK_WOOD} castShadow receiveShadow>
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
        <mesh position={[0, 0.14, 0]} material={MAT_METAL_DARK} castShadow>
          <boxGeometry args={[0.9, 0.28, 2.0]} />
        </mesh>
        <mesh position={[0, 0.8, -0.85]} material={MAT_METAL_STEEL} castShadow>
          <boxGeometry args={[0.9, 1.1, 0.2]} />
        </mesh>
      </group>
    ))}
    {/* Weight Bench & Dumbbell Rack */}
    <mesh position={[0, 0.25, 1.3]} material={MAT_SOFA_FABRIC} castShadow>
      <boxGeometry args={[1.6, 0.5, 0.65]} />
    </mesh>
    <mesh position={[2.2, 0.48, 1.3]} material={MAT_METAL_DARK} castShadow>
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
    <mesh position={[0, 0.55, 0]} material={MAT_METAL_STEEL} castShadow receiveShadow>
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
    <mesh position={[0, 0.95, 0]} material={MAT_METAL_STEEL} castShadow receiveShadow>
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
    <mesh position={[0, 1.1, 0]} material={MAT_METAL_DARK} castShadow receiveShadow>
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
