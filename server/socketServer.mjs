import { Server } from 'socket.io';

const TICK_RATE_HZ = 25;
const TICK_INTERVAL_MS = Math.round(1000 / TICK_RATE_HZ);

/**
 * Attach the VCET Campus Arena Socket.io multiplayer handler to an HTTP server.
 * Syncs join/leave, 25Hz player transform snapshots, shooting events, and RTT pings.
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

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('player:join', (payload = {}) => {
      const roomId = typeof payload.roomId === 'string' && payload.roomId.trim()
        ? payload.roomId.trim()
        : 'vcet-arena-1';

      // Leave previous room if switching
      if (currentRoomId && currentRoomId !== roomId) {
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
        position: Array.isArray(payload.position) ? payload.position.slice(0, 3) : [-20, 0.05, 42],
        yaw: typeof payload.yaw === 'number' ? payload.yaw : 0,
        pitch: typeof payload.pitch === 'number' ? payload.pitch : 0,
        health: typeof payload.health === 'number' ? payload.health : 100,
        maxHealth: 100,
        activeWeaponId: payload.activeWeaponId || 'rifle',
        isAlive: payload.isAlive !== false,
        updatedAt: Date.now(),
      };

      room.set(socket.id, player);

      // Send initial room roster to the joining client
      socket.emit('room:state', {
        selfId: socket.id,
        selfTeam: team,
        roomId,
        tickRateHz: TICK_RATE_HZ,
        players: Array.from(room.values()),
      });

      // Notify peers
      socket.to(roomId).emit('player:joined', player);
    });

    socket.on('player:state', (payload = {}) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      const player = room?.get(socket.id);
      if (!player) return;

      if (Array.isArray(payload.position) && payload.position.length === 3) {
        player.position[0] = Number(payload.position[0]) || 0;
        player.position[1] = Number(payload.position[1]) || 0;
        player.position[2] = Number(payload.position[2]) || 0;
      }
      if (typeof payload.yaw === 'number') player.yaw = payload.yaw;
      if (typeof payload.pitch === 'number') player.pitch = payload.pitch;
      if (typeof payload.health === 'number') player.health = payload.health;
      if (typeof payload.activeWeaponId === 'string') {
        player.activeWeaponId = payload.activeWeaponId;
      }
      if (typeof payload.isAlive === 'boolean') player.isAlive = payload.isAlive;
      player.updatedAt = Date.now();
    });

    socket.on('player:shoot', (payload = {}) => {
      if (!currentRoomId) return;
      socket.to(currentRoomId).emit('player:shoot', {
        shooterId: socket.id,
        origin: payload.origin,
        direction: payload.direction,
        hitPoint: payload.hitPoint,
        weaponId: payload.weaponId || 'rifle',
        timestamp: payload.timestamp || Date.now(),
      });
    });

    socket.on('ping:check', (clientTime, ack) => {
      if (typeof ack === 'function') {
        ack(clientTime);
      }
    });

    socket.on('disconnect', () => {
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
      io.close();
    },
  };
}
