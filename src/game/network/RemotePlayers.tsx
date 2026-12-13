'use client';

import React from 'react';
import { Html } from '@react-three/drei';
import { useGame } from '../state/GameContext';

export const RemotePlayers: React.FC = () => {
  const { remotePlayers } = useGame();

  if (remotePlayers.length === 0) return null;

  return (
    <group>
      {remotePlayers.map((player) => {
        if (!player.isAlive) return null;
        const hpRatio = Math.max(0, Math.min(1, player.health / player.maxHealth));

        return (
          <group
            key={player.id}
            position={player.position}
            rotation={[0, player.yaw, 0]}
          >
            {/* Torso */}
            <mesh position={[0, 0.95, 0]} castShadow>
              <capsuleGeometry args={[0.32, 0.85, 6, 12]} />
              <meshStandardMaterial
                color={player.team === 'bravo' ? '#ef4444' : '#38bdf8'}
                roughness={0.5}
              />
            </mesh>

            {/* Head */}
            <mesh position={[0, 1.65, 0]} castShadow>
              <sphereGeometry args={[0.24, 12, 12]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
            </mesh>

            {/* Floating Name & HP Bar */}
            <Html position={[0, 2.25, 0]} center distanceFactor={25}>
              <div className="px-2 py-1 rounded-md bg-slate-950/85 border border-slate-700 text-[10px] text-white font-semibold whitespace-nowrap pointer-events-none">
                <div className="text-center mb-0.5">{player.name}</div>
                <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${hpRatio * 100}%` }}
                  />
                </div>
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
};
