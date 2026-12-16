'use client';

import React from 'react';
import * as THREE from 'three';
import {
  ClassroomSet,
  ComputerLabSet,
  FloorSlab,
  LibraryBaySet,
  LoungeFurnitureSet,
  MAT_CEILING_LED,
  MAT_DESK_WOOD,
  MAT_FLOOR_GRANITE,
  MAT_FLOOR_TILE,
  MAT_INTERIOR_WALL,
  MAT_SOFA_FABRIC,
  StairwellGuardrail,
  WalkableStaircase,
  WallWithDoorway,
} from './InteriorKit';

interface VetArtsArchitectureProps {
  wallWhiteMat: THREE.Material;
  wallTerracottaMat: THREE.Material;
  windowMaterial: THREE.Material;
  blueRoofMaterial: THREE.Material;
  solarMaterial: THREE.Material;
  isNight: boolean;
}

/**
 * VET Institute of Arts & Science (75m x 35m at [27, 0, -80]).
 * Features 3 full walkable floors with high ceilings, twin dog-leg staircases,
 * institutional terracotta-and-white exterior matching VCET Main Block, clean pitched
 * blue standing-seam roof (zero barrel semi-circles), and Main-Block-style portico
 * entrances facing West (-X) and South (+Z).
 */
export const VetArtsArchitecture: React.FC<VetArtsArchitectureProps> = ({
  wallWhiteMat,
  wallTerracottaMat,
  windowMaterial,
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
      {/* ===================== 1. GROUND FLOOR & PERIMETER WALLS (0..11.6m) ===================== */}
      <FloorSlab
        width={W - 0.2}
        length={L - 0.2}
        y={0.08}
        thickness={0.16}
        material={MAT_FLOOR_GRANITE}
      />

      {/* Outer Perimeter Walls with Wide Open Portico Entrances */}
      {/* South Wall (+Z facing Main Block) */}
      <WallWithDoorway
        position={[0, 0, L / 2 - wallT / 2]}
        length={W}
        height={walkH}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.45}
        material={wallWhiteMat}
      />
      {/* North Wall (-Z facing Girls Hostel) */}
      <WallWithDoorway
        position={[0, 0, -(L / 2 - wallT / 2)]}
        length={W}
        height={walkH}
        thickness={wallT}
        doorWidth={5.2}
        doorHeight={3.45}
        material={wallWhiteMat}
      />
      {/* West Wall (-X primary Main-Block-style entrance facing North Spine Road) */}
      <WallWithDoorway
        position={[-(W / 2 - wallT / 2), 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        height={walkH}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.45}
        material={wallWhiteMat}
      />
      {/* East Wall (+X) */}
      <WallWithDoorway
        position={[W / 2 - wallT / 2, 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        height={walkH}
        thickness={wallT}
        doorWidth={5.0}
        doorHeight={3.45}
        material={wallWhiteMat}
      />

      {/* ===================== 2. UPPER FLOOR SLABS & ROOF CEILING ===================== */}
      {/* Floor 1 (y = 3.69 -> top 3.81) with Flight 1 Stairwell Cutout */}
      <FloorSlab
        width={W - 0.5}
        length={L - 0.5}
        y={3.69}
        thickness={0.24}
        material={MAT_FLOOR_TILE}
        opening={{ x: 12.0, z: 0, w: 3.6, l: 7.4 }}
      />
      {/* Floor 2 (y = 7.34 -> top 7.46) with Flight 2 Stairwell Cutout */}
      <FloorSlab
        width={W - 0.5}
        length={L - 0.5}
        y={7.34}
        thickness={0.24}
        material={MAT_FLOOR_TILE}
        opening={{ x: 16.2, z: 0, w: 3.6, l: 7.4 }}
      />
      {/* Top Ceiling Slab (y = 11.6..12.0) leaving generous ~4.1m ceiling on Floor 2 */}
      <FloorSlab
        width={W}
        length={L}
        y={11.8}
        thickness={0.4}
        material={MAT_INTERIOR_WALL}
      />

      {/* ===================== 3. TWIN DOG-LEG GRAND STAIRCASES (ZERO HEADROOM CLASH) ===================== */}
      {/* Flight 1: Ground (0.16) -> Floor 1 (3.81) */}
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

      {/* Flight 2: Floor 1 (3.81) -> Floor 2 (7.46) */}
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
        <mesh position={[0, 3.35, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
          <boxGeometry args={[1.4, 0.06, 8.2]} />
        </mesh>
      </group>

      {/* Full-Height Structural Atrium Columns along Central Gallery */}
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

      {/* Ground Floor Classrooms & Labs */}
      <ClassroomSet position={[-12, 0.16, -10]} />
      <ClassroomSet position={[-12, 0.16, 10]} rotationY={Math.PI} />
      <ComputerLabSet position={[28, 0.16, -8]} />
      <ClassroomSet position={[28, 0.16, 8]} rotationY={Math.PI} />

      {/* Floor 1 (y = 3.81) Digital Computing Center, Library & Classrooms */}
      <ComputerLabSet position={[-26, 3.81, -8]} />
      <LibraryBaySet position={[-26, 3.81, 8]} rotationY={Math.PI} />
      <ClassroomSet position={[-8, 3.81, -10]} />
      <LoungeFurnitureSet position={[-8, 3.81, 10]} />
      <ComputerLabSet position={[28, 3.81, -8]} />
      <LoungeFurnitureSet position={[28, 3.81, 8]} />

      {/* Floor 2 (y = 7.46) Upper Lecture Halls, AI Lab & Study Lounge */}
      <ClassroomSet position={[-26, 7.46, -10]} />
      <ComputerLabSet position={[-26, 7.46, 8]} />
      <LibraryBaySet position={[-8, 7.46, -9]} />
      <ClassroomSet position={[-8, 7.46, 10]} rotationY={Math.PI} />
      <ComputerLabSet position={[28, 7.46, -8]} />
      <ClassroomSet position={[28, 7.46, 8]} rotationY={Math.PI} />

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

      {/* ===================== 5. INSTITUTIONAL EXTERIOR (NO SEMI-CIRCLES!) ===================== */}
      {/* Terracotta Vertical Accent Piers matching Main Block */}
      {[-30, -20, -10, 10, 20, 30].map((xOff, i) => (
        <React.Fragment key={`arts-pier-${i}`}>
          <mesh position={[xOff, H / 2, L / 2 + 0.16]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[2.6, H - 0.6, 0.34]} />
          </mesh>
          <mesh position={[xOff, H / 2, -(L / 2 + 0.16)]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[2.6, H - 0.6, 0.34]} />
          </mesh>
        </React.Fragment>
      ))}
      {[-11, 11].map((zOff, i) => (
        <React.Fragment key={`arts-side-pier-${i}`}>
          <mesh position={[-(W / 2 + 0.16), H / 2, zOff]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[0.34, H - 0.6, 2.6]} />
          </mesh>
          <mesh position={[W / 2 + 0.16, H / 2, zOff]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[0.34, H - 0.6, 2.6]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* 3-Story Glazed Ribbon Window Bands (Non-Colliding Exterior Detailing) */}
      {[1, 2].map((fl) => (
        <React.Fragment key={`arts-win-${fl}`}>
          <mesh position={[0, fl * 3.7 + 1.75, L / 2 + 0.1]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 5, 1.4, 0.16]} />
          </mesh>
          <mesh position={[0, fl * 3.7 + 1.75, -(L / 2 + 0.1)]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 5, 1.4, 0.16]} />
          </mesh>
          <mesh position={[-(W / 2 + 0.1), fl * 3.7 + 1.75, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.16, 1.4, L - 5]} />
          </mesh>
          <mesh position={[W / 2 + 0.1, fl * 3.7 + 1.75, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.16, 1.4, L - 5]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Architectural Pitched Light-Blue Standing-Seam Roof & Solar Array (No Semi-Circles) */}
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
      {/* Primary West Entrance Portico (-X facing North Spine Road — exact match to Main Block Front Entrance direction & design) */}
      <group position={[-(W / 2 + 3.8), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Upper Glass Atrium Transom above 3.45m Open Doorway */}
        <mesh position={[0, 5.9, -3.5]}>
          <boxGeometry args={[14, 4.6, 0.4]} />
          <primitive object={windowMaterial} attach="material" />
        </mesh>
        {/* Left & Right Glass Atrium Sidelights */}
        {[-4.8, 4.8].map((gx, gi) => (
          <mesh key={`arts-w-side-${gi}`} position={[gx, 1.8, -3.5]}>
            <boxGeometry args={[4.4, 3.6, 0.4]} />
            <primitive object={windowMaterial} attach="material" />
          </mesh>
        ))}
        {/* Parted Open Sliding Glass Doors (Non-Colliding) */}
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
        {/* Smooth Two-Tier Entrance Steps */}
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

      {/* Secondary South Entrance Portico (+Z facing VCET Main Block — matching Main Block Side Portico) */}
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
        {/* Open Arch Frame Leading Directly Inside South Wing */}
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
