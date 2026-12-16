import { io, Socket } from 'socket.io-client';
import {
  BotHitPayload,
  GameModeType,
  HitConfirmedEvent,
  InvasionSnapshot,
  KillFeedEntry,
  MatchEndedEvent,
  MatchSnapshot,
  MatchStartedEvent,
  NetworkStatus,
  PlayerDamagedEvent,
  PlayerHitPayload,
  PlayerRespawnedEvent,
  PlayerTransform,
  PreferredTeamOption,
  RemotePlayerState,
  ShootEvent,
  TeamId,
  Vec3,
  WeaponId,
  WindowUpdateEvent,
} from '../types';

type PlayersListener = (players: RemotePlayerState[]) => void;
type StatusListener = (status: NetworkStatus) => void;
type PingListener = (pingMs: number | null) => void;
type ShootListener = (event: ShootEvent) => void;
type TeamListener = (team: TeamId) => void;
type HitConfirmedListener = (event: HitConfirmedEvent) => void;
type DamagedListener = (event: PlayerDamagedEvent) => void;
type KilledListener = (event: KillFeedEntry) => void;
type RespawnedListener = (event: PlayerRespawnedEvent) => void;
type MatchUpdateListener = (match: MatchSnapshot) => void;
type MatchEndedListener = (event: MatchEndedEvent) => void;
type MatchStartedListener = (event: MatchStartedEvent) => void;
type WindowUpdatedListener = (event: WindowUpdateEvent) => void;
type WindowsSyncListener = (windowHits: Record<string, number>) => void;

const SEND_INTERVAL_MS = 40; // 25 ticks per second
const PING_INTERVAL_MS = 2000;

function resolveSocketUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const queryServer = params.get('server')?.trim();
      if (queryServer) {
        localStorage.setItem('vcet-socket-url', queryServer);
        return queryServer;
      }
      const stored = localStorage.getItem('vcet-socket-url')?.trim();
      if (stored && !process.env.NEXT_PUBLIC_SOCKET_URL) {
        return stored;
      }
    } catch {
      // Ignore storage/URL access errors
    }
  }
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return process.env.NEXT_PUBLIC_SOCKET_URL.trim();
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:3001`;
  }
  return 'http://localhost:3001';
}

export interface ConnectLobbyOptions {
  roomId: string;
  playerName: string;
  gameMode: GameModeType;
  preferredTeam: PreferredTeamOption;
}

export class NetworkManager {
  private socket: Socket | null = null;
  private status: NetworkStatus = 'disconnected';
  private pingMs: number | null = null;
  private roomId = 'VCET-ARENA-1';
  private playerName = 'VCET Cadet';
  private gameMode: GameModeType = 'tdm';
  private preferredTeam: PreferredTeamOption = 'auto';
  private localPlayerId = 'local-player';
  private selfTeam: TeamId = 'alpha';
  private remotePlayers: Map<string, RemotePlayerState> = new Map();
  private latestInvasion: InvasionSnapshot | null = null;

  private lastSentAt = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  private playersListeners = new Set<PlayersListener>();
  private statusListeners = new Set<StatusListener>();
  private pingListeners = new Set<PingListener>();
  private shootListeners = new Set<ShootListener>();
  private teamListeners = new Set<TeamListener>();
  private hitConfirmedListeners = new Set<HitConfirmedListener>();
  private damagedListeners = new Set<DamagedListener>();
  private killedListeners = new Set<KilledListener>();
  private respawnedListeners = new Set<RespawnedListener>();
  private matchUpdateListeners = new Set<MatchUpdateListener>();
  private matchEndedListeners = new Set<MatchEndedListener>();
  private matchStartedListeners = new Set<MatchStartedListener>();
  private windowUpdatedListeners = new Set<WindowUpdatedListener>();
  private windowsSyncListeners = new Set<WindowsSyncListener>();

  getStatus(): NetworkStatus {
    return this.status;
  }

  getPingMs(): number | null {
    return this.pingMs;
  }

  getRoomId(): string {
    return this.roomId;
  }

  getLocalPlayerId(): string {
    return this.localPlayerId;
  }

  getSelfTeam(): TeamId {
    return this.selfTeam;
  }

  getRemotePlayers(): RemotePlayerState[] {
    return Array.from(this.remotePlayers.values());
  }

  getRemotePlayerById(id: string): RemotePlayerState | undefined {
    return this.remotePlayers.get(id);
  }

  getLatestInvasion(): InvasionSnapshot | null {
    return this.latestInvasion;
  }

  connect(options: ConnectLobbyOptions): void {
    this.roomId = (options.roomId || 'VCET-ARENA-1').trim().toUpperCase();
    this.playerName = (options.playerName || 'VCET Cadet').trim();
    this.gameMode = options.gameMode || 'tdm';
    this.preferredTeam = options.preferredTeam || 'auto';

    if (typeof window === 'undefined') return;

    const joinPayload = {
      roomId: this.roomId,
      name: this.playerName,
      gameMode: this.gameMode,
      preferredTeam: this.preferredTeam,
      pingMs: this.pingMs,
    };

    if (this.socket && this.socket.connected) {
      this.socket.emit('player:join', joinPayload);
      return;
    }

    this.cleanupSocket();
    this.setStatus('connecting');

    const url = resolveSocketUrl();
    const socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    this.socket = socket;

    socket.on('connect', () => {
      this.localPlayerId = socket.id || 'local-player';
      this.setStatus('connected');
      socket.emit('player:join', {
        roomId: this.roomId,
        name: this.playerName,
        gameMode: this.gameMode,
        preferredTeam: this.preferredTeam,
        pingMs: this.pingMs,
      });
      this.startPingLoop();
    });

    socket.on(
      'room:state',
      (data: {
        selfId: string;
        selfTeam: TeamId;
        match?: MatchSnapshot;
        players: RemotePlayerState[];
        windowHits?: Record<string, number>;
      }) => {
        if (data.selfId) this.localPlayerId = data.selfId;
        if (data.selfTeam) this.setSelfTeam(data.selfTeam);
        if (data.windowHits) {
          this.windowsSyncListeners.forEach((cb) => cb(data.windowHits!));
        }
        if (data.match) {
          this.latestInvasion = data.match.invasion || null;
          this.matchUpdateListeners.forEach((cb) => cb(data.match!));
        }

        this.remotePlayers.clear();
        for (const p of data.players || []) {
          if (p.id !== this.localPlayerId) {
            this.remotePlayers.set(p.id, p);
          }
        }
        this.emitPlayers();
      }
    );

    socket.on('player:joined', (player: RemotePlayerState) => {
      if (!player || player.id === this.localPlayerId) return;
      this.remotePlayers.set(player.id, player);
      this.emitPlayers();
    });

    socket.on('player:left', (data: { id: string }) => {
      if (!data?.id) return;
      if (this.remotePlayers.delete(data.id)) {
        this.emitPlayers();
      }
    });

    socket.on(
      'world:snapshot',
      (snapshot: {
        serverTime: number;
        match?: MatchSnapshot;
        players: RemotePlayerState[];
      }) => {
        if (snapshot?.match) {
          this.latestInvasion = snapshot.match.invasion || null;
          this.matchUpdateListeners.forEach((cb) => cb(snapshot.match!));
        }
        if (!snapshot?.players) return;

        let rosterChanged = false;
        const seenIds = new Set<string>();

        for (const incoming of snapshot.players) {
          if (incoming.id === this.localPlayerId) continue;
          seenIds.add(incoming.id);

          const existing = this.remotePlayers.get(incoming.id);
          if (!existing) {
            this.remotePlayers.set(incoming.id, incoming);
            rosterChanged = true;
          } else {
            existing.position[0] = incoming.position[0];
            existing.position[1] = incoming.position[1];
            existing.position[2] = incoming.position[2];
            existing.yaw = incoming.yaw;
            existing.pitch = incoming.pitch;
            if (
              existing.activeWeaponId !== incoming.activeWeaponId ||
              existing.isAlive !== incoming.isAlive ||
              existing.health !== incoming.health ||
              existing.kills !== incoming.kills ||
              existing.deaths !== incoming.deaths ||
              existing.score !== incoming.score ||
              existing.pingMs !== incoming.pingMs ||
              existing.team !== incoming.team ||
              existing.name !== incoming.name
            ) {
              existing.activeWeaponId = incoming.activeWeaponId;
              existing.isAlive = incoming.isAlive;
              existing.health = incoming.health;
              existing.kills = incoming.kills;
              existing.deaths = incoming.deaths;
              existing.score = incoming.score;
              existing.pingMs = incoming.pingMs;
              existing.team = incoming.team;
              existing.name = incoming.name;
              rosterChanged = true;
            }
          }
        }

        for (const id of Array.from(this.remotePlayers.keys())) {
          if (!seenIds.has(id)) {
            this.remotePlayers.delete(id);
            rosterChanged = true;
          }
        }

        if (rosterChanged) {
          this.emitPlayers();
        }
      }
    );

    socket.on('player:shoot', (event: ShootEvent) => {
      if (!event || event.shooterId === this.localPlayerId) return;
      this.shootListeners.forEach((cb) => cb(event));
    });

    socket.on('hit:confirmed', (event: HitConfirmedEvent) => {
      this.hitConfirmedListeners.forEach((cb) => cb(event));
    });

    socket.on('player:damaged', (event: PlayerDamagedEvent) => {
      this.damagedListeners.forEach((cb) => cb(event));
    });

    socket.on('player:killed', (raw: Omit<KillFeedEntry, 'id'>) => {
      const entry: KillFeedEntry = {
        ...raw,
        id: `${raw.timestamp}-${raw.victimId}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const victim = this.remotePlayers.get(entry.victimId);
      if (victim) {
        victim.isAlive = false;
        victim.health = 0;
        victim.deaths = entry.victimStats.deaths;
        this.emitPlayers();
      }
      const killer = this.remotePlayers.get(entry.killerId);
      if (killer) {
        killer.kills = entry.killerStats.kills;
        killer.score = entry.killerStats.score;
        this.emitPlayers();
      }
      this.killedListeners.forEach((cb) => cb(entry));
    });

    socket.on('player:respawned', (event: PlayerRespawnedEvent) => {
      if (event.id !== this.localPlayerId) {
        const remote = this.remotePlayers.get(event.id);
        if (remote) {
          remote.position = [...event.position];
          remote.yaw = event.yaw;
          remote.pitch = 0;
          remote.health = event.health;
          remote.isAlive = true;
          this.emitPlayers();
        }
      }
      this.respawnedListeners.forEach((cb) => cb(event));
    });

    socket.on('match:ended', (event: MatchEndedEvent) => {
      this.matchEndedListeners.forEach((cb) => cb(event));
    });

    socket.on('match:started', (event: MatchStartedEvent & { windowHits?: Record<string, number> }) => {
      this.remotePlayers.clear();
      for (const p of event.players || []) {
        if (p.id !== this.localPlayerId) {
          this.remotePlayers.set(p.id, p);
        }
      }
      this.emitPlayers();
      this.windowsSyncListeners.forEach((cb) => cb(event.windowHits || {}));
      this.matchStartedListeners.forEach((cb) => cb(event));
    });

    socket.on('window:updated', (event: WindowUpdateEvent) => {
      if (!event?.windowId) return;
      this.windowUpdatedListeners.forEach((cb) => cb(event));
    });

    socket.on('connect_error', () => {
      this.setPing(null);
      if (this.remotePlayers.size > 0) {
        this.remotePlayers.clear();
        this.emitPlayers();
      }
      this.setStatus('offline-practice');
    });

    socket.on('disconnect', () => {
      this.stopPingLoop();
      this.setPing(null);
      if (this.remotePlayers.size > 0) {
        this.remotePlayers.clear();
        this.emitPlayers();
      }
      this.setStatus('disconnected');
    });
  }

  disconnect(): void {
    this.cleanupSocket();
    this.remotePlayers.clear();
    this.latestInvasion = null;
    this.emitPlayers();
    this.setPing(null);
    this.setStatus('disconnected');
  }

  sendPlayerState(
    transform: PlayerTransform,
    activeWeaponId: WeaponId,
    health: number,
    isAlive = true
  ): void {
    if (!this.socket || !this.socket.connected) return;
    const now = performance.now();
    if (now - this.lastSentAt < SEND_INTERVAL_MS) return;
    this.lastSentAt = now;

    this.socket.volatile.emit('player:state', {
      position: [transform.position[0], transform.feetY, transform.position[2]],
      yaw: transform.yaw,
      pitch: transform.pitch,
      activeWeaponId,
      health,
      isAlive,
      pingMs: this.pingMs,
    });
  }

  sendShootEvent(event: ShootEvent): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('player:shoot', event);
    }
  }

  sendHitEvent(payload: PlayerHitPayload): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('player:hit', payload);
    }
  }

  sendBotHitEvent(payload: BotHitPayload): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('bot:hit', payload);
    }
  }

  sendFallDamage(damage: number): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('player:fall', { damage });
    }
  }

  sendWindowHit(windowId: string, hitPoint: Vec3): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('window:hit', { windowId, hitPoint });
    }
  }

  onPlayersUpdate(listener: PlayersListener): () => void {
    this.playersListeners.add(listener);
    listener(this.getRemotePlayers());
    return () => this.playersListeners.delete(listener);
  }

  onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  onPingChange(listener: PingListener): () => void {
    this.pingListeners.add(listener);
    listener(this.pingMs);
    return () => this.pingListeners.delete(listener);
  }

  onShootEvent(listener: ShootListener): () => void {
    this.shootListeners.add(listener);
    return () => this.shootListeners.delete(listener);
  }

  onSelfTeamChange(listener: TeamListener): () => void {
    this.teamListeners.add(listener);
    listener(this.selfTeam);
    return () => this.teamListeners.delete(listener);
  }

  onHitConfirmed(listener: HitConfirmedListener): () => void {
    this.hitConfirmedListeners.add(listener);
    return () => this.hitConfirmedListeners.delete(listener);
  }

  onPlayerDamaged(listener: DamagedListener): () => void {
    this.damagedListeners.add(listener);
    return () => this.damagedListeners.delete(listener);
  }

  onPlayerKilled(listener: KilledListener): () => void {
    this.killedListeners.add(listener);
    return () => this.killedListeners.delete(listener);
  }

  onPlayerRespawned(listener: RespawnedListener): () => void {
    this.respawnedListeners.add(listener);
    return () => this.respawnedListeners.delete(listener);
  }

  onMatchUpdate(listener: MatchUpdateListener): () => void {
    this.matchUpdateListeners.add(listener);
    return () => this.matchUpdateListeners.delete(listener);
  }

  onMatchEnded(listener: MatchEndedListener): () => void {
    this.matchEndedListeners.add(listener);
    return () => this.matchEndedListeners.delete(listener);
  }

  onMatchStarted(listener: MatchStartedListener): () => void {
    this.matchStartedListeners.add(listener);
    return () => this.matchStartedListeners.delete(listener);
  }

  onWindowUpdated(listener: WindowUpdatedListener): () => void {
    this.windowUpdatedListeners.add(listener);
    return () => this.windowUpdatedListeners.delete(listener);
  }

  onWindowsSync(listener: WindowsSyncListener): () => void {
    this.windowsSyncListeners.add(listener);
    return () => this.windowsSyncListeners.delete(listener);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    const measure = () => {
      if (!this.socket || !this.socket.connected) return;
      const sentAt = performance.now();
      this.socket.emit('ping:check', sentAt, (echoedAt: number) => {
        const rtt = Math.max(1, Math.round(performance.now() - echoedAt));
        this.setPing(rtt);
      });
    };
    measure();
    this.pingTimer = setInterval(measure, PING_INTERVAL_MS);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private cleanupSocket(): void {
    this.stopPingLoop();
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  private setStatus(next: NetworkStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  private setPing(next: number | null): void {
    this.pingMs = next;
    this.pingListeners.forEach((cb) => cb(next));
  }

  private setSelfTeam(team: TeamId): void {
    this.selfTeam = team;
    this.teamListeners.forEach((cb) => cb(team));
  }

  private emitPlayers(): void {
    const list = this.getRemotePlayers();
    this.playersListeners.forEach((cb) => cb(list));
  }
}

export const networkManager = new NetworkManager();
