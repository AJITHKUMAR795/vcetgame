/**
 * Shared AI Bot / Invasion Mode engine for both Node.js Socket.io co-op server
 * and client-side solo offline play. Pure math, zero DOM/Three dependencies.
 */

export const BOT_BODY_DAMAGE = 25;
export const BOT_CRIT_DAMAGE = 50;
export const WAVE_INTERMISSION_MS = 3500;

/**
 * Build oriented bounding boxes (OBBs) from campus buildings.json + arena cover props
 * so bots avoid walking through buildings, respect cover, and check line-of-sight.
 */
export function buildCampusObstacles(buildings = [], coverProps = []) {
  const obstacles = [];

  for (const b of buildings) {
    if (!b || !b.position || !b.dimensions) continue;
    // Skip flat ground / open athletic surfaces
    if (
      b.id === 'vcet-sports-ground' ||
      b.id === 'vcet-sports-courts' ||
      (b.dimensions.height || 0) < 1.2
    ) {
      continue;
    }

    const hw = (b.dimensions.outerWidth || 20) / 2 + 0.6;
    const hl = (b.dimensions.outerLength || 20) / 2 + 0.6;
    const rotY = Array.isArray(b.rotation) ? b.rotation[1] || 0 : 0;

    obstacles.push({
      id: b.id,
      cx: b.position[0],
      cz: b.position[2],
      hw,
      hl,
      height: b.dimensions.height || 10,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      cosFwd: Math.cos(rotY),
      sinFwd: Math.sin(rotY),
      kind: 'building',
    });
  }

  for (const p of coverProps) {
    if (!p || p.type === 'jump-pad') continue;
    const size = p.size || [3, 1.5, 1];
    const rotY = p.rotationY || 0;
    obstacles.push({
      id: p.id,
      cx: p.position[0],
      cz: p.position[2],
      hw: size[0] / 2 + 0.35,
      hl: size[2] / 2 + 0.35,
      height: size[1] || 1.5,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      cosFwd: Math.cos(rotY),
      sinFwd: Math.sin(rotY),
      kind: 'cover',
    });
  }

  return obstacles;
}

export function pointInsideObstacle(x, z, obs, pad = 0) {
  const dx = x - obs.cx;
  const dz = z - obs.cz;
  const lx = dx * obs.cos - dz * obs.sin;
  const lz = dx * obs.sin + dz * obs.cos;
  return Math.abs(lx) < obs.hw + pad && Math.abs(lz) < obs.hl + pad;
}

export function resolveCircleAgainstObstacles(pos, radius, obstacles) {
  let x = pos[0];
  let z = pos[2];

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const dx = x - obs.cx;
    const dz = z - obs.cz;
    const lx = dx * obs.cos - dz * obs.sin;
    const lz = dx * obs.sin + dz * obs.cos;

    const clampedX = Math.max(-obs.hw, Math.min(obs.hw, lx));
    const clampedZ = Math.max(-obs.hl, Math.min(obs.hl, lz));

    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq < radius * radius) {
      let pushLx = 0;
      let pushLz = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const pen = radius - dist;
        pushLx = (diffX / dist) * pen;
        pushLz = (diffZ / dist) * pen;
      } else {
        // Inside OBB: push out along nearest local axis
        const penX = obs.hw - Math.abs(lx) + radius;
        const penZ = obs.hl - Math.abs(lz) + radius;
        if (penX < penZ) {
          pushLx = (lx >= 0 ? 1 : -1) * penX;
        } else {
          pushLz = (lz >= 0 ? 1 : -1) * penZ;
        }
      }

      // Rotate local push back to world space
      const wx = pushLx * obs.cosFwd - pushLz * obs.sinFwd;
      const wz = pushLx * obs.sinFwd + pushLz * obs.cosFwd;
      x += wx;
      z += wz;
    }
  }

  return [x, pos[1], z];
}

/**
 * Segment-vs-OBB check on XZ plane (sampling + slab intersection) for fast LOS & bolt occlusion.
 */
