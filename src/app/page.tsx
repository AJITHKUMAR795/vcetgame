'use client';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Navbar } from '@/components/UI/Navbar';
import { BuildingDrawer } from '@/components/BuildingInfo/BuildingDrawer';
import { NavigationModal } from '@/components/Navigation/NavigationModal';
import { TourOverlay } from '@/components/OrientationTour/TourOverlay';
import { FloatingControls } from '@/components/UI/FloatingControls';
import { AboutModal } from '@/components/UI/AboutModal';
import { TimeController } from '@/components/UI/TimeController';
import { GameProvider, useGame } from '@/game/state/GameContext';
import { GameHUD } from '@/game/state/GameHUD';
import { ModeToggle } from '@/game/state/ModeToggle';
import { Building, NavigationRoute, RoadSegment, TreeItem } from '@/types/campus';
import buildingsData from '@/data/buildings.json';
import roadsData from '@/data/roads.json';
import treesData from '@/data/trees.json';
import campusData from '@/data/campus.json';
import tourData from '@/data/tour.json';
import {
  getCurrentErodeTimeDecimal,
  calculateSolarState,
  SolarState,
} from '@/utils/solarTime';

// Dynamically import Canvas to disable SSR for WebGL
const CampusCanvas = dynamic(
  () =>
    import('@/components/CampusScene/CampusCanvas').then((mod) => mod.CampusCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-200">
        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-4" />
        <div className="text-base font-bold text-white tracking-wide">
          Loading VCET 3D Campus Digital Twin...
        </div>
        <div className="text-xs text-slate-400 mt-1">
          Initializing Erode Solar Lighting & Verified Campus Environment
        </div>
      </div>
    ),
  }
);

export default function Home() {
  return (
    <GameProvider initialMode="game">
      <CampusExperience />
    </GameProvider>
  );
}

