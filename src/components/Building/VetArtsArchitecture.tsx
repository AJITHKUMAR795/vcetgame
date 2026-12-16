'use client';

import React from 'react';
import * as THREE from 'three';
import {
  ClassroomSet,
  ComputerLabSet,
  ConferenceTableSet,
  FloorSlab,
  LibraryBaySet,
  LockerBankSet,
  LoungeFurnitureSet,
  MAT_CEILING_LED,
  MAT_COMBAT_GLASS,
  MAT_DESK_WOOD,
  MAT_FLOOR_GRANITE,
  MAT_FLOOR_TILE,
  MAT_INTERIOR_WALL,
  MAT_SOFA_FABRIC,
  StairwellGuardrail,
  WalkableStaircase,
  WallWithDoorway,
  WindowedWall,
} from './InteriorKit';

interface VetArtsArchitectureProps {
  wallWhiteMat: THREE.Material;
  windowMaterial: THREE.Material;
  blueRoofMaterial: THREE.Material;
  solarMaterial: THREE.Material;
  isNight: boolean;
}

/**
 * VET Institute of Arts & Science (75m x 35m at [27, 0, -80]).
 * Features 3 full walkable floors with high ceilings, twin dog-leg staircases,
 * crisp white architectural pilasters (red/terracotta accent stays exclusive to Main Block),
 * real shoot-through WindowedWall combat bays on all 3 floors, clean pitched blue roof,
 * and Main-Block-style portico entrances facing West (-X) and South (+Z).
 */