export function segmentHitsObstacle(ax, ay, az, bx, by, bz, obstacles) {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.1) return false;

  const steps = Math.max(2, Math.min(40, Math.ceil(dist / 2.0)));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = ax + dx * t;
    const py = ay + (by - ay) * t;
    const pz = az + dz * t;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (py > obs.height + 0.15) continue;
      if (pointInsideObstacle(px, pz, obs, 0)) {
        return true;
      }
    }
  }
  return false;
}

export function getWaveConfig(waveNumber) {
  const w = Math.max(1, waveNumber);
  return {
    wave: w,
    botCount: Math.min(22, 4 + w * 2),
    baseHp: 60 + w * 20,
    speed: Math.min(8.5, 3.8 + w * 0.42),
    fireCooldownMs: Math.max(750, 2000 - w * 140),
    boltSpeed: Math.min(34, 19 + w * 1.4),
    boltDamage: Math.min(24, 10 + w * 2),
  };
}

export function createInvasionState(waveNumber = 1) {
  return {
    wave: waveNumber,
    totalInWave: 0,
    nextWaveAt: null,
    bots: [],
    bolts: [],
    nextBotSeq: 1,
    nextBoltSeq: 1,
  };
}

export function spawnWaveBots(state, waveNumber, spawnPoints, players, obstacles) {
  const cfg = getWaveConfig(waveNumber);
  state.wave = cfg.wave;
  state.totalInWave = cfg.botCount;
  state.nextWaveAt = null;
  state.bots = [];
  state.bolts = [];

  // Sort spawn points farthest from alive players so bots don't spawn on top of players
  const alivePlayers = players.filter((p) => p.isAlive);
  const rankedSpawns = [...spawnPoints].sort((a, b) => {
    if (alivePlayers.length === 0) return 0;
    const minDist = (sp) =>
      Math.min(
        ...alivePlayers.map((pl) =>
          Math.hypot(sp.position[0] - pl.position[0], sp.position[2] - pl.position[2])
        )
      );
    return minDist(b) - minDist(a);
  });

  const pool = rankedSpawns.length > 0 ? rankedSpawns : spawnPoints;

  for (let i = 0; i < cfg.botCount; i++) {
    const sp = pool[i % Math.min(pool.length, 6)];
    const jitterAngle = ((i * 2.39996) % (Math.PI * 2));
    const jitterRadius = 2.0 + (i % 3) * 1.6;
    const rawPos = [
      sp.position[0] + Math.cos(jitterAngle) * jitterRadius,
      sp.position[1],
      sp.position[2] + Math.sin(jitterAngle) * jitterRadius,
    ];
    const safePos = resolveCircleAgainstObstacles(rawPos, 0.85, obstacles);

    const isEnforcer = cfg.wave >= 3 && i % 4 === 3;
    const maxHealth = isEnforcer ? Math.round(cfg.baseHp * 1.55) : cfg.baseHp;

    const patrolTarget =
      spawnPoints[(i + 3) % spawnPoints.length]?.position || safePos;

    state.bots.push({
      id: `bot-${cfg.wave}-${state.nextBotSeq++}`,
      tier: isEnforcer ? 'enforcer' : 'drone',
      position: safePos,
      yaw: sp.yaw || 0,
      health: maxHealth,
      maxHealth,
      speed: isEnforcer ? cfg.speed * 0.86 : cfg.speed,
      fireCooldownMs: isEnforcer
        ? Math.round(cfg.fireCooldownMs * 0.8)
        : cfg.fireCooldownMs,
      lastFiredAt: Date.now() - Math.random() * 1200,
      boltSpeed: cfg.boltSpeed,
      boltDamage: isEnforcer ? cfg.boltDamage + 4 : cfg.boltDamage,
      patrolTarget: [...patrolTarget],
      strafeSign: i % 2 === 0 ? 1 : -1,
      mode: 'patrol',
    });
  }
}

/**
 * Advance all bots & energy bolts by `dt` seconds.
 * Returns { playerHits, killedBots } so caller (server or offline client) can apply damage & VFX.
 */
