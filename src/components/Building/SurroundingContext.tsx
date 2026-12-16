'use client';

import React from 'react';
import { Html } from '@react-three/drei';

interface SurroundingContextProps {
  showLabels?: boolean;
}

export const SurroundingContext: React.FC<SurroundingContextProps> = ({
  showLabels = true,
}) => {
  return (
    <group>
      {/* 1. Vellalar College For Women (Placed safely outside playable arena perimeter, non-colliding backdrop) */}
      <group position={[185, 0, -50]}>
        <mesh position={[0, 7, 0]} castShadow receiveShadow userData={{ noCollide: true }}>
          <boxGeometry args={[65, 14, 130]} />
          <meshStandardMaterial color="#475569" transparent opacity={0.3} roughness={0.9} />
        </mesh>
        {showLabels && (
          <Html position={[0, 20, 0]} center distanceFactor={115}>
            <div className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-[10px] text-slate-400 font-medium whitespace-nowrap pointer-events-none">
              Vellalar College For Women (Neighbor Context)
            </div>
          </Html>
        )}
      </group>

      {/* 3. Bharathi Vidya Bhavan Hr. Mat. School (Placed north outside Girls Hostel & arena bounds, non-colliding backdrop) */}
      <group position={[65, 0, -242]}>
        <mesh position={[0, 6, 0]} castShadow receiveShadow userData={{ noCollide: true }}>
          <boxGeometry args={[85, 12, 55]} />
          <meshStandardMaterial color="#475569" transparent opacity={0.3} roughness={0.9} />
        </mesh>
        {showLabels && (
          <Html position={[0, 16, 0]} center distanceFactor={115}>
            <div className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-[10px] text-slate-400 font-medium whitespace-nowrap pointer-events-none">
              Bharathi Vidya Bhavan Hr. Mat. School (Neighbor Context)
            </div>
          </Html>
        )}
      </group>
    </group>
  );
};
