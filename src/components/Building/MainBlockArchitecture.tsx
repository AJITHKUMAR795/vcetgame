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
  MAT_METAL_DARK,
  MAT_SOFA_FABRIC,
  StairwellGuardrail,
  WalkableStaircase,
  WallWithDoorway,
  WindowedWall,
  WorkshopMachinerySet,
} from './InteriorKit';

interface MainBlockArchitectureProps {
  wallWhiteMat: THREE.Material;
  wallTerracottaMat: THREE.Material;
  windowMaterial: THREE.Material;
  blueRoofMaterial: THREE.Material;
  solarMaterial: THREE.Material;
  isNight: boolean;
}

/**
 * VCET Main Block (Square Block): Preserves 100% of the exterior quadrangle,
 * terracotta piers, 6-floor window bands, blue standing-seam roofs, solar panels,
 * and front/side porticos while constructing 3 walkable interior floors, lobbies,
 * classrooms, computer labs, library, courtyard archways, and twin staircases.
 */
export const MainBlockArchitecture: React.FC<MainBlockArchitectureProps> = ({
  wallWhiteMat,
  wallTerracottaMat,
  windowMaterial,
  blueRoofMaterial,
  solarMaterial,
  isNight,
}) => {
  const H = 21;
  const W = 68;
  const L = 74;
  const cw = 28;
  const cl = 34;
  const wingEW = (W - cw) / 2; // 20m
  const wingNS = (L - cl) / 2; // 20m
  const walkH = 10.5; // Ground (0) + Floor 1 (3.5) + Floor 2 (7.0) -> Ceiling (10.5)
  const upperSolidH = H - walkH; // 10.5m..21m keeps exact upper exterior silhouette
  const wallT = 0.45;

  return (
    <group>
      {/* ===================== GROUND FLOOR & WALKABLE QUADRANGLE SHELL (0..10.5m) ===================== */}
      {/* Ground Floor Interior Slabs across all 4 wings (leaving courtyard center open) */}
      <group position={[0, 0, L / 2 - wingNS / 2]}>
        <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_GRANITE} />
      </group>
      <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
        <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_GRANITE} />
      </group>
      <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
        <FloorSlab width={wingEW - 0.2} length={cl + 0.6} y={0.08} thickness={0.16} material={MAT_FLOOR_GRANITE} />
      </group>
      <group position={[W / 2 - wingEW / 2, 0, 0]}>
        <FloorSlab width={wingEW - 0.2} length={cl + 0.6} y={0.08} thickness={0.16} material={MAT_FLOOR_GRANITE} />
      </group>

      {/* Outer Perimeter Walls (0..10.5m) with Doorways & Real Shoot-Through Combat Windows */}
      {/* Outer South Wall (Front Glass Atrium Entrance — bays aligned between terracotta piers) */}
      <WindowedWall
        position={[0, 0, L / 2 - wallT / 2]}
        length={W}
        floors={3}
        floorHeight={3.5}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.4}
        doorHeight={3.4}
        windowCenters={[-30, -22, -14, 14, 22, 30]}
        bayWidth={4.4}
        material={wallWhiteMat}
      />
      {/* Outer North Wall (Rear Courtyard / Arts Block Approach Entrance) */}
      <WindowedWall
        position={[0, 0, -(L / 2 - wallT / 2)]}
        length={W}
        floors={3}
        floorHeight={3.5}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={4.8}
        doorHeight={3.4}
        windowCenters={[-28, -20, -8, 8, 20, 28]}
        bayWidth={4.4}
        material={wallWhiteMat}
      />
      {/* Outer West Wall */}
      <WindowedWall
        position={[-(W / 2 - wallT / 2), 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        floors={3}
        floorHeight={3.5}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={4.6}
        doorHeight={3.4}
        windowCenters={[-28, -20, -12, 12, 20, 28]}
        bayWidth={4.4}
        material={wallWhiteMat}
      />
      {/* Outer East Wall (VELALAR Colonnaded Side Portico Entrance) */}
      <WindowedWall
        position={[W / 2 - wallT / 2, 0, 0]}
        rotationY={Math.PI / 2}
        length={L - wallT * 2}
        floors={3}
        floorHeight={3.5}
        totalHeight={walkH}
        thickness={wallT}
        doorWidth={5.4}
        doorHeight={3.4}
        windowCenters={[-28, -20, -12, 12, 20, 28]}
        bayWidth={4.4}
        material={wallWhiteMat}
      />

      {/* Inner Courtyard Walls (Ground Floor Archways + Upper Balcony Gallery Ports) */}
      {/* Inner South Courtyard Wall */}
      <WallWithDoorway
        position={[0, 0, cl / 2 + wallT / 2]}
        length={cw + wallT * 2}
        height={3.5}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.3}
        material={wallWhiteMat}
      />
      {/* Inner North Courtyard Wall */}
      <WallWithDoorway
        position={[0, 0, -(cl / 2 + wallT / 2)]}
        length={cw + wallT * 2}
        height={3.5}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.3}
        material={wallWhiteMat}
      />
      {/* Inner West Courtyard Wall */}
      <WallWithDoorway
        position={[-(cw / 2 + wallT / 2), 0, 0]}
        rotationY={Math.PI / 2}
        length={cl}
        height={3.5}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.3}
        material={wallWhiteMat}
      />
      {/* Inner East Courtyard Wall */}
      <WallWithDoorway
        position={[cw / 2 + wallT / 2, 0, 0]}
        rotationY={Math.PI / 2}
        length={cl}
        height={3.5}
        thickness={wallT}
        doorWidth={5.6}
        doorHeight={3.3}
        material={wallWhiteMat}
      />

      {/* Upper Courtyard Balcony Parapets (Floor 1 @ 3.5m & Floor 2 @ 7.0m overlook courtyard!) */}
      {[3.5, 7.0].map((fy, fi) => (
        <group key={`quad-parapet-${fi}`} position={[0, fy, 0]}>
          <mesh position={[0, 0.55, cl / 2 + 0.22]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[cw + 0.5, 1.1, 0.36]} />
          </mesh>
          <mesh position={[0, 0.55, -(cl / 2 + 0.22)]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[cw + 0.5, 1.1, 0.36]} />
          </mesh>
          <mesh position={[-(cw / 2 + 0.22), 0.55, 0]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[0.36, 1.1, cl]} />
          </mesh>
          <mesh position={[cw / 2 + 0.22, 0.55, 0]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[0.36, 1.1, cl]} />
          </mesh>
        </group>
      ))}

      {/* ===================== UPPER FLOOR SLABS & TWIN DOG-LEG STAIRCASES ===================== */}
      {[3.5, 7.0].map((fy, fi) => {
        // Side-by-side stairwell openings prevent vertical headroom clashes between Flight 1 and Flight 2
        const westOpening =
          fi === 0
            ? { x: -1.8, z: -10.5, w: 3.56, l: 7.4 }
            : { x: 2.0, z: -10.5, w: 3.56, l: 7.4 };
        const eastOpening =
          fi === 0
            ? { x: -2.0, z: 10.5, w: 3.56, l: 7.4 }
            : { x: 1.8, z: 10.5, w: 3.56, l: 7.4 };

        return (
          <group key={`main-floor-${fi}`}>
            {/* South & North Wing Slabs */}
            <group position={[0, 0, L / 2 - wingNS / 2]}>
              <FloorSlab width={W - 0.8} length={wingNS - 0.6} y={fy} thickness={0.24} material={MAT_FLOOR_TILE} />
            </group>
            <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
              <FloorSlab width={W - 0.8} length={wingNS - 0.6} y={fy} thickness={0.24} material={MAT_FLOOR_TILE} />
            </group>

            {/* West Wing Slab with Dedicated Offset Stairwell Opening */}
            <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
              <FloorSlab
                width={wingEW - 0.4}
                length={cl + 1.0}
                y={fy}
                thickness={0.24}
                material={MAT_FLOOR_TILE}
                opening={westOpening}
              />
            </group>

            {/* East Wing Slab with Dedicated Offset Stairwell Opening */}
            <group position={[W / 2 - wingEW / 2, 0, 0]}>
              <FloorSlab
                width={wingEW - 0.4}
                length={cl + 1.0}
                y={fy}
                thickness={0.24}
                material={MAT_FLOOR_TILE}
                opening={eastOpening}
              />
            </group>
          </group>
        );
      })}

      {/* West Wing Grand Twin-Flight Staircase (Ground 0.16 -> Floor 1 3.62 -> Floor 2 7.12) */}
      <WalkableStaircase
        position={[-25.8, 0.16, -10.5]}
        width={3.2}
        totalRise={3.46}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[-25.8, 3.62, -10.5]}
        width={3.6}
        length={7.4}
        openEnd="north"
      />
      <WalkableStaircase
        position={[-22.0, 3.62, -10.5]}
        rotationY={Math.PI}
        width={3.2}
        totalRise={3.5}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[-22.0, 7.12, -10.5]}
        width={3.6}
        length={7.4}
        openEnd="south"
      />

      {/* East Wing Grand Twin-Flight Staircase (Ground 0.16 -> Floor 1 3.62 -> Floor 2 7.12) */}
      <WalkableStaircase
        position={[22.0, 0.16, 10.5]}
        width={3.2}
        totalRise={3.46}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[22.0, 3.62, 10.5]}
        width={3.6}
        length={7.4}
        openEnd="north"
      />
      <WalkableStaircase
        position={[25.8, 3.62, 10.5]}
        rotationY={Math.PI}
        width={3.2}
        totalRise={3.5}
        totalRun={6.8}
        stepCount={16}
      />
      <StairwellGuardrail
        position={[25.8, 7.12, 10.5]}
        width={3.6}
        length={7.4}
        openEnd="south"
      />

      {/* ===================== REAL INTERIOR ENVIRONMENT & FURNITURE ===================== */}
      {/* Ground Floor South Lobby: Reception Desk, Pillars & Waiting Sofas */}
      <group position={[0, 0.16, 27]}>
        <mesh position={[0, 0.55, -2.5]} material={MAT_DESK_WOOD} castShadow receiveShadow>
          <boxGeometry args={[6.2, 1.1, 1.1]} />
        </mesh>
        <mesh position={[0, 1.12, -2.5]} material={MAT_FLOOR_TILE}>
          <boxGeometry args={[6.4, 0.08, 1.25]} />
        </mesh>
        {/* Structural Lobby Columns */}
        {[-12, -6, 6, 12].map((cx, ci) => (
          <mesh key={`lobby-col-${ci}`} position={[cx, 5.1, 0]} material={MAT_INTERIOR_WALL} castShadow>
            <boxGeometry args={[0.7, 10.2, 0.7]} />
          </mesh>
        ))}
        {/* Waiting Area Benches */}
        {[-8, 8].map((bx, bi) => (
          <mesh key={`wait-${bi}`} position={[bx, 0.3, 3.2]} material={MAT_SOFA_FABRIC} castShadow>
            <boxGeometry args={[3.2, 0.6, 1.0]} />
          </mesh>
        ))}
        <mesh position={[0, 3.3, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
          <boxGeometry args={[8, 0.06, 1.2]} />
        </mesh>
      </group>

      {/* Ground Floor North Wing: Central Library Shelves & Reading Tables */}
      <LibraryBaySet position={[-14, 0.16, -27]} />
      <LibraryBaySet position={[14, 0.16, -27]} />

      {/* Ground Floor West Wing: Classroom */}
      <ClassroomSet position={[-24, 0.16, 8]} rotationY={Math.PI / 2} />

      {/* Ground Floor East Wing: Admin Reception & Boardroom */}
      <group position={[24, 0.16, -8]}>
        <mesh position={[0, 0.45, 0]} material={MAT_METAL_DARK} castShadow receiveShadow>
          <boxGeometry args={[4.5, 0.9, 1.2]} />
        </mesh>
        <mesh position={[0, 3.3, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
          <boxGeometry args={[2.5, 0.06, 3.5]} />
        </mesh>
      </group>
      <ConferenceTableSet position={[24, 0.16, -27]} />
      <LockerBankSet position={[-20, 0.16, -18.5]} />
      <LockerBankSet position={[20, 0.16, 18.5]} rotationY={Math.PI} />

      {/* Floor 1 (3.62m) & Floor 2 (7.12m): CSE Labs, ECE Lab, Boardroom & Classrooms */}
      <ComputerLabSet position={[-14, 3.62, 27]} />
      <ClassroomSet position={[14, 3.62, 27]} />
      <ComputerLabSet position={[0, 3.62, -27]} />
      <WorkshopMachinerySet position={[-24, 3.62, 8]} rotationY={Math.PI / 2} />
      <LoungeFurnitureSet position={[24, 3.62, -6]} rotationY={-Math.PI / 2} />
      <ClassroomSet position={[-14, 7.12, 27]} />
      <ComputerLabSet position={[14, 7.12, -27]} />
      <ConferenceTableSet position={[0, 7.12, 27]} />
      <LibraryBaySet position={[-24, 7.12, 8]} rotationY={Math.PI / 2} />
      <LockerBankSet position={[20, 3.62, 18.5]} rotationY={Math.PI} />
      <LockerBankSet position={[-20, 7.12, -18.5]} />

      {/* Interior Partition Walls with Open Corridor Doors on Ground & Upper Floors */}
      {[0, 3.5, 7.0].map((fy, fi) => (
        <React.Fragment key={`main-part-${fi}`}>
          <WallWithDoorway
            position={[-14, fy, 27]}
            rotationY={Math.PI / 2}
            length={19}
            height={3.4}
            thickness={0.28}
            doorWidth={4.2}
            doorHeight={2.9}
            material={MAT_INTERIOR_WALL}
          />
          <WallWithDoorway
            position={[14, fy, 27]}
            rotationY={Math.PI / 2}
            length={19}
            height={3.4}
            thickness={0.28}
            doorWidth={4.2}
            doorHeight={2.9}
            material={MAT_INTERIOR_WALL}
          />
          <WallWithDoorway
            position={[-14, fy, -27]}
            rotationY={Math.PI / 2}
            length={19}
            height={3.4}
            thickness={0.28}
            doorWidth={4.2}
            doorHeight={2.9}
            material={MAT_INTERIOR_WALL}
          />
          <WallWithDoorway
            position={[14, fy, -27]}
            rotationY={Math.PI / 2}
            length={19}
            height={3.4}
            thickness={0.28}
            doorWidth={4.2}
            doorHeight={2.9}
            material={MAT_INTERIOR_WALL}
          />
        </React.Fragment>
      ))}

      {/* ===================== UPPER QUADRANGLE SHELL (10.5m..21m) — EXACT EXTERIOR PRESERVED ===================== */}
      <mesh position={[0, walkH + upperSolidH / 2, -(L / 2 - wingNS / 2)]} castShadow receiveShadow material={wallWhiteMat}>
        <boxGeometry args={[W, upperSolidH, wingNS]} />
      </mesh>
      <mesh position={[0, walkH + upperSolidH / 2, L / 2 - wingNS / 2]} castShadow receiveShadow material={wallWhiteMat}>
        <boxGeometry args={[W, upperSolidH, wingNS]} />
      </mesh>
      <mesh position={[-(W / 2 - wingEW / 2), walkH + upperSolidH / 2, 0]} castShadow receiveShadow material={wallWhiteMat}>
        <boxGeometry args={[wingEW, upperSolidH, cl]} />
      </mesh>
      <mesh position={[W / 2 - wingEW / 2, walkH + upperSolidH / 2, 0]} castShadow receiveShadow material={wallWhiteMat}>
        <boxGeometry args={[wingEW, upperSolidH, cl]} />
      </mesh>

      {/* Terracotta/Salmon Vertical Accent Piers on Front Facade */}
      {[-26, -18, -10, 10, 18, 26].map((xOff, i) => (
        <mesh key={`pier-${i}`} position={[xOff, H / 2, L / 2 + 0.2]} castShadow material={wallTerracottaMat}>
          <boxGeometry args={[3.2, H - 2, 0.4]} />
        </mesh>
      ))}

      {/* Exterior Ribbon Windows for Upper Solid Floors 3..5 (Floors 0..2 use open WindowedWall bays) */}
      {[3, 4, 5].map((fl) => (
        <React.Fragment key={`win-${fl}`}>
          <mesh position={[0, fl * 3.4, L / 2 + 0.1]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 6, 1.2, 0.2]} />
          </mesh>
          <mesh position={[0, fl * 3.4, -(L / 2 + 0.1)]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 6, 1.2, 0.2]} />
          </mesh>
          <mesh position={[-(W / 2 + 0.1), fl * 3.4, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.2, 1.2, cl - 4]} />
          </mesh>
          <mesh position={[W / 2 + 0.1, fl * 3.4, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.2, 1.2, cl - 4]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Signature Light-Blue Standing-Seam Pitched Roof on Front Wing */}
      <group position={[0, H + 1.8, L / 2 - wingNS / 2]}>
        <mesh castShadow material={blueRoofMaterial}>
          <boxGeometry args={[W + 2, 3.6, wingNS + 2]} />
        </mesh>
        {[-30, -20, -10, 0, 10, 20, 30].map((rx, idx) => (
          <mesh key={`ridge-${idx}`} position={[rx, 1.9, 0]}>
            <boxGeometry args={[0.3, 0.4, wingNS + 2]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        ))}
        <mesh position={[0, 2.0, 0]}>
          <boxGeometry args={[W - 12, 0.2, wingNS - 4]} />
          <primitive object={solarMaterial} attach="material" />
        </mesh>
      </group>

      {/* Pitched Blue Roof on West Wing */}
      <group position={[-(W / 2 - wingEW / 2), H + 1.2, 0]}>
        <mesh castShadow material={blueRoofMaterial}>
          <boxGeometry args={[wingEW + 1, 2.4, cl + 2]} />
        </mesh>
      </group>

      {/* 1. FRONT SOUTH ENTRANCE: Open Glass Atrium & 2-Step Staircase */}
      <group position={[0, 0, L / 2 + 3.8]}>
        {/* Upper Glass Transom above 3.5m Open Doorway */}
        <mesh position={[0, 5.9, -3.5]} material={MAT_COMBAT_GLASS} userData={{ noCollide: true }}>
          <boxGeometry args={[14, 4.6, 0.2]} />
        </mesh>
        {/* Left & Right Glass Atrium Sidelights flanking open doorway (Shoot-through tactical glass) */}
        {[-4.8, 4.8].map((gx, gi) => (
          <mesh key={`atrium-side-${gi}`} position={[gx, 1.8, -3.5]} material={MAT_COMBAT_GLASS} userData={{ noCollide: true }}>
            <boxGeometry args={[4.4, 3.6, 0.15]} />
          </mesh>
        ))}
        {/* Sliding Glass Doors (Parted Open, Non-Colliding) */}
        {[-2.9, 2.9].map((dx, di) => (
          <mesh key={`gdoor-${di}`} position={[dx, 1.7, -3.2]} userData={{ noCollide: true }}>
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
          <mesh key={`front-pcol-${i}`} position={[colX, 2.6, 3.2]} castShadow material={wallWhiteMat}>
            <cylinderGeometry args={[0.38, 0.42, 5.2, 16]} />
          </mesh>
        ))}
        {/* Two-tier Smooth Entrance Steps */}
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

      {/* 2. SOUTH SIDE ENTRANCE PORTICO: Iconic "VELALAR" Colonnaded Porch (Open Passage!) */}
      <group position={[W / 2 + 3.8, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 5.4, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[16, 1.0, 7.5]} />
        </mesh>
        <mesh position={[0, 6.4, 3.6]}>
          <boxGeometry args={[15, 1.3, 0.3]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        {[-6, -2, 2, 6].map((colX, i) => (
          <mesh key={`south-pcol-${i}`} position={[colX, 2.7, 3.2]} castShadow material={wallWhiteMat}>
            <cylinderGeometry args={[0.42, 0.48, 5.4, 16]} />
          </mesh>
        ))}
        {/* Two-tier Portico Steps */}
        <mesh position={[0, 0.15, 2.4]} receiveShadow>
          <boxGeometry args={[14, 0.3, 5.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.36, 1.5]} receiveShadow>
          <boxGeometry args={[13.6, 0.22, 4.2]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
        </mesh>
        {/* Open Arch Frame Leading Directly Inside East Wing */}
        <mesh position={[-3.2, 2.1, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[1.2, 4.2, 0.3]} />
        </mesh>
        <mesh position={[3.2, 2.1, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[1.2, 4.2, 0.3]} />
        </mesh>
        <mesh position={[0, 3.8, -3.5]} material={wallWhiteMat}>
          <boxGeometry args={[7.6, 0.8, 0.3]} />
        </mesh>
        {isNight && (
          <pointLight position={[0, 4.4, 2.5]} intensity={24} distance={25} color="#fed7aa" decay={2} />
        )}
      </group>

      {/* Courtyard Landscaped Garden with Grass */}
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cw, cl]} />
        <meshStandardMaterial color="#15803d" roughness={0.8} />
      </mesh>
    </group>
  );
};
