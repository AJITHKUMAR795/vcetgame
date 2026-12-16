'use client';

import React from 'react';
import { Sky, Stars } from '@react-three/drei';
import { SolarState } from '@/utils/solarTime';

interface CampusLightingProps {
  solarState: SolarState;
  shadowMapSize?: number;
}

export const CampusLighting: React.FC<CampusLightingProps> = ({
  solarState,
  shadowMapSize = 1024,
}) => {
  const isNight = solarState.isNight;

  return (
    <>
      {/* Dynamic Sky when sun is up or twilight */}
      {!isNight && (
        <Sky
          distance={450000}
          sunPosition={solarState.sunPosition}
          turbidity={solarState.skyTurbidity}
          rayleigh={solarState.skyRayleigh}
          mieCoefficient={0.005}
          mieDirectionalG={0.8}
        />
      )}

      {/* Atmospheric Starfield during Erode Night */}
      {isNight && (
        <Stars
          radius={300}
          depth={80}
          count={5000}
          factor={6}
          saturation={0}
          fade
          speed={0.8}
        />
      )}

      {/* Atmospheric Fog */}
      <fog
        attach="fog"
        args={[
          solarState.phase === 'night'
            ? '#030712'
            : solarState.phase === 'golden_hour'
            ? '#7c2d12'
            : solarState.phase === 'dusk' || solarState.phase === 'dawn'
            ? '#1e293b'
            : '#cce5ff',
          90,
          650,
        ]}
      />

      {/* Ambient Lighting */}
      <ambientLight
        intensity={solarState.ambientIntensity}
        color={solarState.ambientColor}
      />

      {/* Main Directional Light: Sun during day/dusk, Moon at night */}
      <directionalLight
        position={isNight ? [100, 180, -60] : solarState.sunPosition}
        intensity={isNight ? 0.45 : solarState.sunIntensity}
        color={isNight ? '#bfdbfe' : solarState.sunColor}
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={10}
        shadow-camera-far={450}
        shadow-camera-left={-180}
        shadow-camera-right={180}
        shadow-camera-top={180}
        shadow-camera-bottom={-180}
        shadow-bias={-0.0005}
      />

      {/* Secondary Fill Moonlight at Night for architectural depth */}
      {isNight && (
        <directionalLight
          position={[-120, 140, 80]}
          intensity={0.2}
          color="#93c5fd"
        />
      )}

      {/* Fill Hemisphere Light */}
      <hemisphereLight
        args={[
          isNight ? '#1e293b' : '#e0f2fe',
          isNight ? '#030712' : '#14532d',
          isNight ? 0.35 : 0.5,
        ]}
      />
    </>
  );
};
