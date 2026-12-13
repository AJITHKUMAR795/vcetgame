import { ARENA_BOUNDS, ARENA_SPAWN_POINTS } from '../mapConfig';
import { Vec3 } from '../types';

export const PLAYER_PHYSICS = {
  eyeHeight: 1.68,
  playerRadius: 0.45,
  playerHeight: 1.8,
  maxStepHeight: 0.65,
  walkSpeed: 8.0,
  sprintSpeed: 13.0,
  groundAccel: 18.0,
  airAccel: 5.5,
  jumpVelocity: 7.8,
  gravity: 21.5,
  coyoteTimeSec: 0.11,
  jumpBufferSec: 0.12,
  groundY: 0,
  mouseSensitivity: 0.0021,
  maxPitch: Math.PI / 2 - 0.08,
  campusBounds: ARENA_BOUNDS,
} as const;

export interface SpawnPoint {
  id: string;
  label: string;
  position: Vec3; // Feet position on ground (y = 0)
  yaw: number; // Radians (0 faces -Z North toward Main Block)
}

export const CAMPUS_SPAWN_POINTS: SpawnPoint[] = ARENA_SPAWN_POINTS;

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Clamp player horizontal position within playable campus boundaries.
 */
export function clampToCampusBounds(x: number, z: number): { x: number; z: number } {
  const { minX, maxX, minZ, maxZ } = PLAYER_PHYSICS.campusBounds;
  const pad = PLAYER_PHYSICS.playerRadius;
  return {
    x: Math.max(minX + pad, Math.min(maxX - pad, x)),
    z: Math.max(minZ + pad, Math.min(maxZ - pad, z)),
  };
}

export function pointInsideAABB(x: number, y: number, z: number, box: AABBCollider): boolean {
  return (
    x >= box.minX &&
    x <= box.maxX &&
    y >= box.minY &&
    y <= box.maxY &&
    z >= box.minZ &&
    z <= box.maxZ
  );
}