function CampusExperience() {
  const { mode, settings } = useGame();
  const prevModeRef = useRef(mode);

  // Finalized campus data
  const [buildings] = useState<Building[]>(buildingsData as Building[]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [hoveredBuildingId, setHoveredBuildingId] = useState<string | null>(null);

  const [roads] = useState<RoadSegment[]>(roadsData as RoadSegment[]);
  const [trees] = useState<TreeItem[]>(treesData as TreeItem[]);

  // Erode Solar & Day/Night State
  const [isSyncWithErode, setIsSyncWithErode] = useState<boolean>(true);
  const [currentTimeDecimal, setCurrentTimeDecimal] = useState<number>(() =>
    getCurrentErodeTimeDecimal()
  );

  // Sync clock with live Erode wall-clock time every 10 seconds if enabled
  useEffect(() => {
    if (!isSyncWithErode) return;
    const updateErodeTime = () => {
      setCurrentTimeDecimal(getCurrentErodeTimeDecimal());
    };
    updateErodeTime();
    const interval = setInterval(updateErodeTime, 10000);
    return () => clearInterval(interval);
  }, [isSyncWithErode]);

  const solarState: SolarState = useMemo(() => {
    return calculateSolarState(currentTimeDecimal);
  }, [currentTimeDecimal]);

  // UI Modal States
  const [isTimeOpen, setIsTimeOpen] = useState<boolean>(false);
  const [isTouring, setIsTouring] = useState<boolean>(false);
  const [currentTourStopIndex, setCurrentTourStopIndex] = useState<number>(0);
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [navigationDestId, setNavigationDestId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<NavigationRoute | null>(null);
  const [isAboutOpen, setIsAboutOpen] = useState<boolean>(false);

  // Camera Target Animation State
  const [cameraTargetState, setCameraTargetState] = useState<{
    position: [number, number, number];
    target: [number, number, number];
    duration?: number;
  } | null>(null);

  // Selected building record
  const selectedBuilding = useMemo(() => {
    return buildings.find((b) => b.id === selectedBuildingId) || null;
  }, [buildings, selectedBuildingId]);

  // Handle building selection
  const handleSelectBuilding = useCallback(
    (id: string) => {
      setSelectedBuildingId(id);
      const b = buildings.find((item) => item.id === id);
      if (b) {
        const camY = Math.max(b.dimensions.height + 25, 30);
        const camZ = b.position[2] + Math.max(b.dimensions.outerLength / 2 + 45, 55);
        const camX = b.position[0] + 15;

        setCameraTargetState({
          position: [camX, camY, camZ],
          target: [b.position[0], b.dimensions.height * 0.4, b.position[2]],
          duration: 1.6,
        });
      }
    },
    [buildings]
  );

  // Time Scrubbing Callback
  const handleTimeChange = useCallback((newDecimalHour: number) => {
    setIsSyncWithErode(false); // Switch to manual control when scrubbing
    setCurrentTimeDecimal(newDecimalHour);
  }, []);

  // Return to Real-Time Sunlight View (Live Erode IST)
  const handleResetToRealTimeSunlight = useCallback(() => {
    setIsSyncWithErode(true);
    setCurrentTimeDecimal(getCurrentErodeTimeDecimal());
  }, []);

  // Camera Presets
  const handleSetCameraPreset = useCallback(
    (preset: 'aerialDefault' | 'topDown' | 'entranceView' | 'groundLevel') => {
      const presets = campusData.cameraPresets as any;
      if (presets[preset]) {
        setCameraTargetState({
          position: presets[preset].position as [number, number, number],
          target: presets[preset].target as [number, number, number],
          duration: 1.8,
        });
      }
    },
    []
  );

  // Reset Camera to Aerial Default View
  const handleResetCamera = useCallback(() => {
    handleSetCameraPreset('aerialDefault');
    setSelectedBuildingId(null);
  }, [handleSetCameraPreset]);

  // Open Navigation Modal
  const handleOpenNavigation = useCallback((destinationId?: string) => {
    setNavigationDestId(destinationId || null);
    setIsNavigating(true);
  }, []);

  // Focus camera along navigation route
  const handleFocusRoute = useCallback(
    (route: NavigationRoute) => {
      setActiveRoute(route);
      if (route.pathNodes && route.pathNodes.length > 0) {
        const midIdx = Math.floor(route.pathNodes.length / 2);
        const midPoint = route.pathNodes[midIdx];
        setCameraTargetState({
          position: [midPoint.localX + 20, 75, midPoint.localZ + 75],
          target: [midPoint.localX, 0, midPoint.localZ],
          duration: 2.0,
        });
      }
    },
    []
  );

  // Guided Campus Orientation Tour Handlers
  const handleStartTour = useCallback(() => {
    setIsTouring(true);
    setCurrentTourStopIndex(0);
    const firstStop = tourData[0];
    if (firstStop) {
      setSelectedBuildingId(firstStop.buildingId);
      setCameraTargetState({
        position: firstStop.cameraPosition as [number, number, number],
        target: firstStop.cameraTarget as [number, number, number],
        duration: 2.0,
      });
    }
  }, []);

  const handleNextTourStop = useCallback(() => {
    const nextIdx = (currentTourStopIndex + 1) % tourData.length;
    setCurrentTourStopIndex(nextIdx);
    const stop = tourData[nextIdx];
    setSelectedBuildingId(stop.buildingId);
    setCameraTargetState({
      position: stop.cameraPosition as [number, number, number],
      target: stop.cameraTarget as [number, number, number],
      duration: 2.2,
    });
  }, [currentTourStopIndex]);

  const handlePrevTourStop = useCallback(() => {
    const prevIdx =
      (currentTourStopIndex - 1 + tourData.length) % tourData.length;
    setCurrentTourStopIndex(prevIdx);
    const stop = tourData[prevIdx];
    setSelectedBuildingId(stop.buildingId);
    setCameraTargetState({
      position: stop.cameraPosition as [number, number, number],
      target: stop.cameraTarget as [number, number, number],
      duration: 2.2,
    });
  }, [currentTourStopIndex]);

  const handleSelectTourStop = useCallback((index: number) => {
    setCurrentTourStopIndex(index);
    const stop = tourData[index];
    setSelectedBuildingId(stop.buildingId);
    setCameraTargetState({
      position: stop.cameraPosition as [number, number, number],
      target: stop.cameraTarget as [number, number, number],
      duration: 2.2,
    });
  }, []);

  const handleExitTour = useCallback(() => {
    setIsTouring(false);
    handleResetCamera();
  }, [handleResetCamera]);

  // Restore aerial camera view when switching from Game Mode -> Explorer Mode
  useEffect(() => {
    if (prevModeRef.current === 'game' && mode === 'explorer') {
      handleResetCamera();
    }
    prevModeRef.current = mode;
  }, [mode, handleResetCamera]);

  const isExplorer = mode === 'explorer';

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-slate-950 font-sans">
      {/* 3D Canvas Viewport */}
      <CampusCanvas
        mode={mode}
        graphicsQuality={settings.graphicsQuality}
        buildings={buildings}
        selectedBuildingId={selectedBuildingId}
        hoveredBuildingId={hoveredBuildingId}
        onSelectBuilding={handleSelectBuilding}
        onHoverBuilding={setHoveredBuildingId}
        roads={roads}
        trees={trees}
        solarState={solarState}
        cameraTargetState={cameraTargetState}
        activeRoute={activeRoute}
        isTouring={isTouring}
      />

      {/* Game Mode HUD */}
      {!isExplorer && (
        <GameHUD
          solarState={solarState}
          onToggleTimePanel={() => setIsTimeOpen((prev) => !prev)}
        />
      )}

      {/* Explorer Mode UI */}
      {isExplorer && (
        <>
          {/* Top Navigation Bar */}
          <Navbar
            buildings={buildings}
            solarState={solarState}
            isSyncWithErode={isSyncWithErode}
            onSelectBuilding={handleSelectBuilding}
            onOpenNavigation={handleOpenNavigation}
            onStartTour={handleStartTour}
            onOpenAbout={() => setIsAboutOpen(true)}
            onToggleTime={() => setIsTimeOpen((prev) => !prev)}
            onResetToRealTimeSunlight={handleResetToRealTimeSunlight}
            modeToggleSlot={<ModeToggle />}
          />

          {/* Building Information Drawer */}
          <BuildingDrawer
            building={selectedBuilding}
            onClose={() => setSelectedBuildingId(null)}
            onStartNavigation={(destId) => {
              handleOpenNavigation(destId);
            }}
            onSelectNearby={handleSelectBuilding}
          />

          {/* Walking Navigation Modal */}
          {isNavigating && (
            <NavigationModal
              buildings={buildings}
              initialDestinationId={navigationDestId || selectedBuildingId}
              onClose={() => {
                setIsNavigating(false);
                setActiveRoute(null);
              }}
              onRouteCalculated={setActiveRoute}
              onFocusRoute={handleFocusRoute}
            />
          )}

          {/* Virtual Campus Orientation Tour Overlay */}
          {isTouring && (
            <TourOverlay
              currentStopIndex={currentTourStopIndex}
              onNext={handleNextTourStop}
              onPrev={handlePrevTourStop}
              onExit={handleExitTour}
              onSelectStop={handleSelectTourStop}
            />
          )}

          {/* Floating Controls */}
          <FloatingControls
            solarState={solarState}
            isSyncWithErode={isSyncWithErode}
            onToggleTime={() => setIsTimeOpen((prev) => !prev)}
            onResetToRealTimeSunlight={handleResetToRealTimeSunlight}
            onResetCamera={handleResetCamera}
            onSetCameraPreset={handleSetCameraPreset}
            onStartTour={handleStartTour}
            onToggleNavigation={() => setIsNavigating((prev) => !prev)}
            onOpenAbout={() => setIsAboutOpen(true)}
            isTouring={isTouring}
          />

          {/* Institutional About / Attribution Modal */}
          <AboutModal
            isOpen={isAboutOpen}
            onClose={() => setIsAboutOpen(false)}
          />
        </>
      )}

      {/* Erode Solar & Sunlight Controller (Available in Both Modes) */}
      <TimeController
        solarState={solarState}
        isSyncWithErode={isSyncWithErode}
        onToggleSync={() => setIsSyncWithErode((prev) => !prev)}
        onResetToRealTimeSunlight={handleResetToRealTimeSunlight}
        onTimeChange={handleTimeChange}
        isOpen={isTimeOpen}
        onClose={() => setIsTimeOpen(false)}
      />
    </main>
  );
}
