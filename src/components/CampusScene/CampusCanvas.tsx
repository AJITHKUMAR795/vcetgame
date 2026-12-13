'use client';

import React, { Suspense, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { CampusLighting } from '@/components/Lighting/CampusLighting';
import { GroundAndRoads } from './GroundAndRoads';
import { VegetationAndProps } from './VegetationAndProps';
import { SurroundingContext } from '@/components/Building/SurroundingContext';
import { BuildingMesh } from '@/components/Building/BuildingMesh';
import { RouteRenderer } from '@/components/Navigation/RouteRenderer';
import { CameraController } from '@/components/CameraControls/CameraController';
import { GameScene } from '@/game/GameScene';
import { ArenaProps } from '@/game/arena/ArenaProps';
import { AppMode } from '@/game/types';
import { Building, NavigationRoute, RoadSegment, TreeItem } from '@/types/campus';
import { SolarState } from '@/utils/solarTime';

interface CampusCanvasProps {
  mode: AppMode;
  buildings: Building[];
  selectedBuildingId: string | null;
  hoveredBuildingId: string | null;
  onSelectBuilding: (id: string) => void;
  onHoverBuilding: (id: string | null) => void;
  roads: RoadSegment[];
  trees: TreeItem[];
  solarState: SolarState;
  cameraTargetState: {
    position: [number, number, number];
    target: [number, number, number];
    duration?: number;
  } | null;
  activeRoute: NavigationRoute | null;
  isTouring: boolean;
}

export const CampusCanvas: React.FC<CampusCanvasProps> = ({
  mode,
  buildings,
  selectedBuildingId,
  hoveredBuildingId,
  onSelectBuilding,
  onHoverBuilding,
  roads,
  trees,
  solarState,
  cameraTargetState,
  activeRoute,
  isTouring,
}) => {
  const isExplorer = mode === 'explorer';
  const campusWorldRef = useRef<THREE.Group>(null);

  return (
    <div className="w-full h-full relative select-none">
      <Canvas
        shadows
        camera={{
          position: [-20, 160, 220],
          fov: 45,
          near: 1,
          far: 2000,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false,
        }}
      >
        <Suspense fallback={null}>
          {/* Dynamic Solar Lighting calculated for Erode */}
          <CampusLighting solarState={solarState} />

          {/* Static Campus World Geometry (Shared Visuals + BVH Collision Source) */}
          <group ref={campusWorldRef} name="campus-static-world">
            {/* Terrain, Roadways, and Crosswalks */}
            <GroundAndRoads roads={roads} />

            {/* Campus Trees & Streetlights */}
            <VegetationAndProps
              isNight={solarState.isNight}
              trees={trees}
            />

            {/* Simplified Surrounding Institutions (VCW, BVB) */}
            <SurroundingContext />

            {/* Campus Buildings */}
            {buildings.map((b) => (
              <BuildingMesh
                key={b.id}
                building={b}
                isSelected={isExplorer && b.id === selectedBuildingId}
                isHovered={isExplorer && b.id === hoveredBuildingId}
                onSelect={onSelectBuilding}
                onHover={onHoverBuilding}
                isNight={solarState.isNight}
                interactive={isExplorer}
                showLabel={isExplorer}
              />
            ))}

            {/* Game Mode Tactical Cover Props, Jump Pads & Invisible Boundary Walls */}
            {!isExplorer && <ArenaProps />}
          </group>

          {/* Active Navigation Route (Explorer Mode) */}
          {isExplorer && <RouteRenderer route={activeRoute} />}

          {/* Mode-Specific Controller & Scene */}
          {isExplorer ? (
            <CameraController
              cameraTargetState={cameraTargetState}
              isTouring={isTouring}
            />
          ) : (
            <GameScene campusWorldRef={campusWorldRef} />
          )}
        </Suspense>
      </Canvas>
    </div>
  );
};
