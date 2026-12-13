/**
 * VCET Campus Arena Configuration
 * Central source of truth for spawn points, playable perimeter bounds,
 * and tactical cover / jump-pad placements.
 */

/**
 * @typedef {'energy-barrier' | 'supply-crate' | 'jump-pad'} CoverPropType
 */

/**
 * @typedef {Object} ArenaSpawnPoint
 * @property {string} id
 * @property {string} label
 * @property {[number, number, number]} position - Feet position on ground [x, y, z]
 * @property {number} yaw - Facing angle in radians (0 faces North / -Z)
 */

/**
 * @typedef {Object} CoverPropConfig
 * @property {string} id
 * @property {CoverPropType} type
 * @property {[number, number, number]} position
 * @property {number} [rotationY]
 * @property {[number, number, number]} [size]
 * @property {string} [color]
 * @property {number} [boostVelocity]
 * @property {number} [radius]
 */

/** @type {ArenaSpawnPoint[]} */
export const ARENA_SPAWN_POINTS = [
  {
    id: 'central-courtyard-plaza',
    label: 'Central Courtyard Plaza',
    position: [-20, 0.05, 42],
    yaw: -0.78, // Facing Northeast toward VCET Main Block
  },
  {
    id: 'promenade-north',
    label: 'Central Promenade North',
    position: [-20, 0.05, 12],
    yaw: Math.PI, // Facing South down Promenade
  },
  {
    id: 'gate-2-approach',
    label: 'Gate 2 Approach Plaza',
    position: [-20, 0.05, 68],
    yaw: 0, // Facing North into Arena
  },
  {
    id: 'front-connector-west',
    label: 'Front Connector West',
    position: [0, 0.05, 33],
    yaw: -Math.PI / 2, // Facing East along Front Avenue
  },
  {
    id: 'front-connector-east',
    label: 'Front Connector East',
    position: [55, 0.05, 33],
    yaw: Math.PI / 2, // Facing West along Front Avenue
  },
  {
    id: 'west-spine-courts',
    label: 'Basketball Courts South',
    position: [-57, 0.05, 42],
    yaw: -0.5, // Facing Northeast toward Courts & Promenade
  },
  {
    id: 'gate-1-avenue',
    label: 'Gate 1 Entrance Avenue',
    position: [115, 0.05, 45],
    yaw: 0.9, // Facing Northwest toward L-Block & Main Block
  },
  {
    id: 'sports-ground-south',
    label: 'Sports Ground South',
    position: [-92, 0.08, -45],
    yaw: 0, // Facing North across Athletic Field
  },
  {
    id: 'north-spine-mid',
    label: 'North Spine Road',
    position: [-15, 0.05, -55],
    yaw: 0.25, // Facing South/Southwest
  },
  {
    id: 'north-hostel-loop',
    label: 'North Hostel Loop',
    position: [-32, 0.05, -120],
    yaw: Math.PI, // Facing South toward Sports Ground
  },
];

/**
 * Playable campus perimeter bounds (in meters).
 * Used to generate invisible boundary walls around the campus.
 */
export const ARENA_BOUNDS = {
  minX: -186,
  maxX: 134,
  minZ: -192,
  maxZ: 100,
  wallHeight: 80,
  wallThickness: 2,
};

/**
 * Derive 4 axis-aligned invisible perimeter boundary walls from ARENA_BOUNDS.
 */
export function getPerimeterBoundaryWalls() {
  const { minX, maxX, minZ, maxZ, wallHeight, wallThickness } = ARENA_BOUNDS;
  const spanX = maxX - minX + wallThickness * 2;
  const spanZ = maxZ - minZ + wallThickness * 2;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const halfT = wallThickness / 2;

  return [
    {
      id: 'boundary-north',
      position: /** @type {[number, number, number]} */ ([centerX, wallHeight / 2, minZ - halfT]),
      size: /** @type {[number, number, number]} */ ([spanX, wallHeight, wallThickness]),
    },
    {
      id: 'boundary-south',
      position: /** @type {[number, number, number]} */ ([centerX, wallHeight / 2, maxZ + halfT]),
      size: /** @type {[number, number, number]} */ ([spanX, wallHeight, wallThickness]),
    },
    {
      id: 'boundary-west',
      position: /** @type {[number, number, number]} */ ([minX - halfT, wallHeight / 2, centerZ]),
      size: /** @type {[number, number, number]} */ ([wallThickness, wallHeight, spanZ]),
    },
    {
      id: 'boundary-east',
      position: /** @type {[number, number, number]} */ ([maxX + halfT, wallHeight / 2, centerZ]),
      size: /** @type {[number, number, number]} */ ([wallThickness, wallHeight, spanZ]),
    },
  ];
}

