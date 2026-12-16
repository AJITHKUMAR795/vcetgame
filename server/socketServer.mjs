import fs from 'node:fs';
import vm from 'node:vm';
import { Server } from 'socket.io';
import {
  BOT_BODY_DAMAGE,
  BOT_CRIT_DAMAGE,
  WAVE_INTERMISSION_MS,
  buildCampusObstacles,
  createInvasionState,
  spawnWaveBots,
  stepInvasionSimulation,
} from '../src/game/invasion/invasionCore.mjs';

const TICK_RATE_HZ = 25;
const TICK_INTERVAL_MS = Math.round(1000 / TICK_RATE_HZ);
const MAX_HEALTH = 100;
const BODY_DAMAGE = 25;
const HEADSHOT_DAMAGE = 50;
const RESPAWN_DELAY_MS = 3000;
const MAX_WEAPON_RANGE_METERS = 260;

const MATCH_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const MATCH_SCORE_LIMIT = 25;
const MATCH_INTERMISSION_MS = 10 * 1000;

function loadArenaConfig() {
  const fallback = {
    spawns: [
      { id: 'central-courtyard-plaza', position: [-20, 0.05, 42], yaw: -0.78 },
      { id: 'gate-1-avenue', position: [115, 0.05, 45], yaw: 0.9 },
      { id: 'sports-ground-south', position: [-92, 0.08, -45], yaw: 0 },
      { id: 'north-hostel-loop', position: [-32, 0.05, -120], yaw: Math.PI },
    ],
    bounds: { minX: -195, maxX: 140, minZ: -195, maxZ: 112 },
    coverProps: [],
    buildings: [],
  };

  try {
    const mapConfigUrl = new URL('../src/game/mapConfig.js', import.meta.url);
    const raw = fs.readFileSync(mapConfigUrl, 'utf8');
    const transformed = raw
      .replace(/\bexport\s+const\s+/g, 'const ')
      .replace(/\bexport\s+function\s+/g, 'function ');
    const sandbox = {
      Math,
      ARENA_SPAWN_POINTS: null,
      ARENA_BOUNDS: null,
      ARENA_COVER_PROPS: null,
    };
    vm.runInNewContext(
      `${transformed}
      this.ARENA_SPAWN_POINTS = ARENA_SPAWN_POINTS;
      this.ARENA_BOUNDS = ARENA_BOUNDS;
      this.ARENA_COVER_PROPS = ARENA_COVER_PROPS;`,
      sandbox
    );

    const buildingsUrl = new URL('../src/data/buildings.json', import.meta.url);
    const buildings = JSON.parse(fs.readFileSync(buildingsUrl, 'utf8'));

    return {
      spawns:
        Array.isArray(sandbox.ARENA_SPAWN_POINTS) &&
        sandbox.ARENA_SPAWN_POINTS.length > 0
          ? sandbox.ARENA_SPAWN_POINTS
          : fallback.spawns,
      bounds: sandbox.ARENA_BOUNDS || fallback.bounds,
      coverProps: Array.isArray(sandbox.ARENA_COVER_PROPS)
        ? sandbox.ARENA_COVER_PROPS
        : [],
      buildings: Array.isArray(buildings) ? buildings : [],
    };
  } catch (err) {
    console.warn(
      '[VCET Multiplayer] Using fallback arena config:',
      err?.message
    );
    return fallback;
  }
}

