import { NetworkStatus, PlayerTransform, RemotePlayerState, ShootEvent, WeaponId } from '../types';

type PlayersListener = (players: RemotePlayerState[]) => void;
type StatusListener = (status: NetworkStatus) => void;
type ShootListener = (event: ShootEvent) => void;

/**
 * Modular multiplayer transport facade.
 * Currently operates in local offline-practice mode with no external socket dependency.
 * Ready to bind Socket.IO / WebSockets / PartyKit in the multiplayer prompt.
 */
export class NetworkManager {
  private status: NetworkStatus = 'offline-practice';
  private roomId = 'vcet-arena-1';
  private localPlayerId = 'local-player';
  private remotePlayers: Map<string, RemotePlayerState> = new Map();

  private playersListeners = new Set<PlayersListener>();
  private statusListeners = new Set<StatusListener>();
  private shootListeners = new Set<ShootListener>();

  getStatus(): NetworkStatus {
    return this.status;
  }

  getRoomId(): string {
    return this.roomId;
  }

  getLocalPlayerId(): string {
    return this.localPlayerId;
  }

  getRemotePlayers(): RemotePlayerState[] {
    return Array.from(this.remotePlayers.values());
  }

  connect(roomId: string, _playerName: string): void {
    this.roomId = roomId;
    // Future: establish WebSocket / Socket.IO connection
    this.setStatus('offline-practice');
  }

  disconnect(): void {
    this.remotePlayers.clear();
    this.emitPlayers();
    this.setStatus('disconnected');
  }

  sendPlayerState(_transform: PlayerTransform, _activeWeaponId: WeaponId, _health: number): void {
    // Future: throttled network state broadcast (~20Hz)
  }

  sendShootEvent(event: ShootEvent): void {
    this.shootListeners.forEach((cb) => cb(event));
    // Future: emit shoot event over network transport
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

  onShootEvent(listener: ShootListener): () => void {
    this.shootListeners.add(listener);
    return () => this.shootListeners.delete(listener);
  }

  private setStatus(next: NetworkStatus): void {
    this.status = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  private emitPlayers(): void {
    const list = this.getRemotePlayers();
    this.playersListeners.forEach((cb) => cb(list));
  }
}

export const networkManager = new NetworkManager();
