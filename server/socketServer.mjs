import fs from 'node:fs';
import vm from 'node:vm';
import { Server } from 'socket.io';

const TICK_RATE_HZ = 25;
const TICK_INTERVAL_MS = Math.round(1000 / TICK_RATE_HZ);
const MAX_HEALTH = 100;
const BODY_DAMAGE = 25;
const HEADSHOT_DAMAGE = 50;
const RESPAWN_DELAY_MS = 3000;
const MAX_WEAPON_RANGE_METERS = 260;

function loadArenaSpawnsFromMapConfig() {
  try {
    const mapConfigUrl = new URL('../src/game/mapConfig.js', import.meta.url);
    const raw = fs.readFileSync(mapConfigUrl, 'utf8');
    const transformed = raw
      .replace(/\bexport\s+const\s+/g, 'const ')
      .replace(/\bexport\s+function\s+/g, 'function ');
    const sandbox = { Math, ARENA_SPAWN_POINTS: null };
    vm.runInNewContext(`${transformed}\nthis.ARENA_SPAWN_POINTS = ARENA_SPAWN_POINTS;`, sandbox);
    if (Array.isArray(sandbox.ARENA_SPAWN_POINTS) && sandbox.ARENA_SPAWN_POINTS.length > 0) {
      return sandbox.ARENA_SPAWN_POINTS;
    }
  } catch (err) {
    console.warn('[VCET Multiplayer] Could not load mapConfig.js spawns, using fallback:', err?.message);
  }
  return [
    { id: 'central-courtyard-plaza', position: [-20, 0.05, 42], yaw: -0.78 },
    { id: 'gate-1-avenue', position: [115, 0.05, 45], yaw: 0.9 },
    { id: 'sports-ground-south', position: [-92, 0.08, -45], yaw: 0 },
    { id: 'north-hostel-loop', position: [-32, 0.05, -120], yaw: Math.PI },
  ];
}

const ARENA_SPAWNS = loadArenaSpawnsFromMapConfig();

/**
 * Pick the spawn point that maximizes minimum distance to alive opponents (or all other players).
 */
function pickFarthestSpawn(room, targetPlayer) {
  const enemies = [];
  for (const p of room.values()) {
    if (p.id === targetPlayer.id || !p.isAlive) continue;
    if (p.team !== targetPlayer.team) {
      enemies.push(p);
    }
  }
  const referencePlayers =
    enemies.length > 0
      ? enemies
      : Array.from(room.values()).filter((p) => p.id !== targetPlayer.id && p.isAlive);

  if (referencePlayers.length === 0) {
    return ARENA_SPAWNS[Math.floor(Math.random() * ARENA_SPAWNS.length)];
  }

  let bestSpawn = ARENA_SPAWNS[0];
  let bestMinDistSq = -1;

  for (const spawn of ARENA_SPAWNS) {
    let minDistSq = Infinity;
    for (const enemy of referencePlayers) {
      const dx = spawn.position[0] - enemy.position[0];
      const dz = spawn.position[2] - enemy.position[2];
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) minDistSq = dSq;
    }
    if (minDistSq > bestMinDistSq) {
      bestMinDistSq = minDistSq;
      bestSpawn = spawn;
    }
  }

  return bestSpawn;
}

/**
 * Attach the VCET Campus Arena Socket.io multiplayer handler to an HTTP server.
 * Syncs join/leave, 25Hz player transform snapshots, shooting, authoritative damage, kills, and respawns.
 */