const ARENA_CFG = loadArenaConfig();
const ARENA_SPAWNS = ARENA_CFG.spawns;
const ARENA_BOUNDS = ARENA_CFG.bounds;
const CAMPUS_OBSTACLES = buildCampusObstacles(
  ARENA_CFG.buildings,
  ARENA_CFG.coverProps
);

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
    const normalizedMode =
      gameMode === 'ffa'
        ? 'ffa'
        : gameMode === 'invasion'
        ? 'invasion'
        : 'tdm';

    const room = {
      id: roomId,
      gameMode: normalizedMode,
      phase: 'playing',
      matchStartedAt: now,
      matchEndsAt: now + matchDurationMs,
      nextMatchAt: null,
      scoreLimit,
      teamScores: { alpha: 0, omega: 0 },
      players: new Map(),
      windowHits: {},
      nextMatchTimer: null,
      invasion: normalizedMode === 'invasion' ? createInvasionState(1) : null,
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
    if (room.gameMode === 'invasion') return 'coop';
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

  function buildInvasionSnapshot(room) {
    if (!room.invasion) return null;
    return {
      wave: room.invasion.wave,
      totalInWave: room.invasion.totalInWave,
      remainingHostiles: room.invasion.bots.length,
      nextWaveAt: room.invasion.nextWaveAt,
      bots: room.invasion.bots.map((b) => ({
        id: b.id,
        tier: b.tier,
        position: b.position,
        yaw: b.yaw,
        health: b.health,
        maxHealth: b.maxHealth,
        mode: b.mode,
      })),
      bolts: room.invasion.bolts.map((bl) => ({
        id: bl.id,
        position: bl.position,
        velocity: bl.velocity,
        tier: bl.tier,
      })),
    };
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
      invasion: buildInvasionSnapshot(room),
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
    } else if (room.gameMode === 'invasion') {
      winnerTeam = 'alpha';
      title = `Invasion Wave ${room.invasion?.wave || 1}`;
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

  function scheduleRespawn(room, target, isHeadshot = false, killerMeta = null) {
    target.isAlive = false;
    target.deaths += 1;

    io.to(room.id).emit('player:killed', {
      killerId: killerMeta?.id || 'bot',
      killerName: killerMeta?.name || 'Hostile Drone',
      killerTeam: killerMeta?.team || 'omega',
      victimId: target.id,
      victimName: target.name,
      victimTeam: target.team,
      weaponId: killerMeta?.weaponId || 'rifle',
      isHeadshot,
      position: [...target.position],
      killerStats: killerMeta?.stats || { kills: 0, deaths: 0, score: 0 },
      victimStats: {
        kills: target.kills,
        deaths: target.deaths,
        score: target.score,
      },
      teamScores: { ...room.teamScores },
      respawnInMs: RESPAWN_DELAY_MS,
      timestamp: Date.now(),
    });

    const roomIdSnapshot = room.id;
    clearRespawnTimer(target.id);
    const timer = setTimeout(() => {
      respawnTimers.delete(target.id);
      const activeRoom = rooms.get(roomIdSnapshot);
      const victim = activeRoom?.players.get(target.id);
      if (!activeRoom || activeRoom.phase !== 'playing' || !victim) return;

      const spawn = pickFarthestSpawn(activeRoom, victim);
      victim.health = MAX_HEALTH;
      victim.armor = 50;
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
        armor: victim.armor,
        isAlive: true,
      });
    }, RESPAWN_DELAY_MS);
    respawnTimers.set(target.id, timer);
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
    room.windowHits = {};

    let idx = 0;
    for (const player of room.players.values()) {
      clearRespawnTimer(player.id);
      const spawn = ARENA_SPAWNS[idx % ARENA_SPAWNS.length];
      idx++;
      player.health = MAX_HEALTH;
      player.armor = 50;
      player.isAlive = true;
      player.kills = 0;
      player.deaths = 0;
      player.score = 0;
      player.position = [...spawn.position];
      player.yaw = spawn.yaw;
      player.pitch = 0;
      player.updatedAt = now;
    }

    if (room.gameMode === 'invasion') {
      room.invasion = createInvasionState(1);
      spawnWaveBots(
        room.invasion,
        1,
        ARENA_SPAWNS,
        Array.from(room.players.values()),
        CAMPUS_OBSTACLES
      );
    }

    io.to(room.id).emit('match:started', {
      match: buildMatchSnapshot(room),
      players: Array.from(room.players.values()),
      windowHits: room.windowHits,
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
        armor: 50,
        kills: 0,
        deaths: 0,
        score: 0,
        pingMs: typeof payload.pingMs === 'number' ? payload.pingMs : null,
        activeWeaponId: payload.activeWeaponId || 'rifle',
        isAlive: room.phase === 'playing',
        updatedAt: Date.now(),
      };

      room.players.set(socket.id, player);

      // Spawn Wave 1 when first player enters an Invasion room
      if (
        room.gameMode === 'invasion' &&
        room.invasion &&
        room.invasion.totalInWave === 0
      ) {
        spawnWaveBots(
          room.invasion,
          1,
          ARENA_SPAWNS,
          Array.from(room.players.values()),
          CAMPUS_OBSTACLES
        );
      }

      socket.emit('room:state', {
        selfId: socket.id,
        selfTeam: team,
        roomId: room.id,
        tickRateHz: TICK_RATE_HZ,
        match: buildMatchSnapshot(room),
        players: Array.from(room.players.values()),
        windowHits: room.windowHits || {},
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

      if (
        (room.gameMode === 'tdm' && attacker.team === target.team) ||
        room.gameMode === 'invasion'
      ) {
        return;
      }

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
        attacker.kills += 1;
        attacker.score += isHeadshot ? 150 : 100;

        if (room.gameMode === 'tdm') {
          if (attacker.team === 'alpha') room.teamScores.alpha += 1;
          else if (attacker.team === 'omega') room.teamScores.omega += 1;
        }

        scheduleRespawn(room, target, isHeadshot, {
          id: attacker.id,
          name: attacker.name,
          team: attacker.team,
          weaponId: payload.weaponId || attacker.activeWeaponId || 'rifle',
          stats: {
            kills: attacker.kills,
            deaths: attacker.deaths,
            score: attacker.score,
          },
        });

        const reachedLimit =
          room.gameMode === 'tdm'
            ? room.teamScores.alpha >= room.scoreLimit ||
              room.teamScores.omega >= room.scoreLimit
            : attacker.kills >= room.scoreLimit;

        if (reachedLimit) {
          endMatch(room);
        }
      }
    });

    socket.on('bot:hit', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.phase !== 'playing' || !room.invasion) return;

      const attacker = room.players.get(socket.id);
      if (!attacker || !attacker.isAlive) return;

      const botIdx = room.invasion.bots.findIndex((b) => b.id === payload.botId);
      if (botIdx === -1) return;
      const bot = room.invasion.bots[botIdx];

      const dx = attacker.position[0] - bot.position[0];
      const dz = attacker.position[2] - bot.position[2];
      if (Math.hypot(dx, dz) > MAX_WEAPON_RANGE_METERS) return;

      const isHeadshot = payload.hitZone === 'head';
      const damage = isHeadshot ? BOT_CRIT_DAMAGE : BOT_BODY_DAMAGE;
      bot.health = Math.max(0, bot.health - damage);

      socket.emit('hit:confirmed', {
        targetId: bot.id,
        damage,
        isHeadshot,
        targetHealth: bot.health,
        hitPoint: payload.hitPoint,
        timestamp: Date.now(),
      });

      if (bot.health <= 0) {
        room.invasion.bots.splice(botIdx, 1);
        attacker.kills += 1;
        attacker.score += isHeadshot ? 150 : 100;

        io.to(room.id).emit('player:killed', {
          killerId: attacker.id,
          killerName: attacker.name,
          killerTeam: attacker.team,
          victimId: bot.id,
          victimName: bot.tier === 'enforcer' ? 'Enforcer Drone' : 'Recon Drone',
          victimTeam: 'omega',
          weaponId: payload.weaponId || attacker.activeWeaponId || 'rifle',
          isHeadshot,
          position: [...bot.position],
          killerStats: {
            kills: attacker.kills,
            deaths: attacker.deaths,
            score: attacker.score,
          },
          victimStats: { kills: 0, deaths: 0, score: 0 },
          respawnInMs: 0,
          timestamp: Date.now(),
        });

        if (
          room.invasion.bots.length === 0 &&
          room.invasion.nextWaveAt === null
        ) {
          room.invasion.nextWaveAt = Date.now() + WAVE_INTERMISSION_MS;
        }
      }
    });

    socket.on('player:fall', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const target = room?.players.get(socket.id);
      if (!room || !target || room.phase !== 'playing' || !target.isAlive) return;

      const dmg = Math.max(0, Math.min(60, Math.round(Number(payload.damage) || 0)));
      if (dmg <= 0) return;

      target.health = Math.max(0, target.health - dmg);
      io.to(target.id).emit('player:damaged', {
        attackerId: 'environment',
        attackerName: 'Fall Impact',
        damage: dmg,
        isHeadshot: false,
        health: target.health,
        maxHealth: target.maxHealth,
        armor: target.armor,
        timestamp: Date.now(),
      });

      if (target.health <= 0) {
        scheduleRespawn(room, target, false, {
          id: 'environment',
          name: 'Fall Impact',
          team: 'omega',
        });
      }
    });

    socket.on('window:hit', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const attacker = room?.players.get(socket.id);
      if (!room || !attacker || room.phase !== 'playing' || !attacker.isAlive) return;
      if (typeof payload.windowId !== 'string' || !payload.windowId.trim()) return;
      if (Object.keys(room.windowHits).length > 1000 && !(payload.windowId in room.windowHits)) return;

      const wid = payload.windowId.slice(0, 96);
      const prevHits = Number(room.windowHits[wid] || 0);
      if (prevHits >= 3) return;
      const nextHits = Math.min(3, prevHits + 1);
      room.windowHits[wid] = nextHits;

      io.to(room.id).emit('window:updated', {
        windowId: wid,
        hits: nextHits,
        hitPoint: Array.isArray(payload.hitPoint) ? payload.hitPoint.slice(0, 3) : undefined,
        shooterId: socket.id,
      });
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
        socket.to(currentRoomId).emit('player:left', { id: socket.id });
        cleanupRoomIfEmpty(currentRoomId);
      }
    });
  });

  // Authoritative 25Hz world snapshot + Invasion AI simulation tick
  const tickTimer = setInterval(() => {
    const serverTime = Date.now();
    const dt = TICK_INTERVAL_MS / 1000;

    for (const room of rooms.values()) {
      if (room.players.size === 0) continue;

      if (room.gameMode === 'invasion' && room.invasion && room.phase === 'playing') {
        if (
          room.invasion.nextWaveAt !== null &&
          serverTime >= room.invasion.nextWaveAt
        ) {
          spawnWaveBots(
            room.invasion,
            room.invasion.wave + 1,
            ARENA_SPAWNS,
            Array.from(room.players.values()),
            CAMPUS_OBSTACLES
          );
        }

        const simResult = stepInvasionSimulation(
          room.invasion,
          dt,
          serverTime,
          Array.from(room.players.values()),
          ARENA_SPAWNS,
          ARENA_BOUNDS,
          CAMPUS_OBSTACLES
        );

        for (const hit of simResult.playerHits) {
          const target = room.players.get(hit.playerId);
          if (!target || !target.isAlive) continue;

          const curArmor = typeof target.armor === 'number' ? target.armor : 50;
          const armorAbsorb =
            curArmor > 0 ? Math.min(curArmor, Math.floor(hit.damage * 0.3)) : 0;
          const hpLoss = Math.max(1, hit.damage - armorAbsorb);

          target.armor = Math.max(0, curArmor - armorAbsorb);
          target.health = Math.max(0, target.health - hpLoss);

          io.to(target.id).emit('player:damaged', {
            attackerId: hit.botId,
            attackerName: 'Hostile Drone',
            damage: hpLoss,
            isHeadshot: false,
            health: target.health,
            maxHealth: target.maxHealth,
            armor: target.armor,
            timestamp: serverTime,
          });

          if (target.health <= 0) {
            scheduleRespawn(room, target, false, {
              id: hit.botId,
              name: 'Hostile Drone',
              team: 'omega',
            });
          }
        }
      } else if (room.phase === 'playing' && serverTime >= room.matchEndsAt) {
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
      rooms.clear();
      io.close();
    },
  };
}
