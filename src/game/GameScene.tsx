'use client';

import React from 'react';
import * as THREE from 'three';
import { PlayerController } from './player/PlayerController';
import { WeaponSystem } from './weapons/WeaponSystem';
import { RemotePlayers } from './network/RemotePlayers';
import { InvasionSystem } from './invasion/InvasionSystem';

interface GameSceneProps {
  campusWorldRef: React.RefObject<THREE.Group | null>;
}

/**
 * Modular 3D Game Scene overlay mounted inside CampusCanvas when mode === 'game'.
 * Leaves the underlying VCET campus geometry, lighting, and vegetation intact.
 */
export const GameScene: React.FC<GameSceneProps> = ({ campusWorldRef }) => {
  return (
    <group name="vcet-game-scene">
      <PlayerController campusWorldRef={campusWorldRef} />
      <WeaponSystem />
      <RemotePlayers />
      <InvasionSystem />
    </group>
  );
};
