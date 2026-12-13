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

const MATCH_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const MATCH_SCORE_LIMIT = 25; // First team/player to 25 eliminations
const MATCH_INTERMISSION_MS = 10 * 1000; // 10-second summary before next match

function loadArenaSpawnsFromMapConfig() {
  try {
    const mapConfigUrl = new URL('../src/game/mapConfig.js', import.meta.url);
    const raw = fs.readFileSync(mapConfigUrl, 'utf8');
    const transformed = raw
      .replace(/\bexport\s+const\s+/g, 'const ')
      .replace(/\bexport\s+function\s+/g, 'function ');
    const sandbox = { Math, ARENA_SPAWN_POINTS: null };
    vm.runInNewContext(
      `${transformed}\nthis.ARENA_SPAWN_POINTS = ARENA_SPAWN_POINTS;`,
      sandbox
    );
    if (
      Array.isArray(sandbox.ARENA_SPAWN_POINTS) &&
      sandbox.ARENA_SPAWN_POINTS.length > 0
    ) {
      return sandbox.ARENA_SPAWN_POINTS;
    }
  } catch (err) {
    console.warn(
      '[VCET Multiplayer] Could not load mapConfig.js spawns, using fallback:',
      err?.message
    );
  }
  return [
    { id: 'central-courtyard-plaza', position: [-20, 0.05, 42], yaw: -0.78 },
    { id: 'gate-1-avenue', position: [115, 0.05, 45], yaw: 0.9 },
    { id: 'sports-ground-south', position: [-92, 0.08, -45], yaw: 0 },
    { id: 'north-hostel-loop', position: [-32, 0.05, -120], yaw: Math.PI },
  ];
}

const ARENA_SPAWNS = loadArenaSpawnsFromMapConfig();

