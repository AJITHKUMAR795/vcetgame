'use client';

import React from 'react';
import * as THREE from 'three';
import {
  DiningTableSet,
  EnterableBuildingShell,
  FloorSlab,
  HostelRoomSet,
  LibraryBaySet,
  LoungeFurnitureSet,
  MAT_CEILING_LED,
  MAT_DESK_WOOD,
  MAT_FLOOR_GRANITE,
  MAT_FLOOR_TILE,
  MAT_INTERIOR_WALL,
  MAT_METAL_STEEL,
  MAT_SOFA_FABRIC,
  StairwellGuardrail,
  WalkableStaircase,
  WallWithDoorway,
} from './InteriorKit';

interface GirlsHostelArchitectureProps {
  wallCreamMat: THREE.Material;
  wallWhiteMat: THREE.Material;
  wallTerracottaMat: THREE.Material;
  slateRoofMaterial: THREE.Material;
  windowMaterial: THREE.Material;
  isNight: boolean;
}

/**
 * VCET Girls Hostel Quadrangle (54m x 58m at [13, 0, -161]) + Eastern Dining Mess.
 * Preserves exact campus footprint while delivering 3 connected residential floors,
 * twin dog-leg West staircase + East express stair, courtyard balconies, architectural
 * facade piers, 4-story window ribbons, pitched roofs, solar heaters, and South Portico.
 */