export function attachMultiplayerServer(httpServer, options = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: options.corsOrigin || '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  /** @type {Map<string, Map<string, any>>} */
  const rooms = new Map();
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const respawnTimers = new Map();

  function getRoom(roomId) {
    let room = rooms.get(roomId);
    if (!room) {
      room = new Map();
      rooms.set(roomId, room);
    }
    return room;
  }

  function assignBalancedTeam(room) {
    let alphaCount = 0;
    let bravoCount = 0;
    for (const p of room.values()) {
      if (p.team === 'alpha') alphaCount++;
      else bravoCount++;
    }
    return alphaCount <= bravoCount ? 'alpha' : 'bravo';
  }

  function clearRespawnTimer(playerId) {
    const t = respawnTimers.get(playerId);
    if (t) {
      clearTimeout(t);
      respawnTimers.delete(playerId);
    }
  }

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('player:join', (payload = {}) => {
      const roomId =
        typeof payload.roomId === 'string' && payload.roomId.trim()
          ? payload.roomId.trim()
          : 'vcet-arena-1';

      if (currentRoomId && currentRoomId !== roomId) {
        clearRespawnTimer(socket.id);
        const prevRoom = rooms.get(currentRoomId);
        if (prevRoom) {
          prevRoom.delete(socket.id);
          socket.to(currentRoomId).emit('player:left', { id: socket.id });
          if (prevRoom.size === 0) rooms.delete(currentRoomId);
        }
        socket.leave(currentRoomId);
      }

      currentRoomId = roomId;
      socket.join(roomId);

      const room = getRoom(roomId);
      const team = assignBalancedTeam(room);
      const name =
        typeof payload.name === 'string' && payload.name.trim()
          ? payload.name.trim().slice(0, 24)
          : `Cadet-${socket.id.slice(0, 4)}`;

      const player = {
        id: socket.id,
        name,
        team,
        position: Array.isArray(payload.position)
          ? payload.position.slice(0, 3)
          : [...ARENA_SPAWNS[0].position],
        yaw: typeof payload.yaw === 'number' ? payload.yaw : ARENA_SPAWNS[0].yaw,
        pitch: typeof payload.pitch === 'number' ? payload.pitch : 0,
        health: MAX_HEALTH,
        maxHealth: MAX_HEALTH,
        kills: 0,
        deaths: 0,
        score: 0,
        activeWeaponId: payload.activeWeaponId || 'rifle',
        isAlive: true,
        updatedAt: Date.now(),
      };

      room.set(socket.id, player);

      socket.emit('room:state', {
        selfId: socket.id,
        selfTeam: team,
        roomId,
        tickRateHz: TICK_RATE_HZ,
        players: Array.from(room.values()),
      });

      socket.to(roomId).emit('player:joined', player);
    });

    socket.on('player:state', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const player = room?.get(socket.id);
      if (!player || !player.isAlive) return;

      if (Array.isArray(payload.position) && payload.position.length === 3) {
        player.position[0] = Number(payload.position[0]) || 0;
        player.position[1] = Number(payload.position[1]) || 0;
        player.position[2] = Number(payload.position[2]) || 0;
      }
      if (typeof payload.yaw === 'number') player.yaw = payload.yaw;
      if (typeof payload.pitch === 'number') player.pitch = payload.pitch;
      if (typeof payload.activeWeaponId === 'string') {
        player.activeWeaponId = payload.activeWeaponId;
      }
      player.updatedAt = Date.now();
    });

    socket.on('player:shoot', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const player = room?.get(socket.id);
      if (!player || !player.isAlive) return;

      socket.to(currentRoomId).emit('player:shoot', {
        shooterId: socket.id,
        origin: payload.origin,
        direction: payload.direction,
        hitPoint: payload.hitPoint,
        weaponId: payload.weaponId || 'rifle',
        timestamp: payload.timestamp || Date.now(),
      });
    });

    socket.on('player:hit', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room) return;

      const attacker = room.get(socket.id);
      const target = room.get(payload.targetId);
      if (!attacker || !target) return;
      if (attacker.id === target.id) return;
      if (!attacker.isAlive || !target.isAlive) return;

      // Validate distance between attacker and target
      const dx = attacker.position[0] - target.position[0];
      const dy = attacker.position[1] - target.position[1];
      const dz = attacker.position[2] - target.position[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist > MAX_WEAPON_RANGE_METERS) return;

      // Validate reported hitPoint proximity to target (guards against stale/invalid hits)
      if (Array.isArray(payload.hitPoint) && payload.hitPoint.length === 3) {
        const hx = Number(payload.hitPoint[0]) - target.position[0];
        const hy = Number(payload.hitPoint[1]) - (target.position[1] + 0.9);
        const hz = Number(payload.hitPoint[2]) - target.position[2];
        if (Math.hypot(hx, hy, hz) > 4.5) return;
      }

      const isHeadshot = payload.hitZone === 'head';
      const damage = isHeadshot ? HEADSHOT_DAMAGE : BODY_DAMAGE;

      target.health = Math.max(0, target.health - damage);

      // Confirm hit to shooter for hitmarker & floating damage numbers
      socket.emit('hit:confirmed', {
        targetId: target.id,
        damage,
        isHeadshot,
        targetHealth: target.health,
        hitPoint: payload.hitPoint,
        timestamp: Date.now(),
      });

      // Notify damaged player for vignette & health bar update
      io.to(target.id).emit('player:damaged', {
        attackerId: attacker.id,
        attackerName: attacker.name,
        damage,
        isHeadshot,
        health: target.health,
        maxHealth: target.maxHealth,
        timestamp: Date.now(),
      });

      // Handle elimination and 3-second respawn
      if (target.health <= 0) {
        target.isAlive = false;
        target.deaths += 1;
        attacker.kills += 1;
        attacker.score += isHeadshot ? 150 : 100;

        const roomIdSnapshot = currentRoomId;
        io.to(roomIdSnapshot).emit('player:killed', {
          killerId: attacker.id,
          killerName: attacker.name,
          killerTeam: attacker.team,
          victimId: target.id,
          victimName: target.name,
          victimTeam: target.team,
          weaponId: payload.weaponId || attacker.activeWeaponId || 'rifle',
          isHeadshot,
          position: [...target.position],
          killerStats: {
            kills: attacker.kills,
            deaths: attacker.deaths,
            score: attacker.score,
          },
          victimStats: {
            kills: target.kills,
            deaths: target.deaths,
            score: target.score,
          },
          respawnInMs: RESPAWN_DELAY_MS,
          timestamp: Date.now(),
        });

        clearRespawnTimer(target.id);
        const timer = setTimeout(() => {
          respawnTimers.delete(target.id);
          const activeRoom = rooms.get(roomIdSnapshot);
          const victim = activeRoom?.get(target.id);
          if (!activeRoom || !victim) return;

          const spawn = pickFarthestSpawn(activeRoom, victim);
          victim.health = MAX_HEALTH;
          victim.isAlive = true;
          victim.position = [...spawn.position];
          victim.yaw = spawn.yaw;
          victim.pitch = 0;
          victim.updatedAt = Date.now();

          io.to(roomIdSnapshot).emit('player:respawned', {
            id: victim.id,
            position: [...victim.position],
            yaw: victim.yaw,
            health: victim.health,
            maxHealth: victim.maxHealth,
            isAlive: true,
          });
        }, RESPAWN_DELAY_MS);
        respawnTimers.set(target.id, timer);
      }
    });

    socket.on('ping:check', (clientTime, ack) => {
      if (typeof ack === 'function') {
        ack(clientTime);
      }
    });

    socket.on('disconnect', () => {
      clearRespawnTimer(socket.id);
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) {
        room.delete(socket.id);
        socket.to(currentRoomId).emit('player:left', { id: socket.id });
        if (room.size === 0) {
          rooms.delete(currentRoomId);
        }
      }
    });
  });

  // Authoritative 25Hz world snapshot broadcast loop
  const tickTimer = setInterval(() => {
    const serverTime = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      if (room.size === 0) continue;
      io.to(roomId).volatile.emit('world:snapshot', {
        serverTime,
        players: Array.from(room.values()),
      });
    }
  }, TICK_INTERVAL_MS);

  return {
    io,
    getStats: () => ({
      rooms: rooms.size,
      players: Array.from(rooms.values()).reduce((sum, r) => sum + r.size, 0),
    }),
    close: () => {
      clearInterval(tickTimer);
      for (const timer of respawnTimers.values()) clearTimeout(timer);
      respawnTimers.clear();
      io.close();
    },
  };
}