/**
 * Tactical cover props and jump pads placed in open VCET courtyard spaces.
 * All props placed here automatically register with BVH collision & hitscan raycasting.
 * @type {CoverPropConfig[]}
 */
export const ARENA_COVER_PROPS = [
  // Central Courtyard Plaza (Main Block & Promenade Hub)
  {
    id: 'barrier-promenade-center',
    type: 'energy-barrier',
    position: [-21, 0, 27],
    rotationY: 0,
    size: [4.8, 1.45, 0.55],
    color: '#38bdf8',
  },
  {
    id: 'barrier-promenade-south',
    type: 'energy-barrier',
    position: [-20, 0, 55],
    rotationY: 0.25,
    size: [4.8, 1.45, 0.55],
    color: '#38bdf8',
  },
  {
    id: 'crate-plaza-west',
    type: 'supply-crate',
    position: [-28, 0, 36],
    rotationY: 0.35,
    size: [2.4, 1.5, 2.4],
    color: '#f59e0b',
  },
  {
    id: 'crate-plaza-east',
    type: 'supply-crate',
    position: [-10, 0, 32],
    rotationY: -0.2,
    size: [2.2, 1.4, 2.2],
    color: '#10b981',
  },

  // Front Connector Avenue (Main Block <-> L-Block Sightline)
  {
    id: 'barrier-front-mid',
    type: 'energy-barrier',
    position: [15, 0, 33],
    rotationY: Math.PI / 2,
    size: [5.0, 1.45, 0.55],
    color: '#38bdf8',
  },
  {
    id: 'crate-front-stack',
    type: 'supply-crate',
    position: [36, 0, 33],
    rotationY: 0.15,
    size: [2.6, 1.75, 2.6],
    color: '#f59e0b',
  },
  {
    id: 'barrier-lblock-plaza',
    type: 'energy-barrier',
    position: [70, 0, 33],
    rotationY: Math.PI / 2,
    size: [4.8, 1.45, 0.55],
    color: '#38bdf8',
  },

  // Western Driveway & Sports Courts Approach
  {
    id: 'barrier-courts-approach',
    type: 'energy-barrier',
    position: [-36, 0, 42],
    rotationY: Math.PI / 2,
    size: [4.6, 1.45, 0.55],
    color: '#38bdf8',
  },
  {
    id: 'crate-courts-flank',
    type: 'supply-crate',
    position: [-50, 0, 45],
    rotationY: 0.5,
    size: [2.2, 1.45, 2.2],
    color: '#f59e0b',
  },

  // Sports Ground Open Arena Cover
  {
    id: 'barrier-sports-south',
    type: 'energy-barrier',
    position: [-80, 0.05, -70],
    rotationY: -0.4,
    size: [5.2, 1.5, 0.6],
    color: '#38bdf8',
  },
  {
    id: 'crate-sports-center',
    type: 'supply-crate',
    position: [-90, 0.05, -90],
    rotationY: 0.78,
    size: [2.8, 1.8, 2.8],
    color: '#10b981',
  },
  {
    id: 'barrier-sports-north',
    type: 'energy-barrier',
    position: [-80, 0.05, -110],
    rotationY: 0.4,
    size: [5.2, 1.5, 0.6],
    color: '#38bdf8',
  },

  // North Spine & Hostel Corridor
  {
    id: 'crate-north-spine',
    type: 'supply-crate',
    position: [-15, 0, -35],
    rotationY: 0.2,
    size: [2.4, 1.5, 2.4],
    color: '#f59e0b',
  },

  // Tactical Jump Pads (Verticality & Fast Rotations)
  {
    id: 'jumppad-plaza-main',
    type: 'jump-pad',
    position: [-14, 0, 44],
    radius: 1.65,
    boostVelocity: 17.5,
    color: '#22d3ee',
  },
  {
    id: 'jumppad-front-avenue',
    type: 'jump-pad',
    position: [26, 0, 38],
    radius: 1.65,
    boostVelocity: 18.5,
    color: '#34d399',
  },
  {
    id: 'jumppad-sports-field',
    type: 'jump-pad',
    position: [-72, 0.05, -88],
    radius: 1.75,
    boostVelocity: 17.5,
    color: '#22d3ee',
  },
];