export const VetArtsArchitecture: React.FC<VetArtsArchitectureProps> = ({
  wallWhiteMat,
  blueRoofMaterial,
  solarMaterial,
  isNight,
}) => {
  const W = 75;
  const L = 35;
  const H = 12;
  const floorH = 3.65; // Ground (0.16) -> Floor 1 (3.81) -> Floor 2 (7.46) -> Ceiling (11.6)
  const walkH = 11.6;
  const wallT = 0.45;

  return (
    <group>
      {/* ===================== 1. GROUND FLOOR & WINDOWED PERIMETER WALLS (0..11.6m) ===================== */}
      <FloorSlab
        width={W - 0.2}
        length={L - 0.2}
        y={0.08}
        thickness={0.16}
        material={MAT_FLOOR_GRANITE}
      />

      {/* South Wall (+Z facing Main Block — real cut-out shoot-through windows across all 3 floors) */}
      <WindowedWall
        position={[0, 0, L / 2 - wallT / 2]}
        length={W}
        floors={3}
        floorHeight={floorH}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.45}
        windowCenters={[-30, -24, -12, 12, 26, 32]}
        bayWidth={4.2}
        material={wallWhiteMat}
      />
      {/* North Wall (-Z facing Girls Hostel) */}
      <WindowedWall
        position={[0, 0, -(L / 2 - wallT / 2)]}
        length={W}
        floors={3}
        floorHeight={floorH}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.2}
        doorHeight={3.45}
        windowCenters={[-30, -24, -12, -6, 6, 12, 26, 32]}
        bayWidth={4.2}
        material={wallWhiteMat}
      />
      {/* West Wall (-X primary Main-Block-style glass atrium entrance) */}
      <WindowedWall
        position={[-(W / 2 - wallT / 2), 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        floors={3}
        floorHeight={floorH}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.45}
        windowCenters={[-11, 11]}
        bayWidth={4.2}
        material={wallWhiteMat}
      />
      {/* East Wall (+X) */}
      <WindowedWall
        position={[W / 2 - wallT / 2, 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        floors={3}
        floorHeight={floorH}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.0}
        doorHeight={3.45}
        windowCenters={[-11, 11]}
        bayWidth={4.2}
        material={wallWhiteMat}
      />

      {/* ===================== 2. UPPER FLOOR SLABS & ROOF CEILING ===================== */}
      <FloorSlab
        width={W - 0.5}
        length={L - 0.5}
        y={3.69}
        thickness={0.24}
        material={MAT_FLOOR_TILE}
        opening={{ x: 12.0, z: 0, w: 3.6, l: 7.4 }}
      />
      <FloorSlab
        width={W - 0.5}
        length={L - 0.5}
        y={7.34}
        thickness={0.24}
        material={MAT_FLOOR_TILE}
        opening={{ x: 16.2, z: 0, w: 3.6, l: 7.4 }}
      />
      <FloorSlab
        width={W}
        length={L}
        y={11.8}
        thickness={0.4}
        material={MAT_INTERIOR_WALL}
      />

      {/* ===================== 3. TWIN DOG-LEG GRAND STAIRCASES ===================== */}
      <WalkableStaircase
        position={[12.0, 0.16, 0]}
        width={3.2}
        totalRise={floorH}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[12.0, 3.81, 0]}
        width={3.64}
        length={7.44}
        openEnd="north"
      />
      <WalkableStaircase
        position={[16.2, 3.81, 0]}
        rotationY={Math.PI}
        width={3.2}
        totalRise={floorH}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[16.2, 7.46, 0]}
        width={3.64}
        length={7.44}
        openEnd="south"
      />

      {/* ===================== 4. HIGH-DETAIL 3-FLOOR INTERIOR ENVIRONMENT ===================== */}
      {/* West Main Reception Atrium Lobby (Ground Floor) */}
      <group position={[-28, 0.16, 0]}>
        <mesh position={[0, 0.55, 0]} material={MAT_DESK_WOOD} castShadow receiveShadow>
          <boxGeometry args={[1.2, 1.1, 6.4]} />
        </mesh>
        <mesh position={[0, 1.12, 0]} material={MAT_FLOOR_TILE}>
          <boxGeometry args={[1.35, 0.08, 6.6]} />
        </mesh>
        {[-9, 9].map((bz, bi) => (
          <mesh key={`arts-sofa-${bi}`} position={[1.5, 0.3, bz]} material={MAT_SOFA_FABRIC} castShadow>
            <boxGeometry args={[1.2, 0.6, 3.6]} />
          </mesh>
        ))}
        <mesh position={[0, 3.4, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
          <boxGeometry args={[1.4, 0.06, 8.2]} />
        </mesh>
      </group>

      {/* Structural Atrium Columns along Central Gallery */}
      {[-2, 6].map((cx, ci) =>
        [-7.5, 7.5].map((cz, ri) => (
          <mesh
            key={`arts-col-${ci}-${ri}`}
            position={[cx, walkH / 2, cz]}
            material={MAT_INTERIOR_WALL}
            castShadow
          >
            <boxGeometry args={[0.65, walkH, 0.65]} />
          </mesh>
        ))
      )}

      {/* Ground Floor Classrooms, Seminar Room & Labs */}
      <ClassroomSet position={[-12, 0.16, -10]} />
      <ClassroomSet position={[-12, 0.16, 10]} rotationY={Math.PI} />
      <ConferenceTableSet position={[-3, 0.16, 0]} />
      <ComputerLabSet position={[28, 0.16, -8]} />
      <ClassroomSet position={[28, 0.16, 8]} rotationY={Math.PI} />
      <LockerBankSet position={[-18.3, 0.16, -8]} rotationY={-Math.PI / 2} />

      {/* Floor 1 (y = 3.81) Digital Computing Center, Library & Faculty Lounge */}
      <ComputerLabSet position={[-26, 3.81, -8]} />
      <LibraryBaySet position={[-26, 3.81, 8]} rotationY={Math.PI} />
      <ClassroomSet position={[-8, 3.81, -10]} />
      <LoungeFurnitureSet position={[-8, 3.81, 10]} />
      <ComputerLabSet position={[28, 3.81, -8]} />
      <ConferenceTableSet position={[28, 3.81, 8]} />
      <LockerBankSet position={[20.3, 3.81, 8]} rotationY={Math.PI / 2} />

      {/* Floor 2 (y = 7.46) Upper Lecture Halls, AI Lab & Study Lounge */}
      <ClassroomSet position={[-26, 7.46, -10]} />
      <ComputerLabSet position={[-26, 7.46, 8]} />
      <LibraryBaySet position={[-8, 7.46, -9]} />
      <ClassroomSet position={[-8, 7.46, 10]} rotationY={Math.PI} />
      <ComputerLabSet position={[28, 7.46, -8]} />
      <LoungeFurnitureSet position={[28, 7.46, 8]} />
      <LockerBankSet position={[-18.3, 7.46, 8]} rotationY={-Math.PI / 2} />

      {/* Interior Partition Walls with Open Corridor Doors on All 3 Floors */}
      {[0, 3.81, 7.46].map((fy, fi) => {
        const partH = fi === 2 ? 4.14 : 3.56;
        return (
          <React.Fragment key={`arts-part-${fi}`}>
            <WallWithDoorway
              position={[-19, fy, 0]}
              rotationY={Math.PI / 2}
              length={L - 1.2}
              height={partH}
              thickness={0.28}
              doorWidth={5.0}
              doorHeight={3.0}
              material={MAT_INTERIOR_WALL}
            />
            <WallWithDoorway
              position={[21, fy, 0]}
              rotationY={Math.PI / 2}
              length={L - 1.2}
              height={partH}
              thickness={0.28}
              doorWidth={5.0}
              doorHeight={3.0}
              material={MAT_INTERIOR_WALL}
            />
          </React.Fragment>
        );
      })}

      {/* ===================== 5. CLEAN WHITE/BLUE EXTERIOR (NO RED PAINT, NO SEMI-CIRCLES) ===================== */}
      {/* Crisp Architectural Floor Belt Bands (Exterior perimeter strips only - keeps interior slabs & stairwells clear) */}
      {[3.69, 7.34, 11.7].map((by, bi) => (
        <group key={`arts-belt-${bi}`}>
          <mesh position={[0, by, L / 2 + 0.09]} material={MAT_FLOOR_GRANITE} userData={{ noCollide: true }}>
            <boxGeometry args={[W + 0.32, 0.24, 0.18]} />
          </mesh>
          <mesh position={[0, by, -L / 2 - 0.09]} material={MAT_FLOOR_GRANITE} userData={{ noCollide: true }}>
            <boxGeometry args={[W + 0.32, 0.24, 0.18]} />
          </mesh>
          <mesh position={[-W / 2 - 0.09, by, 0]} material={MAT_FLOOR_GRANITE} userData={{ noCollide: true }}>
            <boxGeometry args={[0.18, 0.24, L + 0.32]} />
          </mesh>
          <mesh position={[W / 2 + 0.09, by, 0]} material={MAT_FLOOR_GRANITE} userData={{ noCollide: true }}>
            <boxGeometry args={[0.18, 0.24, L + 0.32]} />
          </mesh>
        </group>
      ))}

      {/* Subtle Central Atrium Gallery LED Strips (clear of stairwell openings at x=12.0 & x=16.2) */}
      {[3.55, 7.2, 11.55].map((ly, li) => (
        <group key={`arts-atrium-led-${li}`}>
          <mesh position={[-8, ly, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[5.5, 0.05, 0.45]} />
          </mesh>
          <mesh position={[2, ly, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[5.5, 0.05, 0.45]} />
          </mesh>
        </group>
      ))}

      {/* Standing-Seam Pitched Blue Roof & Solar Array */}
      <group position={[0, H + 0.9, 0]}>
        <mesh castShadow receiveShadow material={blueRoofMaterial}>
          <boxGeometry args={[W + 2.2, 1.8, L + 2.2]} />
        </mesh>
        <mesh position={[0, 1.2, 0]} castShadow material={blueRoofMaterial}>
          <boxGeometry args={[W - 6, 0.9, L - 6]} />
        </mesh>
        {[-32, -22, -12, 0, 12, 22, 32].map((rx, idx) => (
          <mesh key={`arts-ridge-${idx}`} position={[rx, 1.0, 0]} userData={{ noCollide: true }}>
            <boxGeometry args={[0.28, 0.35, L + 2.2]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        ))}
        <mesh position={[0, 1.72, 0]}>
          <boxGeometry args={[W - 14, 0.18, L - 12]} />
          <primitive object={solarMaterial} attach="material" />
        </mesh>
      </group>

      {/* ===================== 6. MAIN-BLOCK-STYLE PORTICO ENTRANCES ===================== */}
      {/* Primary West Entrance Portico (-X facing North Spine Road) */}
      <group position={[-(W / 2 + 3.8), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 5.9, -3.5]} material={MAT_COMBAT_GLASS} userData={{ noCollide: true }}>
          <boxGeometry args={[14, 4.6, 0.2]} />
        </mesh>
        {[-4.8, 4.8].map((gx, gi) => (
          <mesh key={`arts-w-side-${gi}`} position={[gx, 1.8, -3.5]} material={MAT_COMBAT_GLASS} userData={{ noCollide: true }}>
            <boxGeometry args={[4.4, 3.6, 0.15]} />
          </mesh>
        ))}
        {[-2.9, 2.9].map((dx, di) => (
          <mesh key={`arts-w-door-${di}`} position={[dx, 1.7, -3.2]} userData={{ noCollide: true }}>
            <boxGeometry args={[1.6, 3.4, 0.1]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.65} roughness={0.1} />
          </mesh>
        ))}
        <mesh position={[0, 5.2, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[18, 0.9, 7.5]} />
        </mesh>
        <mesh position={[0, 6.1, 3.7]}>
          <boxGeometry args={[16, 1.1, 0.2]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        {[-7, -2.5, 2.5, 7].map((colX, i) => (
          <mesh key={`arts-w-col-${i}`} position={[colX, 2.6, 3.2]} castShadow material={wallWhiteMat}>
            <cylinderGeometry args={[0.38, 0.42, 5.2, 16]} />
          </mesh>
        ))}
        <mesh position={[0, 0.15, 2.4]} receiveShadow>
          <boxGeometry args={[16, 0.3, 5.4]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.38, 1.4]} receiveShadow>
          <boxGeometry args={[15.5, 0.25, 3.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        {isNight && (
          <pointLight position={[0, 4.2, 2.5]} intensity={22} distance={24} color="#fef08a" decay={2} />
        )}
      </group>

      {/* Secondary South Entrance Portico (+Z facing VCET Main Block) */}
      <group position={[0, 0, L / 2 + 3.8]}>
        <mesh position={[0, 5.4, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[16, 1.0, 7.5]} />
        </mesh>
        <mesh position={[0, 6.4, 3.6]}>
          <boxGeometry args={[15, 1.3, 0.3]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        {[-6, -2, 2, 6].map((colX, i) => (
          <mesh key={`arts-s-col-${i}`} position={[colX, 2.7, 3.2]} castShadow material={wallWhiteMat}>
            <cylinderGeometry args={[0.42, 0.48, 5.4, 16]} />
          </mesh>
        ))}
        <mesh position={[0, 0.15, 2.4]} receiveShadow>
          <boxGeometry args={[14, 0.3, 5.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.36, 1.5]} receiveShadow>
          <boxGeometry args={[13.6, 0.22, 4.2]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
        </mesh>
        <mesh position={[-3.3, 2.1, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[1.2, 4.2, 0.3]} />
        </mesh>
        <mesh position={[3.3, 2.1, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[1.2, 4.2, 0.3]} />
        </mesh>
        <mesh position={[0, 3.85, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[7.8, 0.8, 0.3]} />
        </mesh>
        {isNight && (
          <pointLight position={[0, 4.4, 2.5]} intensity={24} distance={25} color="#fed7aa" decay={2} />
        )}
      </group>
    </group>
  );
};