export function stepInvasionSimulation(
  state,
  dt,
  nowMs,
  players,
  spawnPoints,
  arenaBounds,
  obstacles
) {
  const playerHits = [];
  const alivePlayers = players.filter((p) => p.isAlive);

  // 1. Update AI bots
  for (let i = 0; i < state.bots.length; i++) {
    const bot = state.bots[i];
    if (bot.health <= 0) continue;

    // Find closest player and check LOS
    let target = null;
    let targetDist = Infinity;
    let targetHasLos = false;

    for (let j = 0; j < alivePlayers.length; j++) {
      const pl = alivePlayers[j];
      const d = Math.hypot(
        pl.position[0] - bot.position[0],
        pl.position[2] - bot.position[2]
      );
      if (d > 95) continue;

      const los = !segmentHitsObstacle(
        bot.position[0],
        bot.position[1] + 1.3,
        bot.position[2],
        pl.position[0],
        pl.position[1] + 1.2,
        pl.position[2],
        obstacles
      );

      if (los && (!targetHasLos || d < targetDist)) {
        target = pl;
        targetDist = d;
        targetHasLos = true;
      } else if (!targetHasLos && d < targetDist) {
        target = pl;
        targetDist = d;
      }
    }

    let moveDx = 0;
    let moveDz = 0;

    if (target && targetHasLos) {
      bot.mode = 'engage';
      const dx = target.position[0] - bot.position[0];
      const dz = target.position[2] - bot.position[2];
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const nx = dx / len;
      const nz = dz / len;

      // Face player (-Z forward convention: yaw = atan2(-nx, -nz))
      bot.yaw = Math.atan2(-nx, -nz);

      if (len > 22) {
        // Advance toward player while slightly strafing
        moveDx = nx + -nz * 0.3 * bot.strafeSign;
        moveDz = nz + nx * 0.3 * bot.strafeSign;
      } else if (len < 10) {
        // Backpedal + strafe
        moveDx = -nx * 0.5 + -nz * 0.85 * bot.strafeSign;
        moveDz = -nz * 0.5 + nx * 0.85 * bot.strafeSign;
      } else {
        // Combat strafe
        moveDx = -nz * bot.strafeSign;
        moveDz = nx * bot.strafeSign;
      }

      // Fire visible dodgeable energy bolt
      if (nowMs - bot.lastFiredAt >= bot.fireCooldownMs) {
        bot.lastFiredAt = nowMs;
        const origin = [
          bot.position[0] + nx * 0.7,
          bot.position[1] + 1.28,
          bot.position[2] + nz * 0.7,
        ];
        const aimY = target.position[1] + 1.15 - origin[1];
        const aimDist = Math.max(0.1, Math.hypot(dx, aimY, dz));
        const spread = 0.035;
        const vx =
          (dx / aimDist + (Math.random() - 0.5) * spread) * bot.boltSpeed;
        const vy =
          (aimY / aimDist + (Math.random() - 0.5) * spread * 0.4) *
          bot.boltSpeed;
        const vz =
          (dz / aimDist + (Math.random() - 0.5) * spread) * bot.boltSpeed;

        state.bolts.push({
          id: `bolt-${state.nextBoltSeq++}`,
          botId: bot.id,
          position: origin,
          velocity: [vx, vy, vz],
          damage: bot.boltDamage,
          tier: bot.tier,
          ageMs: 0,
          maxAgeMs: 4200,
        });
      }
    } else {
      // Patrol campus or pursue last known direction around cover
      bot.mode = 'patrol';
      const goal = target ? target.position : bot.patrolTarget;
      const dx = goal[0] - bot.position[0];
      const dz = goal[2] - bot.position[2];
      const dist = Math.hypot(dx, dz);

      if (dist < 2.8 && spawnPoints.length > 0) {
        const nextSp =
          spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
        bot.patrolTarget = [...nextSp.position];
      } else if (dist > 0.1) {
        moveDx = dx / dist;
        moveDz = dz / dist;
        bot.yaw = Math.atan2(-moveDx, -moveDz);
      }
    }

    // Apply movement + obstacle avoidance
    const moveLen = Math.hypot(moveDx, moveDz);
    if (moveLen > 0.01) {
      const step = (bot.speed * dt) / moveLen;
      let nextX = bot.position[0] + moveDx * step;
      let nextZ = bot.position[2] + moveDz * step;

      // Probe ahead: if blocked by a building, slide tangentially
      let blocked = false;
      for (let o = 0; o < obstacles.length; o++) {
        if (pointInsideObstacle(nextX, nextZ, obstacles[o], 0.75)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const tangX = (-moveDz * bot.strafeSign * bot.speed * dt) / moveLen;
        const tangZ = (moveDx * bot.strafeSign * bot.speed * dt) / moveLen;
        nextX = bot.position[0] + tangX;
        nextZ = bot.position[2] + tangZ;
      }

      // Clamp to playable bounds
      nextX = Math.max(
        arenaBounds.minX + 1.5,
        Math.min(arenaBounds.maxX - 1.5, nextX)
      );
      nextZ = Math.max(
        arenaBounds.minZ + 1.5,
        Math.min(arenaBounds.maxZ - 1.5, nextZ)
      );

      bot.position = resolveCircleAgainstObstacles(
        [nextX, 0.05, nextZ],
        0.75,
        obstacles
      );
    }

    // Soft separation between bots so they don't stack on top of each other
    for (let k = i + 1; k < state.bots.length; k++) {
      const other = state.bots[k];
      const sdx = bot.position[0] - other.position[0];
      const sdz = bot.position[2] - other.position[2];
      const sDistSq = sdx * sdx + sdz * sdz;
      if (sDistSq > 1e-5 && sDistSq < 2.25) {
        const sDist = Math.sqrt(sDistSq);
        const push = (1.5 - sDist) * 0.5;
        const px = (sdx / sDist) * push;
        const pz = (sdz / sDist) * push;
        bot.position[0] += px;
        bot.position[2] += pz;
        other.position[0] -= px;
        other.position[2] -= pz;
      }
    }
  }

  // 2. Advance energy bolts and check collisions
  const nextBolts = [];
  for (let i = 0; i < state.bolts.length; i++) {
    const bolt = state.bolts[i];
    bolt.ageMs += dt * 1000;
    if (bolt.ageMs >= bolt.maxAgeMs) continue;

    const prevX = bolt.position[0];
    const prevY = bolt.position[1];
    const prevZ = bolt.position[2];

    const nx = prevX + bolt.velocity[0] * dt;
    const ny = prevY + bolt.velocity[1] * dt;
    const nz = prevZ + bolt.velocity[2] * dt;

    if (
      ny < 0.05 ||
      nx < arenaBounds.minX ||
      nx > arenaBounds.maxX ||
      nz < arenaBounds.minZ ||
      nz > arenaBounds.maxZ
    ) {
      continue;
    }

    // Check building / cover collision (cover blocks bolts!)
    if (segmentHitsObstacle(prevX, prevY, prevZ, nx, ny, nz, obstacles)) {
      continue;
    }

    // Check player hit
    let hitPlayer = false;
    for (let j = 0; j < alivePlayers.length; j++) {
      const pl = alivePlayers[j];
      const dx = nx - pl.position[0];
      const dz = nz - pl.position[2];
      if (
        dx * dx + dz * dz <= 0.65 * 0.65 &&
        ny >= pl.position[1] - 0.1 &&
        ny <= pl.position[1] + 1.85
      ) {
        playerHits.push({
          playerId: pl.id,
          botId: bolt.botId,
          damage: bolt.damage,
          hitPoint: [nx, ny, nz],
        });
        hitPlayer = true;
        break;
      }
    }
    if (hitPlayer) continue;

    bolt.position[0] = nx;
    bolt.position[1] = ny;
    bolt.position[2] = nz;
    nextBolts.push(bolt);
  }
  state.bolts = nextBolts;

  return { playerHits };
}