function pickFarthestSpawn(room, targetPlayer) {
  const enemies = [];
  for (const p of room.players.values()) {
    if (p.id === targetPlayer.id || !p.isAlive) continue;
    if (room.gameMode === 'ffa' || p.team !== targetPlayer.team) {
      enemies.push(p);
    }
  }
  const referencePlayers =
    enemies.length > 0
      ? enemies
      : Array.from(room.players.values()).filter(
          (p) => p.id !== targetPlayer.id && p.isAlive
        );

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
 * Attach the VCET Campus Arena Socket.io multiplayer & match-loop handler to an HTTP server.
 */
export function attachMultiplayerServer(httpServer, options = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: options.corsOrigin || '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  const matchDurationMs = options.matchDurationMs || MATCH_DURATION_MS;
  const scoreLimit = options.scoreLimit || MATCH_SCORE_LIMIT;
  const intermissionMs = options.intermissionMs || MATCH_INTERMISSION_MS;

  /** @type {Map<string, any>} */
  const rooms = new Map();
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const respawnTimers = new Map();

  function createRoom(roomId, gameMode = 'tdm') {
    const now = Date.now();
    const room = {
      id: roomId,
      gameMode: gameMode === 'ffa' ? 'ffa' : 'tdm',
      phase: 'playing',
      matchStartedAt: now,
      matchEndsAt: now + matchDurationMs,
      nextMatchAt: null,
      scoreLimit,
      teamScores: { alpha: 0, omega: 0 },
      players: new Map(),
      nextMatchTimer: null,
    };
    rooms.set(roomId, room);
    return room;
  }

  function getOrCreateRoom(roomId, preferredGameMode = 'tdm') {
    let room = rooms.get(roomId);
    if (!room) {
      room = createRoom(roomId, preferredGameMode);
    }
    return room;
  }

  function assignTeam(room, preferredTeam) {
    if (room.gameMode === 'ffa') return 'ffa';
    if (preferredTeam === 'alpha' || preferredTeam === 'omega') {
      return preferredTeam;
    }
    let alphaCount = 0;
    let omegaCount = 0;
    for (const p of room.players.values()) {
      if (p.team === 'alpha') alphaCount++;
      else if (p.team === 'omega') omegaCount++;
    }
    return alphaCount <= omegaCount ? 'alpha' : 'omega';
  }

  function clearRespawnTimer(playerId) {
    const t = respawnTimers.get(playerId);
    if (t) {
      clearTimeout(t);
      respawnTimers.delete(playerId);
    }
  }

  function buildMatchSnapshot(room) {
    return {
      roomId: room.id,
      gameMode: room.gameMode,
      phase: room.phase,
      matchEndsAt: room.matchEndsAt,
      nextMatchAt: room.nextMatchAt,
      scoreLimit: room.scoreLimit,
      teamScores: { ...room.teamScores },
    };
  }

  function computeMatchSummary(room) {
    const allPlayers = Array.from(room.players.values()).sort(
      (a, b) => b.kills - a.kills || b.score - a.score || a.deaths - b.deaths
    );
    const mvp = allPlayers[0] || null;

    let winnerTeam = 'draw';
    let title = 'Match Draw';

    if (room.gameMode === 'ffa') {
      if (mvp) {
        winnerTeam = 'ffa';
        title = `${mvp.name} Wins!`;
      }
    } else {
      if (room.teamScores.alpha > room.teamScores.omega) {
        winnerTeam = 'alpha';
        title = 'Team Alpha Victory';
      } else if (room.teamScores.omega > room.teamScores.alpha) {
        winnerTeam = 'omega';
        title = 'Team Omega Victory';
      } else {
        winnerTeam = 'draw';
        title = 'Stalemate Draw';
      }
    }

    return {
      winnerTeam,
      title,
      teamScores: { ...room.teamScores },
      mvp: mvp
        ? {
            id: mvp.id,
            name: mvp.name,
            team: mvp.team,
            kills: mvp.kills,
            deaths: mvp.deaths,
            score: mvp.score,
          }
        : null,
      standings: allPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        pingMs: p.pingMs ?? null,
      })),
    };
  }

  function startNextMatch(roomId) {
    const room = rooms.get(roomId);
    if (!room) return;

    if (room.nextMatchTimer) {
      clearTimeout(room.nextMatchTimer);
      room.nextMatchTimer = null;
    }

    const now = Date.now();
    room.phase = 'playing';
    room.matchStartedAt = now;
    room.matchEndsAt = now + matchDurationMs;
    room.nextMatchAt = null;
    room.teamScores = { alpha: 0, omega: 0 };

    let idx = 0;
    for (const player of room.players.values()) {
      clearRespawnTimer(player.id);
      const spawn = ARENA_SPAWNS[idx % ARENA_SPAWNS.length];
      idx++;
      player.health = MAX_HEALTH;
      player.isAlive = true;
      player.kills = 0;
      player.deaths = 0;
      player.score = 0;
      player.position = [...spawn.position];
      player.yaw = spawn.yaw;
      player.pitch = 0;
      player.updatedAt = now;
    }

    io.to(room.id).emit('match:started', {
      match: buildMatchSnapshot(room),
      players: Array.from(room.players.values()),
    });
  }

  function endMatch(room) {
    if (!room || room.phase === 'ended') return;
    room.phase = 'ended';
    room.nextMatchAt = Date.now() + intermissionMs;

    for (const player of room.players.values()) {
      clearRespawnTimer(player.id);
    }

    const summary = computeMatchSummary(room);
    io.to(room.id).emit('match:ended', {
      match: buildMatchSnapshot(room),
      summary,
      intermissionMs,
    });

    if (room.nextMatchTimer) clearTimeout(room.nextMatchTimer);
    room.nextMatchTimer = setTimeout(() => {
      startNextMatch(room.id);
    }, intermissionMs);
  }

  function cleanupRoomIfEmpty(roomId) {
    const room = rooms.get(roomId);
    if (!room || room.players.size > 0) return;
    if (room.nextMatchTimer) clearTimeout(room.nextMatchTimer);
    rooms.delete(roomId);
  }

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('player:join', (payload = {}) => {
      const roomId =
        typeof payload.roomId === 'string' && payload.roomId.trim()
          ? payload.roomId.trim().toUpperCase().slice(0, 24)
          : 'VCET-ARENA-1';

      if (currentRoomId && currentRoomId !== roomId) {
        clearRespawnTimer(socket.id);
        const prevRoom = rooms.get(currentRoomId);
        if (prevRoom) {
          prevRoom.players.delete(socket.id);
          socket.to(currentRoomId).emit('player:left', { id: socket.id });
          cleanupRoomIfEmpty(currentRoomId);
        }
        socket.leave(currentRoomId);
      }

      currentRoomId = roomId;
      socket.join(roomId);

      const room = getOrCreateRoom(roomId, payload.gameMode);
      const team = assignTeam(room, payload.preferredTeam);
      const name =
        typeof payload.name === 'string' && payload.name.trim()
          ? payload.name.trim().slice(0, 20)
          : `Cadet-${socket.id.slice(0, 4)}`;

      const spawn =
        ARENA_SPAWNS[room.players.size % ARENA_SPAWNS.length] || ARENA_SPAWNS[0];

      const player = {
        id: socket.id,
        name,
        team,
        position: Array.isArray(payload.position)
          ? payload.position.slice(0, 3)
          : [...spawn.position],
        yaw: typeof payload.yaw === 'number' ? payload.yaw : spawn.yaw,
        pitch: typeof payload.pitch === 'number' ? payload.pitch : 0,
        health: MAX_HEALTH,
        maxHealth: MAX_HEALTH,
        kills: 0,
        deaths: 0,
        score: 0,
        pingMs: typeof payload.pingMs === 'number' ? payload.pingMs : null,
        activeWeaponId: payload.activeWeaponId || 'rifle',
        isAlive: room.phase === 'playing',
        updatedAt: Date.now(),
      };

      room.players.set(socket.id, player);

      socket.emit('room:state', {
        selfId: socket.id,
        selfTeam: team,
        roomId: room.id,
        tickRateHz: TICK_RATE_HZ,
        match: buildMatchSnapshot(room),
        players: Array.from(room.players.values()),
      });

      socket.to(room.id).emit('player:joined', player);
    });

    socket.on('player:state', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const player = room?.players.get(socket.id);
      if (!room || !player || room.phase !== 'playing' || !player.isAlive) return;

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
      if (typeof payload.pingMs === 'number' || payload.pingMs === null) {
        player.pingMs = payload.pingMs;
      }
      player.updatedAt = Date.now();
    });

    socket.on('player:shoot', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const player = room?.players.get(socket.id);
      if (!room || !player || room.phase !== 'playing' || !player.isAlive) return;

      socket.to(room.id).emit('player:shoot', {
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
      if (!room || room.phase !== 'playing') return;

      const attacker = room.players.get(socket.id);
      const target = room.players.get(payload.targetId);
      if (!attacker || !target) return;
      if (attacker.id === target.id) return;
      if (!attacker.isAlive || !target.isAlive) return;

      // Prevent friendly fire in TDM mode
      if (room.gameMode === 'tdm' && attacker.team === target.team) return;

      const dx = attacker.position[0] - target.position[0];
      const dy = attacker.position[1] - target.position[1];
      const dz = attacker.position[2] - target.position[2];
      if (Math.hypot(dx, dy, dz) > MAX_WEAPON_RANGE_METERS) return;

      if (Array.isArray(payload.hitPoint) && payload.hitPoint.length === 3) {
        const hx = Number(payload.hitPoint[0]) - target.position[0];
        const hy = Number(payload.hitPoint[1]) - (target.position[1] + 0.9);
        const hz = Number(payload.hitPoint[2]) - target.position[2];
        if (Math.hypot(hx, hy, hz) > 4.5) return;
      }

      const isHeadshot = payload.hitZone === 'head';
      const damage = isHeadshot ? HEADSHOT_DAMAGE : BODY_DAMAGE;
      target.health = Math.max(0, target.health - damage);

      socket.emit('hit:confirmed', {
        targetId: target.id,
        damage,
        isHeadshot,
        targetHealth: target.health,
        hitPoint: payload.hitPoint,
        timestamp: Date.now(),
      });

      io.to(target.id).emit('player:damaged', {
        attackerId: attacker.id,
        attackerName: attacker.name,
        damage,
        isHeadshot,
        health: target.health,
        maxHealth: target.maxHealth,
        timestamp: Date.now(),
      });

      if (target.health <= 0) {
        target.isAlive = false;
        target.deaths += 1;
        attacker.kills += 1;
        attacker.score += isHeadshot ? 150 : 100;

        if (room.gameMode === 'tdm') {
          if (attacker.team === 'alpha') room.teamScores.alpha += 1;
          else if (attacker.team === 'omega') room.teamScores.omega += 1;
        }

        io.to(room.id).emit('player:killed', {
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
          teamScores: { ...room.teamScores },
          respawnInMs: RESPAWN_DELAY_MS,
          timestamp: Date.now(),
        });

        // Check win condition (25 eliminations)
        const reachedLimit =
          room.gameMode === 'tdm'
            ? room.teamScores.alpha >= room.scoreLimit ||
              room.teamScores.omega >= room.scoreLimit
            : attacker.kills >= room.scoreLimit;

        if (reachedLimit) {
          endMatch(room);
          return;
        }

        const roomIdSnapshot = room.id;
        clearRespawnTimer(target.id);
        const timer = setTimeout(() => {
          respawnTimers.delete(target.id);
          const activeRoom = rooms.get(roomIdSnapshot);
          const victim = activeRoom?.players.get(target.id);
          if (!activeRoom || activeRoom.phase !== 'playing' || !victim) return;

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
        room.players.delete(socket.id);
        socket.to(room.id).emit('player:left', { id: socket.id });
        cleanupRoomIfEmpty(room.id);
      }
    });
  });

  // Authoritative 25Hz world snapshot + match timer expiration loop
  const tickTimer = setInterval(() => {
    const serverTime = Date.now();
    for (const room of rooms.values()) {
      if (room.players.size === 0) continue;

      if (room.phase === 'playing' && serverTime >= room.matchEndsAt) {
        endMatch(room);
      }

      io.to(room.id).volatile.emit('world:snapshot', {
        serverTime,
        match: buildMatchSnapshot(room),
        players: Array.from(room.players.values()),
      });
    }
  }, TICK_INTERVAL_MS);

  return {
    io,
    getStats: () => ({
      rooms: rooms.size,
      players: Array.from(rooms.values()).reduce(
        (sum, r) => sum + r.players.size,
        0
      ),
    }),
    close: () => {
      clearInterval(tickTimer);
      for (const timer of respawnTimers.values()) clearTimeout(timer);
      respawnTimers.clear();
      for (const room of rooms.values()) {
        if (room.nextMatchTimer) clearTimeout(room.nextMatchTimer);
      }
      io.close();
    },
  };
}
