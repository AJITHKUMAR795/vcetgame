'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { CampusLighting } from '@/components/Lighting/CampusLighting';
import { GroundAndRoads } from './GroundAndRoads';
import { VegetationAndProps } from './VegetationAndProps';
import { SurroundingContext } from '@/components/Building/SurroundingContext';
import { BuildingMesh } from '@/components/Building/BuildingMesh';
import { RouteRenderer } from '@/components/Navigation/RouteRenderer';
import { CameraController } from '@/components/CameraControls/CameraController';
import { GameScene } from '@/game/GameScene';
import { ArenaProps } from '@/game/arena/ArenaProps';
import { AppMode, GraphicsQuality } from '@/game/types';
import { Building, NavigationRoute, RoadSegment, TreeItem } from '@/types/campus';
import { SolarState } from '@/utils/solarTime';

const GraphicsSync: React.FC<{ isHighGraphics: boolean; isExplorer: boolean }> = ({
  isHighGraphics,
  isExplorer,
}) => {
  const { gl } = useThree();

  useEffect(() => {
    const isTouchViewport =
      typeof window !== 'undefined' &&
      ((window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
        window.innerWidth < 900);
    gl.shadowMap.enabled = isHighGraphics && !isTouchViewport;
    gl.shadowMap.needsUpdate = true;
    const maxDpr = isTouchViewport ? 1.2 : isHighGraphics ? (isExplorer ? 2 : 1.35) : 1;
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }, [gl, isHighGraphics, isExplorer]);

  return null;
};

interface CampusCanvasProps {
  mode: AppMode;
  graphicsQuality?: GraphicsQuality;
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
  graphicsQuality = 'high',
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
  const isHighGraphics = isExplorer || graphicsQuality === 'high';
  const campusWorldRef = useRef<THREE.Group>(null);

  return (
    <div className="w-full h-full relative select-none touch-none">
      <Canvas
        shadows={isHighGraphics}
        dpr={isHighGraphics ? (isExplorer ? [1, 2] : [1, 1.35]) : [0.75, 1]}
        camera={{
          position: [-20, 160, 220],
          fov: 45,
          near: 1,
          far: 2000,
        }}
        gl={{
          antialias: isHighGraphics,
          powerPreference: 'high-performance',
          alpha: false,
        }}
      >
        <GraphicsSync isHighGraphics={isHighGraphics} isExplorer={isExplorer} />
        <Suspense fallback={null}>
          {/* Dynamic Solar Lighting calculated for Erode */}
          <CampusLighting solarState={solarState} shadowMapSize={isExplorer ? 2048 : 1024} />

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
            <SurroundingContext showLabels={isExplorer} />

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