export const GirlsHostelArchitecture: React.FC<GirlsHostelArchitectureProps> = ({
  wallCreamMat,
  wallWhiteMat,
  wallTerracottaMat,
  slateRoofMaterial,
  windowMaterial,
  isNight,
}) => {
  const H = 15;
  const W = 54;
  const L = 58;
  const cw = 22;
  const cl = 26;
  const wingEW = (W - cw) / 2; // 16m
  const wingNS = (L - cl) / 2; // 16m
  const walkH = 10.5; // Ground (0.16) + Floor 1 (3.62) + Floor 2 (7.12) -> Ceiling (10.5)
  const upperSolidH = H - walkH; // 4.5m upper residential facade
  const wallT = 0.45;

  return (
    <group>
      {/* ===================== 1. GROUND FLOOR QUADRANGLE SLABS ===================== */}
      <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
        <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
      </group>
      <group position={[0, 0, L / 2 - wingNS / 2]}>
        <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
      </group>
      <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
        <FloorSlab width={wingEW - 0.2} length={cl + 0.6} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
      </group>
      <group position={[W / 2 - wingEW / 2, 0, 0]}>
        <FloorSlab width={wingEW - 0.2} length={cl + 0.6} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
      </group>

      {/* ===================== 2. OUTER & COURTYARD WALLS WITH DOORWAYS ===================== */}
      <WallWithDoorway position={[0, 0, L / 2 - wallT / 2]} length={W} height={walkH} thickness={wallT} doorWidth={5.0} doorHeight={3.4} material={wallCreamMat} />
      <WallWithDoorway position={[0, 0, -(L / 2 - wallT / 2)]} length={W} height={walkH} thickness={wallT} doorWidth={4.8} doorHeight={3.4} material={wallCreamMat} />
      <WallWithDoorway position={[-(W / 2 - wallT / 2), 0, 0]} rotationY={Math.PI / 2} length={L - wallT * 2} height={walkH} thickness={wallT} doorWidth={4.8} doorHeight={3.4} material={wallCreamMat} />
      <WallWithDoorway position={[W / 2 - wallT / 2, 0, 0]} rotationY={Math.PI / 2} length={L - wallT * 2} height={walkH} thickness={wallT} doorWidth={4.8} doorHeight={3.4} material={wallCreamMat} />

      {/* Ground Floor Inner Courtyard Archways */}
      <WallWithDoorway position={[0, 0, cl / 2 + wallT / 2]} length={cw + wallT * 2} height={3.5} thickness={wallT} doorWidth={5.2} doorHeight={3.3} material={wallCreamMat} />
      <WallWithDoorway position={[0, 0, -(cl / 2 + wallT / 2)]} length={cw + wallT * 2} height={3.5} thickness={wallT} doorWidth={5.2} doorHeight={3.3} material={wallCreamMat} />
      <WallWithDoorway position={[-(cw / 2 + wallT / 2), 0, 0]} rotationY={Math.PI / 2} length={cl} height={3.5} thickness={wallT} doorWidth={5.2} doorHeight={3.3} material={wallCreamMat} />
      <WallWithDoorway position={[cw / 2 + wallT / 2, 0, 0]} rotationY={Math.PI / 2} length={cl} height={3.5} thickness={wallT} doorWidth={5.2} doorHeight={3.3} material={wallCreamMat} />

      {/* Upper Courtyard Balcony Parapets (Floor 1 @ 3.5m & Floor 2 @ 7.0m) */}
      {[3.5, 7.0].map((fy, fi) => (
        <group key={`gh-parapet-${fi}`} position={[0, fy, 0]}>
          <mesh position={[0, 0.55, cl / 2 + 0.22]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[cw + 0.5, 1.1, 0.32]} />
          </mesh>
          <mesh position={[0, 0.55, -(cl / 2 + 0.22)]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[cw + 0.5, 1.1, 0.32]} />
          </mesh>
          <mesh position={[-(cw / 2 + 0.22), 0.55, 0]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[0.32, 1.1, cl]} />
          </mesh>
          <mesh position={[cw / 2 + 0.22, 0.55, 0]} material={wallWhiteMat} castShadow>
            <boxGeometry args={[0.32, 1.1, cl]} />
          </mesh>
        </group>
      ))}

      {/* ===================== 3. UPPER FLOOR SLABS & STAIRWELLS (FLOOR 1 & 2) ===================== */}
      {[3.5, 7.0].map((fy, fi) => {
        const westOpening =
          fi === 0
            ? { x: -1.8, z: 0, w: 3.55, l: 7.2 }
            : { x: 2.0, z: 0, w: 3.55, l: 7.2 };
        const eastOpening = fi === 0 ? { x: 0, z: 0, w: 3.55, l: 7.2 } : undefined;

        return (
          <group key={`gh-floor-${fi}`}>
            <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
              <FloorSlab width={W - 0.8} length={wingNS - 0.6} y={fy} thickness={0.22} material={MAT_FLOOR_TILE} />
            </group>
            <group position={[0, 0, L / 2 - wingNS / 2]}>
              <FloorSlab width={W - 0.8} length={wingNS - 0.6} y={fy} thickness={0.22} material={MAT_FLOOR_TILE} />
            </group>
            <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
              <FloorSlab
                width={wingEW - 0.4}
                length={cl + 1.0}
                y={fy}
                thickness={0.22}
                material={MAT_FLOOR_TILE}
                opening={westOpening}
              />
            </group>
            <group position={[W / 2 - wingEW / 2, 0, 0]}>
              <FloorSlab
                width={wingEW - 0.4}
                length={cl + 1.0}
                y={fy}
                thickness={0.22}
                material={MAT_FLOOR_TILE}
                opening={eastOpening}
              />
            </group>
          </group>
        );
      })}

      {/* West Wing Twin Dog-Leg Staircase (Ground 0.16 -> Floor 1 3.62 -> Floor 2 7.12) */}
      <WalkableStaircase position={[-20.8, 0.16, 0]} width={3.1} totalRise={3.46} totalRun={6.4} stepCount={16} />
      <StairwellGuardrail position={[-20.8, 3.62, 0]} width={3.58} length={7.24} openEnd="north" />
      <WalkableStaircase position={[-17.0, 3.62, 0]} rotationY={Math.PI} width={3.1} totalRise={3.5} totalRun={6.4} stepCount={16} />
      <StairwellGuardrail position={[-17.0, 7.12, 0]} width={3.58} length={7.24} openEnd="south" />

      {/* East Wing Express Staircase (Ground 0.16 -> Floor 1 3.62) */}
      <WalkableStaircase position={[19.0, 0.16, 0]} width={3.1} totalRise={3.46} totalRun={6.4} stepCount={16} />
      <StairwellGuardrail position={[19.0, 3.62, 0]} width={3.58} length={7.24} openEnd="north" />

      {/* ===================== 4. REAL 3-FLOOR HOSTEL INTERIOR ===================== */}
      {/* South Lobby: Warden Reception Desk & Seating */}
      <group position={[0, 0.16, 21]}>
        <mesh position={[0, 0.52, -2.2]} material={MAT_DESK_WOOD} castShadow receiveShadow>
          <boxGeometry args={[4.8, 1.04, 1.0]} />
        </mesh>
        {[-7, 7].map((sx, si) => (
          <mesh key={`gh-wait-${si}`} position={[sx, 0.3, 2.2]} material={MAT_SOFA_FABRIC} castShadow>
            <boxGeometry args={[3.0, 0.6, 1.0]} />
          </mesh>
        ))}
        <mesh position={[0, 3.25, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
          <boxGeometry args={[5.5, 0.06, 1.0]} />
        </mesh>
      </group>

      {/* Dormitory Suites, Study Hall & Common Lounges across Ground, Floor 1 & Floor 2 */}
      <HostelRoomSet position={[-19, 0.16, 21]} />
      <HostelRoomSet position={[19, 0.16, 21]} rotationY={Math.PI} />
      <LibraryBaySet position={[-6.0, 0.16, -21]} />
      <HostelRoomSet position={[-19, 0.16, -21]} />
      <HostelRoomSet position={[19, 0.16, -21]} rotationY={Math.PI} />

      <HostelRoomSet position={[-19, 3.62, 21]} />
      <HostelRoomSet position={[19, 3.62, 21]} rotationY={Math.PI} />
      <LoungeFurnitureSet position={[0, 3.62, 21]} />
      <HostelRoomSet position={[-19, 3.62, -21]} />
      <HostelRoomSet position={[19, 3.62, -21]} rotationY={Math.PI} />

      <HostelRoomSet position={[-19, 7.12, 21]} />
      <HostelRoomSet position={[19, 7.12, 21]} rotationY={Math.PI} />
      <LibraryBaySet position={[6.0, 7.12, -21]} />
      <LoungeFurnitureSet position={[0, 7.12, 21]} />

      {/* Wing Corridor Partition Walls with Wide Doorways */}
      {[0, 3.5, 7.0].map((fy, fi) => (
        <React.Fragment key={`gh-part-${fi}`}>
          <WallWithDoorway position={[-11, fy, 21]} rotationY={Math.PI / 2} length={15} height={3.4} thickness={0.28} doorWidth={4.4} doorHeight={2.9} material={MAT_INTERIOR_WALL} />
          <WallWithDoorway position={[11, fy, 21]} rotationY={Math.PI / 2} length={15} height={3.4} thickness={0.28} doorWidth={4.4} doorHeight={2.9} material={MAT_INTERIOR_WALL} />
          <WallWithDoorway position={[-11, fy, -21]} rotationY={Math.PI / 2} length={15} height={3.4} thickness={0.28} doorWidth={4.4} doorHeight={2.9} material={MAT_INTERIOR_WALL} />
          <WallWithDoorway position={[11, fy, -21]} rotationY={Math.PI / 2} length={15} height={3.4} thickness={0.28} doorWidth={4.4} doorHeight={2.9} material={MAT_INTERIOR_WALL} />
        </React.Fragment>
      ))}

      {/* ===================== 5. UPPER EXTERIOR SHELL (10.5..15m) & ARCHITECTURAL DETAIL ===================== */}
      <mesh position={[0, walkH + upperSolidH / 2, -(L / 2 - wingNS / 2)]} castShadow receiveShadow material={wallCreamMat}>
        <boxGeometry args={[W, upperSolidH, wingNS]} />
      </mesh>
      <mesh position={[0, walkH + upperSolidH / 2, L / 2 - wingNS / 2]} castShadow receiveShadow material={wallCreamMat}>
        <boxGeometry args={[W, upperSolidH, wingNS]} />
      </mesh>
      <mesh position={[-(W / 2 - wingEW / 2), walkH + upperSolidH / 2, 0]} castShadow receiveShadow material={wallCreamMat}>
        <boxGeometry args={[wingEW, upperSolidH, cl]} />
      </mesh>
      <mesh position={[W / 2 - wingEW / 2, walkH + upperSolidH / 2, 0]} castShadow receiveShadow material={wallCreamMat}>
        <boxGeometry args={[wingEW, upperSolidH, cl]} />
      </mesh>

      {/* Terracotta Vertical Accent Piers & Horizontal Concrete Spandrels */}
      {[-22, -11, 11, 22].map((px, i) => (
        <React.Fragment key={`gh-ns-pier-${i}`}>
          <mesh position={[px, H / 2, L / 2 + 0.16]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[2.0, H - 0.4, 0.34]} />
          </mesh>
          <mesh position={[px, H / 2, -(L / 2 + 0.16)]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[2.0, H - 0.4, 0.34]} />
          </mesh>
        </React.Fragment>
      ))}
      {[-22, -10, 10, 22].map((pz, i) => (
        <React.Fragment key={`gh-ew-pier-${i}`}>
          <mesh position={[-(W / 2 + 0.16), H / 2, pz]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[0.34, H - 0.4, 2.0]} />
          </mesh>
          <mesh position={[W / 2 + 0.16, H / 2, pz]} castShadow material={wallTerracottaMat} userData={{ noCollide: true }}>
            <boxGeometry args={[0.34, H - 0.4, 2.0]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* 4-Story Residential Glazed Window Ribbons (Non-Colliding) */}
      {[1, 2, 3].map((fl) => (
        <React.Fragment key={`gh-win-${fl}`}>
          <mesh position={[0, fl * 3.5 + 1.5, L / 2 + 0.1]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 6, 1.2, 0.16]} />
          </mesh>
          <mesh position={[0, fl * 3.5 + 1.5, -(L / 2 + 0.1)]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[W - 6, 1.2, 0.16]} />
          </mesh>
          <mesh position={[-(W / 2 + 0.1), fl * 3.5 + 1.5, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.16, 1.2, L - 6]} />
          </mesh>
          <mesh position={[W / 2 + 0.1, fl * 3.5 + 1.5, 0]} material={windowMaterial} userData={{ noCollide: true }}>
            <boxGeometry args={[0.16, 1.2, L - 6]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Slate & Terracotta Roof Overhang Crowns + Rooftop Solar Water Heaters */}
      <mesh position={[0, H + 0.45, -(L / 2 - wingNS / 2)]} castShadow material={slateRoofMaterial}>
        <boxGeometry args={[W + 1.6, 0.9, wingNS + 1.6]} />
      </mesh>
      <mesh position={[0, H + 0.45, L / 2 - wingNS / 2]} castShadow material={slateRoofMaterial}>
        <boxGeometry args={[W + 1.6, 0.9, wingNS + 1.6]} />
      </mesh>
      <mesh position={[-(W / 2 - wingEW / 2), H + 0.45, 0]} castShadow material={slateRoofMaterial}>
        <boxGeometry args={[wingEW + 1.4, 0.9, cl + 0.4]} />
      </mesh>
      <mesh position={[W / 2 - wingEW / 2, H + 0.45, 0]} castShadow material={slateRoofMaterial}>
        <boxGeometry args={[wingEW + 1.4, 0.9, cl + 0.4]} />
      </mesh>
      {[-16, 0, 16].map((sx, i) => (
        <React.Fragment key={`gh-solar-${i}`}>
          <mesh position={[sx, H + 1.45, -(L / 2 - wingNS / 2)]} rotation={[0, 0, Math.PI / 2]} castShadow material={MAT_METAL_STEEL}>
            <cylinderGeometry args={[0.55, 0.55, 3.6, 12]} />
          </mesh>
          <mesh position={[sx, H + 1.45, L / 2 - wingNS / 2]} rotation={[0, 0, Math.PI / 2]} castShadow material={MAT_METAL_STEEL}>
            <cylinderGeometry args={[0.55, 0.55, 3.6, 12]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* ===================== 6. GRAND SOUTH PORTICO & SECURITY BOOTH ===================== */}
      <group position={[0, 0, L / 2 + 3.4]}>
        <mesh position={[0, 4.9, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[15, 0.85, 6.8]} />
        </mesh>
        <mesh position={[0, 5.75, 3.35]}>
          <boxGeometry args={[13.6, 1.0, 0.25]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        {[-6, -2.5, 2.5, 6].map((colX, i) => (
          <mesh key={`gh-pcol-${i}`} position={[colX, 2.45, 2.9]} castShadow material={wallWhiteMat}>
            <cylinderGeometry args={[0.35, 0.4, 4.9, 14]} />
          </mesh>
        ))}
        <mesh position={[0, 0.14, 2.1]} receiveShadow>
          <boxGeometry args={[14, 0.28, 5.0]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.34, 1.2]} receiveShadow>
          <boxGeometry args={[13.4, 0.22, 3.4]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        {/* Warden Security Cabin adjacent to Portico */}
        <mesh position={[10.5, 1.8, -0.5]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[3.6, 3.6, 4.0]} />
        </mesh>
        <mesh position={[10.5, 2.1, 1.54]} material={windowMaterial} userData={{ noCollide: true }}>
          <boxGeometry args={[2.2, 1.4, 0.12]} />
        </mesh>
        {isNight && (
          <pointLight position={[0, 4.1, 2.2]} intensity={22} distance={24} color="#fed7aa" decay={2} />
        )}
      </group>

      {/* ===================== 7. COVERED WALKWAY & EASTERN DINING MESS ===================== */}
      {/* Covered Breeze Canopy joining Hostel East Entrance & Mess Hall */}
      <mesh position={[W / 2 + 1.5, 3.6, 0]} castShadow material={wallWhiteMat}>
        <boxGeometry args={[3.4, 0.35, 6.2]} />
      </mesh>
      <group position={[W / 2 + 14, 0, 0]}>
        <EnterableBuildingShell
          width={22}
          length={16}
          height={6}
          walkableHeight={6}
          floorCount={1}
          wallMaterial={wallCreamMat}
          floorMaterial={MAT_FLOOR_TILE}
          doors={{ west: true, south: true }}
          doorWidth={5.0}
          hasStaircase={false}
        >
          <mesh position={[0, 0.55, -5.8]} material={MAT_METAL_STEEL} castShadow receiveShadow>
            <boxGeometry args={[14, 1.0, 1.1]} />
          </mesh>
          <DiningTableSet position={[-4.5, 0.16, -2.0]} />
          <DiningTableSet position={[4.5, 0.16, -2.0]} />
          <DiningTableSet position={[-4.5, 0.16, 3.0]} />
          <DiningTableSet position={[4.5, 0.16, 3.0]} />
          <mesh position={[0, 5.5, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[12, 0.06, 1.4]} />
          </mesh>
        </EnterableBuildingShell>
        <mesh position={[0, 6.35, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[23.2, 0.7, 17.2]} />
        </mesh>
        <mesh position={[0, 3.4, 8.08]} material={windowMaterial} userData={{ noCollide: true }}>
          <boxGeometry args={[13, 1.3, 0.14]} />
        </mesh>
      </group>

      {/* ===================== 8. INNER COURTYARD GARDEN & WALKWAYS ===================== */}
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cw, cl]} />
        <meshStandardMaterial color="#15803d" roughness={0.8} />
      </mesh>
      {/* Cross-shaped Stone Courtyard Walkways */}
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.4, cl]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cw, 3.4]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
      </mesh>
      {[-5.5, 5.5].map((bx, bi) => (
        <mesh key={`gh-bench-${bi}`} position={[bx, 0.25, -5.5]} material={MAT_DESK_WOOD} castShadow>
          <boxGeometry args={[2.6, 0.5, 0.7]} />
        </mesh>
      ))}
    </group>
  );
};
