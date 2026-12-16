'use client';

import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { Building } from '@/types/campus';
import { MainBlockArchitecture } from './MainBlockArchitecture';
import {
  ClassroomSet,
  ComputerLabSet,
  DiningTableSet,
  EnterableBuildingShell,
  FloorSlab,
  HostelRoomSet,
  LoungeFurnitureSet,
  MAT_CEILING_LED,
  MAT_DESK_WOOD,
  MAT_FLOOR_GRANITE,
  MAT_FLOOR_TILE,
  MAT_FLOOR_WOOD,
  MAT_INTERIOR_WALL,
  MAT_METAL_DARK,
  MAT_METAL_STEEL,
  WalkableStaircase,
  WallWithDoorway,
} from './InteriorKit';

interface BuildingMeshProps {
  building: Building;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  isNight: boolean;
  interactive?: boolean;
  showLabel?: boolean;
}

export const BuildingMesh: React.FC<BuildingMeshProps> = ({
  building,
  isSelected,
  isHovered,
  onSelect,
  onHover,
  isNight,
  interactive = true,
  showLabel = true,
}) => {
  const [localHover, setLocalHover] = useState(false);
  const activeHover = isHovered || localHover;

  // Materials
  const wallWhiteMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6, metalness: 0.1 }),
    []
  );

  const wallTerracottaMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.7, metalness: 0.1 }), // Warm terracotta/salmon
    []
  );

  const wallMaroonMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.7, metalness: 0.1 }),
    []
  );

  const wallCreamMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.7, metalness: 0.05 }),
    []
  );

  const windowMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isNight ? '#fef3c7' : '#1e3a5f',
        emissive: isNight ? '#f59e0b' : '#0f172a',
        emissiveIntensity: isNight ? 1.25 : 0.05,
        roughness: 0.15,
        metalness: 0.85,
      }),
    [isNight]
  );

  const blueRoofMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.4, metalness: 0.3 }),
    []
  );

  const slateRoofMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7, metalness: 0.2 }),
    []
  );

  const solarMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.2, metalness: 0.9 }),
    []
  );

  const highlightMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isSelected ? '#fbbf24' : '#60a5fa',
        emissive: isSelected ? '#f59e0b' : '#3b82f6',
        emissiveIntensity: isSelected ? 0.9 : 0.4,
        wireframe: true,
      }),
    [isSelected]
  );

  const handlePointerOver = (e: any) => {
    if (!interactive) return;
    e.stopPropagation();
    setLocalHover(true);
    onHover(building.id);
  };

  const handlePointerOut = (e: any) => {
    if (!interactive) return;
    e.stopPropagation();
    setLocalHover(false);
    onHover(null);
  };

  const handleClick = (e: any) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect(building.id);
  };

  // Render specific building geometries
  const renderGeometry = () => {
    switch (building.id) {
      case 'vcet-main-block':
        return renderMainBlock();
      case 'vcet-it-park':
        return renderITPark();
      case 'vcet-civil-mech-block':
        return renderCivilMechBlock();
      case 'vcet-mens-hostel':
        return renderMensHostel();
      case 'vcet-girls-hostel':
        return renderGirlsHostel();
      case 'vcet-indoor-games':
        return renderIndoorGames();
      case 'vcet-sports-ground':
        return renderSportsGround();
      case 'vcet-sports-courts':
        return renderSportsCourts();
      case 'vcet-l-block':
        return renderLBlock();
      case 'vcet-canteen':
        return renderCanteen();
      case 'vcet-gate-2':
        return renderGate2();
      case 'vcet-main-gate':
        return renderMainGate();
      case 'vet-arts-science':
        return renderVetArts();
      case 'vcet-parking-cars':
        return renderParkingCars();
      case 'vcet-gate-3':
        return renderGate3();
      case 'vcet-campus-well':
        return renderCampusWell();
      case 'vcet-student-lounge':
        return renderStudentLounge();
      case 'vcet-generator-room':
        return renderGeneratorRoom();
      default:
        return renderDefaultBox();
    }
  };

  // 1. VCET Main Block (Square Block: 6-story Quadrangle with full walkable 3-floor interior & stairs)
  const renderMainBlock = () => (
    <MainBlockArchitecture
      wallWhiteMat={wallWhiteMat}
      wallTerracottaMat={wallTerracottaMat}
      windowMaterial={windowMaterial}
      blueRoofMaterial={blueRoofMaterial}
      solarMaterial={solarMaterial}
      isNight={isNight}
    />
  );

  // 2. VCET IT Park (5 stories, enterable 2-floor interior + stairs + computer labs)
  const renderITPark = () => {
    const W = 46;
    const L = 26;
    const H = 17;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={7.0}
          floorCount={2}
          floorHeight={3.5}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_GRANITE}
          doors={{ south: true, north: true, east: true, west: true }}
          stairPos={[0, 0]}
        >
          <ComputerLabSet position={[-13, 0.16, -6]} />
          <ComputerLabSet position={[13, 0.16, -6]} />
          <ComputerLabSet position={[-13, 0.16, 6]} />
          <ClassroomSet position={[13, 0.16, 6]} />
          {/* 2nd Floor IT Labs */}
          <ComputerLabSet position={[-13, 3.62, 0]} />
          <ComputerLabSet position={[13, 3.62, 0]} />
          {/* Interior Lobby Pillars */}
          {[-6, 6].map((px, i) => (
            <mesh key={`itcol-${i}`} position={[px, 3.5, 0]} material={MAT_INTERIOR_WALL} castShadow>
              <boxGeometry args={[0.6, 7.0, 0.6]} />
            </mesh>
          ))}
        </EnterableBuildingShell>

        {/* Continuous Horizontal Glazed Ribbon Windows (preserved exterior) */}
        {[1, 2, 3, 4].map((fl) => (
          <React.Fragment key={`itwin-${fl}`}>
            <mesh position={[0, fl * 3.4, L / 2 + 0.1]} material={windowMaterial}>
              <boxGeometry args={[W - 4, 1.3, 0.2]} />
            </mesh>
            <mesh position={[0, fl * 3.4, -(L / 2 + 0.1)]} material={windowMaterial}>
              <boxGeometry args={[W - 4, 1.3, 0.2]} />
            </mesh>
            <mesh position={[-(W / 2 + 0.1), fl * 3.4, 0]} material={windowMaterial}>
              <boxGeometry args={[0.2, 1.3, L - 4]} />
            </mesh>
            <mesh position={[W / 2 + 0.1, fl * 3.4, 0]} material={windowMaterial}>
              <boxGeometry args={[0.2, 1.3, L - 4]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Flat Roof Terrace Parapet & Penthouse */}
        <mesh position={[0, H + 0.4, 0]} material={slateRoofMaterial}>
          <boxGeometry args={[W + 0.4, 0.8, L + 0.4]} />
        </mesh>
        <mesh position={[0, H + 1.8, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[14, 2.8, 10]} />
        </mesh>
      </group>
    );
  };

  // 3. Civil & Mechanical Block (5 stories, terracotta & white bands, enterable workshop & upper floor)
  const renderCivilMechBlock = () => {
    const W = 56;
    const L = 16;
    const H = 17;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={8.0}
          walkableHeight={8.0}
          floorCount={2}
          floorHeight={3.6}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_TILE}
          doors={{ south: true, north: true, east: true, west: true }}
          stairPos={[16, 0]}
        >
          {/* Workshop Workbenches & CAD Drafting Desks */}
          <ClassroomSet position={[-16, 0.16, 0]} />
          <ComputerLabSet position={[0, 0.16, 0]} />
          <ClassroomSet position={[-12, 3.72, 0]} />
        </EnterableBuildingShell>

        {/* Upper Maroon Levels (8..17m) preserving exact exterior silhouette */}
        <mesh position={[0, 12.5, 0]} castShadow receiveShadow material={wallMaroonMat}>
          <boxGeometry args={[W, 9, L]} />
        </mesh>

        {/* Window bands */}
        {[1, 2, 3, 4].map((fl) => (
          <mesh key={`cmwin-${fl}`} position={[0, fl * 3.4, L / 2 + 0.1]} material={windowMaterial}>
            <boxGeometry args={[W - 4, 1.3, 0.2]} />
          </mesh>
        ))}

        {/* Parapet */}
        <mesh position={[0, H + 0.4, 0]} material={slateRoofMaterial}>
          <boxGeometry args={[W + 0.4, 0.8, L + 0.4]} />
        </mesh>
      </group>
    );
  };

  // 4. Men's Hostel (4 stories, enterable dorm floors & staircase)
  const renderMensHostel = () => {
    const W = 52;
    const L = 15;
    const H = 14;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={7.0}
          floorCount={2}
          floorHeight={3.5}
          wallMaterial={wallCreamMat}
          floorMaterial={MAT_FLOOR_TILE}
          doors={{ south: true, north: true, east: true }}
          stairPos={[18, 0]}
        >
          {[-16, -6, 4].map((rx, ri) => (
            <React.Fragment key={`mroom-${ri}`}>
              <HostelRoomSet position={[rx, 0.16, -4]} />
              <HostelRoomSet position={[rx, 0.16, 4]} rotationY={Math.PI} />
              <HostelRoomSet position={[rx, 3.62, -4]} />
            </React.Fragment>
          ))}
        </EnterableBuildingShell>

        {/* Balcony / Window Grids */}
        {[1, 2, 3].map((fl) => (
          <React.Fragment key={`mhwin-${fl}`}>
            <mesh position={[0, fl * 3.2, L / 2 + 0.1]} material={windowMaterial}>
              <boxGeometry args={[W - 4, 1.1, 0.2]} />
            </mesh>
            <mesh position={[0, fl * 3.2, -(L / 2 + 0.1)]} material={windowMaterial}>
              <boxGeometry args={[W - 4, 1.1, 0.2]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Rooftop Solar Water Heaters */}
        {[-16, 0, 16].map((sx, i) => (
          <mesh key={`swh-${i}`} position={[sx, H + 0.8, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 4, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} />
          </mesh>
        ))}
      </group>
    );
  };

  // 5. Girls Hostel (Quadrangle with enterable wings, stairs, inner courtyard & enterable mess)
  const renderGirlsHostel = () => {
    const H = 15;
    const W = 54;
    const L = 58;
    const cw = 22;
    const cl = 26;
    const wingEW = (W - cw) / 2;
    const wingNS = (L - cl) / 2;
    const walkH = 7.0;
    const upperSolidH = H - walkH;
    const wallT = 0.45;

    return (
      <group>
        {/* Ground Floor Slabs */}
        <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
          <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
        </group>
        <group position={[0, 0, L / 2 - wingNS / 2]}>
          <FloorSlab width={W - 0.2} length={wingNS - 0.2} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
        </group>
        <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
          <FloorSlab width={wingEW - 0.2} length={cl} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
        </group>
        <group position={[W / 2 - wingEW / 2, 0, 0]}>
          <FloorSlab width={wingEW - 0.2} length={cl} y={0.08} thickness={0.16} material={MAT_FLOOR_TILE} />
        </group>

        {/* Outer & Courtyard Perimeter Walls (0..7m) with Doorways */}
        <WallWithDoorway position={[0, 0, L / 2 - wallT / 2]} length={W} height={walkH} thickness={wallT} doorWidth={4.6} material={wallCreamMat} />
        <WallWithDoorway position={[0, 0, -(L / 2 - wallT / 2)]} length={W} height={walkH} thickness={wallT} doorWidth={4.6} material={wallCreamMat} />
        <WallWithDoorway position={[-(W / 2 - wallT / 2), 0, 0]} rotationY={Math.PI / 2} length={L - wallT * 2} height={walkH} thickness={wallT} doorWidth={4.4} material={wallCreamMat} />
        <WallWithDoorway position={[W / 2 - wallT / 2, 0, 0]} rotationY={Math.PI / 2} length={L - wallT * 2} height={walkH} thickness={wallT} doorWidth={4.4} material={wallCreamMat} />

        <WallWithDoorway position={[0, 0, cl / 2 + wallT / 2]} length={cw + wallT * 2} height={3.5} thickness={wallT} doorWidth={4.8} material={wallCreamMat} />
        <WallWithDoorway position={[0, 0, -(cl / 2 + wallT / 2)]} length={cw + wallT * 2} height={3.5} thickness={wallT} doorWidth={4.8} material={wallCreamMat} />
        <WallWithDoorway position={[-(cw / 2 + wallT / 2), 0, 0]} rotationY={Math.PI / 2} length={cl} height={3.5} thickness={wallT} doorWidth={4.8} material={wallCreamMat} />
        <WallWithDoorway position={[cw / 2 + wallT / 2, 0, 0]} rotationY={Math.PI / 2} length={cl} height={3.5} thickness={wallT} doorWidth={4.8} material={wallCreamMat} />

        {/* 1st Floor Slabs & Staircase */}
        <group position={[0, 0, -(L / 2 - wingNS / 2)]}>
          <FloorSlab width={W - 0.8} length={wingNS - 0.8} y={3.5} thickness={0.22} material={MAT_FLOOR_TILE} />
        </group>
        <group position={[0, 0, L / 2 - wingNS / 2]}>
          <FloorSlab width={W - 0.8} length={wingNS - 0.8} y={3.5} thickness={0.22} material={MAT_FLOOR_TILE} />
        </group>
        <group position={[-(W / 2 - wingEW / 2), 0, 0]}>
          <FloorSlab width={wingEW - 0.4} length={cl + 1.0} y={3.5} thickness={0.22} material={MAT_FLOOR_TILE} opening={{ x: 0, z: 0, w: 3.55, l: 7.2 }} />
        </group>
        <group position={[W / 2 - wingEW / 2, 0, 0]}>
          <FloorSlab width={wingEW - 0.4} length={cl + 1.0} y={3.5} thickness={0.22} material={MAT_FLOOR_TILE} />
        </group>
        <WalkableStaircase position={[-(W / 2 - wingEW / 2), 0.16, 0]} width={3.1} totalRise={3.45} totalRun={6.2} stepCount={16} />

        {/* Hostel Dorm Rooms */}
        <HostelRoomSet position={[-12, 0.16, L / 2 - wingNS / 2]} />
        <HostelRoomSet position={[12, 0.16, L / 2 - wingNS / 2]} />
        <HostelRoomSet position={[0, 3.62, -(L / 2 - wingNS / 2)]} />

        {/* Upper Shell (7m..15m) */}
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

        {/* Attached Eastern Dining Mess Block (Enterable!) */}
        <group position={[W / 2 + 14, 0, 0]}>
          <EnterableBuildingShell
            width={22}
            length={16}
            height={6}
            walkableHeight={6}
            floorCount={1}
            wallMaterial={wallWhiteMat}
            floorMaterial={MAT_FLOOR_TILE}
            doors={{ west: true, south: true }}
            hasStaircase={false}
          >
            <DiningTableSet position={[-4, 0.16, -2.5]} />
            <DiningTableSet position={[4, 0.16, -2.5]} />
            <DiningTableSet position={[-4, 0.16, 2.5]} />
            <DiningTableSet position={[4, 0.16, 2.5]} />
          </EnterableBuildingShell>
          <mesh position={[0, 6.3, 0]} castShadow material={slateRoofMaterial}>
            <boxGeometry args={[22.4, 0.6, 16.4]} />
          </mesh>
        </group>

        {/* Inner Courtyard Garden */}
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[cw, cl]} />
          <meshStandardMaterial color="#15803d" roughness={0.8} />
        </mesh>
      </group>
    );
  };

  // 6. Indoor Games & Gym Complex (Enterable Indoor Sports Arena!)
  const renderIndoorGames = () => {
    const W = building.dimensions.outerWidth || 38;
    const L = building.dimensions.outerLength || 18;
    const H = building.dimensions.height || 7;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={H}
          floorCount={1}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_WOOD}
          doors={{ south: true, north: true, east: true, west: true }}
          doorWidth={4.8}
          hasStaircase={false}
        >
          {/* Indoor Badminton Court Markings & Net Posts */}
          <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[W * 0.65, L * 0.6]} />
            <meshStandardMaterial color="#15803d" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.9, 0]} material={MAT_METAL_STEEL}>
            <boxGeometry args={[0.08, 1.5, L * 0.55]} />
          </mesh>
          {/* Bleachers */}
          {[-W * 0.38, W * 0.38].map((bx, i) => (
            <mesh key={`bleacher-${i}`} position={[bx, 0.5, 0]} material={MAT_DESK_WOOD} castShadow>
              <boxGeometry args={[2.2, 0.85, L * 0.65]} />
            </mesh>
          ))}
          <mesh position={[0, H - 0.5, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[W * 0.5, 0.08, 2.0]} />
          </mesh>
        </EnterableBuildingShell>

        <mesh position={[0, H + 0.9, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[W + 2.0, 1.4, L + 2.0]} />
        </mesh>
        {/* Exterior Clerestory Window Band & Green Stripe above doorway */}
        <mesh position={[0, H - 0.8, L / 2 + 0.08]} material={windowMaterial}>
          <boxGeometry args={[W, 1.2, 0.14]} />
        </mesh>
        <mesh position={[0, H - 0.8, -(L / 2 + 0.08)]} material={windowMaterial}>
          <boxGeometry args={[W, 1.2, 0.14]} />
        </mesh>
        <mesh position={[0, H / 2 + 0.4, L / 2 + 0.06]}>
          <boxGeometry args={[W + 0.1, 0.7, 0.12]} />
          <meshStandardMaterial color="#15803d" />
        </mesh>
        <mesh position={[0, H / 2 + 0.4, -(L / 2 + 0.06)]}>
          <boxGeometry args={[W + 0.1, 0.7, 0.12]} />
          <meshStandardMaterial color="#15803d" />
        </mesh>
      </group>
    );
  };

  // 7. VCET Play Ground & 200m Athletic Track
  const renderSportsGround = () => {
    const W = 90;
    const L = 65;

    return (
      <group position={[0, 0.05, 0]}>
        {/* Red Clay Track & Field Surface */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W, L]} />
          <meshStandardMaterial color="#b45309" roughness={0.9} />
        </mesh>
        {/* Center Cricket Pitch / Football Area */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[20, 36]} />
          <meshStandardMaterial color="#84cc16" roughness={0.85} />
        </mesh>
      </group>
    );
  };

  // 8. Basketball Ground & Synthetic Courts (Regulation Blue & Terracotta)
  const renderSportsCourts = () => {
    const W = 32;
    const L = 22;

    return (
      <group position={[0, 0.05, 0]}>
        {/* Synthetic Blue Perimeter */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W, L]} />
          <meshStandardMaterial color="#0284c7" roughness={0.6} />
        </mesh>
        {/* Terracotta / Orange Court Markings */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W - 2, L - 2]} />
          <meshStandardMaterial color="#c2410c" roughness={0.6} />
        </mesh>

        {/* Basketball Hoops */}
        {[-W / 2 + 2, W / 2 - 2].map((xPos, idx) => (
          <group key={`bhoop-${idx}`} position={[xPos, 0, 0]}>
            <mesh position={[0, 2.5, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.1, 5, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.7} />
            </mesh>
            <mesh position={[idx === 0 ? 0.6 : -0.6, 4.2, 0]} castShadow>
              <boxGeometry args={[0.1, 1.2, 1.8]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}

        {/* High-Mast Floodlight Towers */}
        {[
          [-W / 2, -L / 2],
          [W / 2, -L / 2],
          [-W / 2, L / 2],
          [W / 2, L / 2],
        ].map(([px, pz], i) => (
          <mesh key={`bfl-${i}`} position={[px, 4, pz]} castShadow>
            <cylinderGeometry args={[0.15, 0.25, 8, 8]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        ))}
      </group>
    );
  };

  // 9. VCET L-Block (Enterable 2-floor connected L-wing classrooms & stairs)
  const renderLBlock = () => {
    const H = 14;
    const mainW = 52;
    const mainL = 16;
    const extW = 14;
    const extL = 18;
    const junctionX = mainW / 2 - extW / 2;

    return (
      <group>
        {/* Main Wing (52 x 16) with South door at Courtyard [0] AND Junction Pass-through [junctionX] */}
        <EnterableBuildingShell
          width={mainW}
          length={mainL}
          height={H}
          walkableHeight={7.0}
          floorCount={2}
          floorHeight={3.5}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_GRANITE}
          doors={{ south: true, north: true, west: true }}
          southDoorOffsets={[0, junctionX]}
          doorWidth={5.0}
          stairPos={[-14, 0]}
        >
          <ClassroomSet position={[-4, 0.16, 0]} />
          <ComputerLabSet position={[8, 0.16, 0]} />
          <ClassroomSet position={[0, 3.62, 0]} />
        </EnterableBuildingShell>

        {/* Connected Extension Wing (14 x 18, clear of Canteen) */}
        <group position={[junctionX, 0, mainL / 2 + extL / 2]}>
          <EnterableBuildingShell
            width={extW}
            length={extL}
            height={H}
            walkableHeight={7.0}
            floorCount={2}
            floorHeight={3.5}
            wallMaterial={wallWhiteMat}
            floorMaterial={MAT_FLOOR_GRANITE}
            doors={{ north: true, south: true, west: true }}
            doorWidth={5.0}
            stairPos={[3.4, 1.5]}
          >
            <LoungeFurnitureSet position={[-3.2, 0.16, -2]} rotationY={Math.PI / 2} />
            <LoungeFurnitureSet position={[-3.2, 3.62, -2]} rotationY={Math.PI / 2} />
          </EnterableBuildingShell>
        </group>

        {/* Pass-through floor bridge at junction of Main Wing & Extension Wing */}
        <mesh position={[junctionX, 0.08, mainL / 2]} material={MAT_FLOOR_GRANITE}>
          <boxGeometry args={[5.4, 0.16, 1.8]} />
        </mesh>

        {[1, 2, 3].map((f) => (
          <mesh key={`lw-${f}`} position={[0, f * 3.4, -(mainL / 2 + 0.1)]} material={windowMaterial}>
            <boxGeometry args={[mainW - 6, 1.3, 0.2]} />
          </mesh>
        ))}
      </group>
    );
  };

  // 10. VCET Canteen & Dining Food Court (Enterable dining hall with counters & tables)
  const renderCanteen = () => {
    const W = building.dimensions.outerWidth || 44;
    const L = building.dimensions.outerLength || 22;
    const H = building.dimensions.height || 5.5;
    const sideWinW = (W - 9) / 2;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={H}
          floorCount={1}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_TILE}
          doors={{ south: true, north: true, east: true, west: true }}
          doorWidth={5.4}
          hasStaircase={false}
        >
          {/* Food Service Counter along North Kitchen Wall */}
          <mesh position={[0, 0.6, -L / 2 + 2.8]} material={MAT_METAL_STEEL} castShadow receiveShadow>
            <boxGeometry args={[W * 0.58, 1.05, 1.2]} />
          </mesh>
          {/* Dining Table & Bench Rows */}
          {[-12, 0, 12].map((tx, ti) => (
            <React.Fragment key={`canteen-col-${ti}`}>
              <DiningTableSet position={[tx, 0.16, -2.5]} />
              <DiningTableSet position={[tx, 0.16, 4.0]} />
            </React.Fragment>
          ))}
          <mesh position={[0, H - 0.45, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[W * 0.65, 0.06, 1.4]} />
          </mesh>
        </EnterableBuildingShell>

        {/* Clean rectangular dining hall roof with overhang eaves & clerestory monitor */}
        <mesh position={[0, H + 0.45, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[W + 2.5, 0.7, L + 2.5]} />
        </mesh>
        <mesh position={[0, H + 1.1, 0]} castShadow>
          <boxGeometry args={[W * 0.6, 0.8, L * 0.45]} />
          <meshStandardMaterial color="#475569" roughness={0.4} />
        </mesh>

        {/* Exterior Glass Windows Flanking the Open Entrances (Never blocking interior!) */}
        {[-W / 2 + sideWinW / 2 + 1.5, W / 2 - sideWinW / 2 - 1.5].map((wx, wi) => (
          <React.Fragment key={`cant-win-${wi}`}>
            <mesh position={[wx, H * 0.52, L / 2 + 0.08]}>
              <boxGeometry args={[sideWinW, H * 0.5, 0.14]} />
              <primitive object={windowMaterial} attach="material" />
            </mesh>
            <mesh position={[wx, H * 0.52, -(L / 2 + 0.08)]}>
              <boxGeometry args={[sideWinW, H * 0.5, 0.14]} />
              <primitive object={windowMaterial} attach="material" />
            </mesh>
          </React.Fragment>
        ))}

        {/* Front outdoor dining veranda with white perimeter pillars */}
        <group position={[0, 0, L / 2 + 2.5]}>
          <mesh position={[0, H * 0.85, 0]} castShadow material={wallWhiteMat}>
            <boxGeometry args={[W - 6, 0.4, 4.5]} />
          </mesh>
          {[-W / 3, 0, W / 3].map((vx, vi) => (
            <mesh key={`cant-vcol-${vi}`} position={[vx, (H * 0.85) / 2, 1.8]} castShadow material={wallWhiteMat}>
              <cylinderGeometry args={[0.25, 0.25, H * 0.85, 12]} />
            </mesh>
          ))}
        </group>
      </group>
    );
  };

  // 11. Entrance Gate 2 & Shaded Parking (With elevated grand entrance arch like Gate 1)
  const renderGate2 = () => {
    return (
      <group>
        {/* Left Grand Arch Pillar */}
        <mesh position={[-9, 3.8, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.5, 7.6, 2.5]} />
        </mesh>
        {/* Right Grand Arch Pillar */}
        <mesh position={[9, 3.8, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.5, 7.6, 2.5]} />
        </mesh>
        {/* High Overhead Ceremonial Arch Beam */}
        <mesh position={[0, 7.6, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[21, 1.4, 3]} />
        </mesh>
        {/* Decorative Cornice Cap on Top */}
        <mesh position={[0, 8.4, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[22, 0.4, 3.4]} />
        </mesh>
        {/* Institutional Signage Board: VCET GATE 2 */}
        <mesh position={[0, 7.6, 1.6]}>
          <boxGeometry args={[18, 1.1, 0.2]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        <mesh position={[0, 7.6, -1.6]}>
          <boxGeometry args={[18, 1.1, 0.2]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>

        {/* Security Checkpoint Gatehouse */}
        <mesh position={[13, 2.0, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[4.5, 4.0, 5]} />
        </mesh>
        {/* Security Window Glass */}
        <mesh position={[13, 2.4, 2.6]}>
          <boxGeometry args={[3, 1.5, 0.1]} />
          <primitive object={windowMaterial} attach="material" />
        </mesh>

        {/* Boom Barriers across entry/exit lanes (non-colliding so players never snag at gates) */}
        <mesh position={[-4, 1.0, 0]} rotation={[0, 0, 0]} userData={{ noCollide: true }}>
          <boxGeometry args={[7, 0.15, 0.15]} />
          <meshStandardMaterial color="#ef4444" roughness={0.4} />
        </mesh>
        <mesh position={[4, 1.0, 0]} rotation={[0, 0, 0]} userData={{ noCollide: true }}>
          <boxGeometry args={[7, 0.15, 0.15]} />
          <meshStandardMaterial color="#ef4444" roughness={0.4} />
        </mesh>

        {/* Shaded Vehicle Parking Canopy Adjacent */}
        <mesh position={[-20, 2.8, -4]} castShadow>
          <boxGeometry args={[16, 0.2, 8]} />
          <meshStandardMaterial color="#0284c7" metalness={0.6} roughness={0.3} />
        </mesh>

        {/* Night Portal Lighting */}
        {isNight && (
          <>
            <pointLight position={[0, 7.0, 0]} intensity={25} distance={25} color="#fef08a" decay={2} />
            <pointLight position={[13, 3.2, 2.8]} intensity={16} distance={18} color="#ffffff" decay={2} />
          </>
        )}
      </group>
    );
  };

  // 12. Main Entrance Gate (Gate 1)
  const renderMainGate = () => {
    return (
      <group>
        <mesh position={[-9, 3.5, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.5, 7, 2.5]} />
        </mesh>
        <mesh position={[9, 3.5, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.5, 7, 2.5]} />
        </mesh>
        <mesh position={[0, 6.8, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[21, 1.2, 3]} />
        </mesh>
        <mesh position={[12, 1.8, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[4, 3.6, 5]} />
        </mesh>
      </group>
    );
  };

  // 13. VET Institute of Arts and Science (Enterable 2-floor academic hall)
  const renderVetArts = () => {
    const W = building.dimensions.outerWidth || 75;
    const L = building.dimensions.outerLength || 35;
    const H = building.dimensions.height || 12;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={7.0}
          floorCount={2}
          floorHeight={3.5}
          wallMaterial={slateRoofMaterial}
          floorMaterial={MAT_FLOOR_GRANITE}
          doors={{ south: true, north: true, east: true, west: true }}
          doorWidth={6.0}
          stairPos={[20, 0]}
        >
          <ClassroomSet position={[-20, 0.16, -6]} />
          <ClassroomSet position={[0, 0.16, -6]} />
          <ComputerLabSet position={[-16, 0.16, 7]} />
          <ClassroomSet position={[-12, 3.62, 0]} />
          <ComputerLabSet position={[4, 3.62, 0]} />
        </EnterableBuildingShell>

        {/* Barrel / Curved Roofs as shown in satellite & drone footage */}
        {[-W * 0.25, W * 0.25].map((bx, i) => (
          <mesh key={`vet-barrel-${i}`} position={[bx, H + 0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[L * 0.26, L * 0.26, L, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#94a3b8" transparent opacity={0.5} roughness={0.5} />
          </mesh>
        ))}
        {/* Exterior Window Band above Ground Entrance */}
        {[-L / 2 - 0.08, L / 2 + 0.08].map((zPos, zi) => (
          <mesh key={`vet-win-${zi}`} position={[0, H * 0.55, zPos]}>
            <boxGeometry args={[W - 2, 1.6, 0.16]} />
            <primitive object={windowMaterial} attach="material" />
          </mesh>
        ))}
      </group>
    );
  };

  // 14. Gate 2 Shaded Parking & Cars (Movable Parking Zone with Cars)
  const renderParkingCars = () => {
    const carColors = ['#f8fafc', '#1e293b', '#dc2626', '#2563eb', '#64748b', '#059669', '#d97706'];
    const offsets = [-13, -8.5, -4, 0.5, 5, 9.5, 13];

    return (
      <group>
        {/* Shaded Parking Cantilever Canopy Roof */}
        <mesh position={[0, 3.4, 0]} castShadow>
          <boxGeometry args={[32, 0.4, 6.5]} />
          <meshStandardMaterial color="#0284c7" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Structural steel support pillars */}
        {[-14, 0, 14].map((px, idx) => (
          <mesh key={`cpole-${idx}`} position={[px, 1.7, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 3.4, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.2} />
          </mesh>
        ))}
        {/* Parked Cars */}
        {offsets.map((vx, i) => (
          <group key={`parked-car-${i}`} position={[vx, 0.7, 0]}>
            {/* Car body */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[2.1, 1.1, 4.2]} />
              <meshStandardMaterial
                color={carColors[i % carColors.length]}
                metalness={0.7}
                roughness={0.25}
              />
            </mesh>
            {/* Windshield & Cabin */}
            <mesh position={[0, 0.42, -0.1]}>
              <boxGeometry args={[1.9, 0.6, 2.3]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} />
            </mesh>
            {/* Headlights (glow at night) */}
            {[-0.7, 0.7].map((hx, hi) => (
              <mesh key={`hl-${hi}`} position={[hx, 0, 2.11]}>
                <sphereGeometry args={[0.12, 8, 8]} />
                <meshStandardMaterial
                  color={isNight ? '#fef08a' : '#ffffff'}
                  emissive={isNight ? '#fbbf24' : '#000000'}
                  emissiveIntensity={isNight ? 1.0 : 0.0}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    );
  };

  // 15. Entrance Gate 3 (West Service Gate)
  const renderGate3 = () => {
    return (
      <group>
        {/* Dual Gate Pillars */}
        <mesh position={[-7, 3.2, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.2, 6.4, 2.2]} />
        </mesh>
        <mesh position={[7, 3.2, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[2.2, 6.4, 2.2]} />
        </mesh>
        {/* Overhead Entrance Signboard Beam */}
        <mesh position={[0, 6.0, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[16.5, 1.0, 2.4]} />
        </mesh>
        {/* Official Lettering Board */}
        <mesh position={[0, 6.0, 1.25]}>
          <boxGeometry args={[14, 0.8, 0.15]} />
          <meshStandardMaterial color="#0a2540" />
        </mesh>
        {/* Security Gatehouse Cabin */}
        <mesh position={[10, 1.6, 0]} castShadow material={wallWhiteMat}>
          <boxGeometry args={[3.4, 3.2, 4]} />
        </mesh>
        {/* Cabin Window */}
        <mesh position={[10, 1.8, 2.02]}>
          <boxGeometry args={[2.2, 1.4, 0.1]} />
          <primitive object={windowMaterial} attach="material" />
        </mesh>
        {/* Boom Barrier (non-colliding) */}
        <mesh position={[-0.5, 1.0, 0]} rotation={[0, 0, 0]} userData={{ noCollide: true }}>
          <boxGeometry args={[11, 0.18, 0.18]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
      </group>
    );
  };

  // 16. VCET Historic Campus Water Well
  const renderCampusWell = () => {
    return (
      <group>
        {/* Outer Circular Stone Masonry Wall */}
        <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.2, 3.4, 2.8, 24]} />
          <meshStandardMaterial color="#64748b" roughness={0.9} />
        </mesh>
        {/* Inner Well Cavity (Dark stone) */}
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[2.5, 2.5, 3.0, 24, 1, true]} />
          <meshStandardMaterial color="#1e293b" side={THREE.BackSide} />
        </mesh>
        {/* Deep Water Surface with Subtle Ripple Reflection */}
        <mesh position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.5, 24]} />
          <meshStandardMaterial color="#0284c7" metalness={0.9} roughness={0.1} />
        </mesh>
        {/* Overhead Wooden / Iron Pulley Beam Structure */}
        {[-2.8, 2.8].map((px, i) => (
          <mesh key={`well-post-${i}`} position={[px, 3.0, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.18, 3.6, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.8} />
          </mesh>
        ))}
        {/* Horizontal Pulley Beam */}
        <mesh position={[0, 4.8, 0]} castShadow>
          <boxGeometry args={[6.2, 0.3, 0.3]} />
          <meshStandardMaterial color="#78350f" roughness={0.8} />
        </mesh>
        {/* Pulley Wheel & Rope */}
        <mesh position={[0, 4.3, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.3, 0.08, 8, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} />
        </mesh>
        {/* Protective Safety Grill Top */}
        <mesh position={[0, 2.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.1, 2.6, 16]} />
          <meshStandardMaterial color="#334155" wireframe />
        </mesh>
      </group>
    );
  };

  // 17. VCET Student Activity & Recreation Lounge (Enterable Pavilion!)
  const renderStudentLounge = () => {
    const W = building.dimensions.outerWidth || 32;
    const L = building.dimensions.outerLength || 18;
    const H = building.dimensions.height || 6.5;
    const glassSideW = (W - 8.5) / 2;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={H}
          floorCount={1}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_WOOD}
          doors={{ south: true, north: true, east: true, west: true }}
          doorWidth={4.8}
          hasStaircase={false}
        >
          <LoungeFurnitureSet position={[-8, 0.16, 0]} />
          <LoungeFurnitureSet position={[8, 0.16, 0]} />
          {/* Recreation Table Tennis Table */}
          <mesh position={[0, 0.78, -2]} material={MAT_METAL_DARK} castShadow>
            <boxGeometry args={[2.8, 0.12, 1.6]} />
          </mesh>
        </EnterableBuildingShell>

        {/* Panoramic Glass Facade Ribbons Flanking Entrances */}
        {[-W / 2 + glassSideW / 2 + 1.5, W / 2 - glassSideW / 2 - 1.5].map((gx, gi) => (
          <React.Fragment key={`lounge-win-${gi}`}>
            <mesh position={[gx, H * 0.54, L / 2 + 0.06]}>
              <boxGeometry args={[glassSideW, H * 0.62, 0.12]} />
              <primitive object={windowMaterial} attach="material" />
            </mesh>
            <mesh position={[gx, H * 0.54, -L / 2 - 0.06]}>
              <boxGeometry args={[glassSideW, H * 0.62, 0.12]} />
              <primitive object={windowMaterial} attach="material" />
            </mesh>
          </React.Fragment>
        ))}

        {/* Modern Flat Cantilever Overhang Roof */}
        <mesh position={[0, H + 0.4, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[W + 3.5, 0.8, L + 3.5]} />
        </mesh>
        {/* Outdoor Pergola / Veranda Terrace */}
        <mesh position={[0, 0.1, L / 2 + 3.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W, 7]} />
          <meshStandardMaterial color="#78350f" roughness={0.7} />
        </mesh>
        {/* Pergola Columns */}
        {[-W / 2 + 2, -W / 6, W / 6, W / 2 - 2].map((cx, i) => (
          <mesh key={`lounge-col-${i}`} position={[cx, 2.5, L / 2 + 6.8]} castShadow>
            <boxGeometry args={[0.3, 5, 0.3]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        ))}
        {/* Warm Interior Lighting at Night */}
        {isNight && (
          <pointLight position={[0, 3.5, 0]} intensity={25} distance={25} color="#fed7aa" decay={2} />
        )}
      </group>
    );
  };

  // 18. VCET Campus Generator Room & Power Substation (Enterable Powerhouse)
  const renderGeneratorRoom = () => {
    const W = building.dimensions.outerWidth || 16;
    const L = building.dimensions.outerLength || 10;
    const H = building.dimensions.height || 4.8;

    return (
      <group>
        <EnterableBuildingShell
          width={W}
          length={L}
          height={H}
          walkableHeight={H}
          floorCount={1}
          wallMaterial={wallWhiteMat}
          floorMaterial={MAT_FLOOR_GRANITE}
          doors={{ south: true }}
          doorWidth={4.6}
          hasStaircase={false}
        >
          {/* Interior Switchgear Control Panels */}
          <mesh position={[-4.5, 1.1, -2.5]} material={MAT_METAL_DARK} castShadow>
            <boxGeometry args={[3.2, 2.2, 1.1]} />
          </mesh>
          <mesh position={[4.5, 1.1, -2.5]} material={MAT_METAL_DARK} castShadow>
            <boxGeometry args={[3.2, 2.2, 1.1]} />
          </mesh>
          <mesh position={[0, H - 0.4, 0]} material={MAT_CEILING_LED} userData={{ noCollide: true }}>
            <boxGeometry args={[4.5, 0.06, 0.8]} />
          </mesh>
        </EnterableBuildingShell>

        {/* Industrial Concrete Slab Roof with Overhang */}
        <mesh position={[0, H + 0.3, 0]} castShadow material={slateRoofMaterial}>
          <boxGeometry args={[W + 1.5, 0.6, L + 1.5]} />
        </mesh>

        {/* Rolled-up Center Shutter Header + Right Closed Shutter Door */}
        <mesh position={[0, H * 0.82, L / 2 + 0.05]} userData={{ noCollide: true }}>
          <boxGeometry args={[4.6, 0.7, 0.1]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[W * 0.32, H * 0.4, L / 2 + 0.05]}>
          <boxGeometry args={[3.6, H * 0.75, 0.1]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>

        {/* Acoustic Ventilation Louver Panels on Sides */}
        {[-W / 2 - 0.05, W / 2 + 0.05].map((lx, li) => (
          <mesh key={`gen-louver-${li}`} position={[lx, H * 0.55, 0]}>
            <boxGeometry args={[0.1, H * 0.5, L * 0.6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}

        {/* Yellow-and-Black Hazard Safety Warning Stripe */}
        <mesh position={[0, 0.2, L / 2 + 0.06]} userData={{ noCollide: true }}>
          <boxGeometry args={[W - 0.5, 0.35, 0.05]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} />
        </mesh>

        {/* Electrical Caution / Danger Board */}
        <mesh position={[0, H * 0.78, L / 2 + 0.08]}>
          <boxGeometry args={[3.2, 0.9, 0.05]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>

        {/* Twin Exterior Heavy-Duty Diesel Generator (DG) Acoustic Units */}
        {[-3.5, 3.5].map((gx, gi) => (
          <group key={`dg-unit-${gi}`} position={[gx, 1.4, -L / 2 - 2.8]}>
            {/* DG Enclosure Body (Industrial Green / Slate) */}
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <boxGeometry args={[3.2, 2.6, 4.2]} />
              <meshStandardMaterial color="#15803d" metalness={0.6} roughness={0.4} />
            </mesh>
            {/* Intake Air Grill */}
            <mesh position={[0, 0.3, -2.15]}>
              <boxGeometry args={[2.4, 1.6, 0.1]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            {/* Vertical Chrome/Dark Silencer Exhaust Stack */}
            <mesh position={[0.8, 2.4, 0.8]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 2.2, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Rain Cap on exhaust stack */}
            <mesh position={[0.8, 3.5, 0.8]}>
              <coneGeometry args={[0.3, 0.3, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Transformer Enclosure Safety Fencing */}
        <mesh position={[0, 1.2, -L / 2 - 5.5]} receiveShadow>
          <boxGeometry args={[W + 2, 2.4, 0.1]} />
          <meshStandardMaterial color="#475569" wireframe={true} />
        </mesh>

        {/* Night Security / Hazard Floodlights */}
        {isNight && (
          <>
            <pointLight position={[0, H + 0.8, L / 2 + 1]} intensity={18} distance={20} color="#fef08a" decay={2} />
            <pointLight position={[0, 3.5, -L / 2 - 3]} intensity={14} distance={18} color="#38bdf8" decay={2} />
          </>
        )}
      </group>
    );
  };

  const renderDefaultBox = () => {
    const dim = building.dimensions;
    return (
      <mesh position={[0, dim.height / 2, 0]} castShadow receiveShadow material={wallWhiteMat}>
        <boxGeometry args={[dim.outerWidth, dim.height, dim.outerLength]} />
      </mesh>
    );
  };

  const labelHeight = Math.max(building.dimensions.height + 4, 8);

  return (
    <group
      position={building.position}
      rotation={building.rotation}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {renderGeometry()}

      {/* Selected / Hover Halo */}
      {interactive && (isSelected || activeHover) && (
        <mesh
          position={[0, building.dimensions.height / 2, 0]}
          material={highlightMaterial}
          userData={{ noCollide: true }}
        >
          <boxGeometry
            args={[
              building.dimensions.outerWidth + 1.5,
              building.dimensions.height + 1.5,
              building.dimensions.outerLength + 1.5,
            ]}
          />
        </mesh>
      )}

      {/* 3D Floating Name Tag */}
      {showLabel && (
        <Html
          position={[0, labelHeight, 0]}
          center
          distanceFactor={90}
          occlude={false}
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            transition: 'all 0.2s ease',
            opacity: isSelected ? 1 : activeHover ? 0.95 : 0.8,
            transform: isSelected ? 'scale(1.15)' : 'scale(1.0)',
          }}
        >
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              isSelected
                ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-300 ring-offset-2 ring-offset-slate-950'
                : activeHover
                ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                : 'bg-slate-900/85 text-slate-200 border border-slate-700/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {building.name}
          </div>
        </Html>
      )}
    </group>
  );
};
