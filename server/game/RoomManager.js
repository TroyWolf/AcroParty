import { createRoom, createPlayer, serializeRoom } from './Room.js';
import { generateCode } from '../utils/codeGenerator.js';
import { GAME } from '../config.js';

// Home-page clients browsing "Live now" sit in this socket.io channel and get
// the public room list pushed to them whenever it changes.
export const PUBLIC_ROOMS_CHANNEL = 'browse:public_rooms';
const PUBLIC_LIST_DEBOUNCE_MS = 250;
const PUBLIC_LIST_SAFETY_CHECK_MS = 5_000;

class RoomManager {
  constructor() {
    /** @type {Map<string, import('./Room.js').Room>} */
    this.rooms = new Map();

    this.io = null;
    this._lastPublicList = '[]';
    this._publicListTimer = null;

    // Periodic cleanup of stale rooms
    setInterval(() => this._cleanup(), 60_000);
    // Catch list changes that don't pass through touch()/create/delete
    // (kicks, reconnect windows expiring). Only emits on a real change.
    setInterval(() => this._broadcastPublicList(), PUBLIC_LIST_SAFETY_CHECK_MS);
  }

  setIo(io) {
    this.io = io;
  }

  /**
   * Public rooms that can be joined from the home page: lobby phase, with at
   * least one connected player (an abandoned room lingers until cleanup, and
   * nobody wants to join an empty one).
   */
  publicList() {
    return [...this.rooms.values()]
      .filter(r => r.isPublic && r.phase === 'lobby')
      .map(r => ({
        code: r.code,
        name: r.name,
        playerCount: [...r.players.values()].filter(p => p.disconnectedAt === null).length,
        totalRounds: r.config.totalRounds,
      }))
      .filter(r => r.playerCount > 0);
  }

  /** Something that may affect the public list changed; push it soon. */
  publicListChanged() {
    if (this._publicListTimer) return;
    this._publicListTimer = setTimeout(() => {
      this._publicListTimer = null;
      this._broadcastPublicList();
    }, PUBLIC_LIST_DEBOUNCE_MS);
  }

  _broadcastPublicList() {
    if (!this.io) return;
    const rooms = this.publicList();
    const json = JSON.stringify(rooms);
    if (json === this._lastPublicList) return;
    this._lastPublicList = json;
    this.io.to(PUBLIC_ROOMS_CHANNEL).emit('rooms:public_list', { rooms });
  }

  createRoom(hostSocketId, name = null, isPublic = false) {
    const code = generateCode(new Set(this.rooms.keys()));
    const room = createRoom({ code, hostSocketId, name, isPublic });
    this.rooms.set(code, room);
    this.publicListChanged();
    return room;
  }

  getRoom(code) {
    return this.rooms.get(code?.toUpperCase()) ?? null;
  }

  deleteRoom(code) {
    this.rooms.delete(code);
    this.publicListChanged();
  }

  touch(room) {
    room.lastActivityAt = Date.now();
    this.publicListChanged();
  }

  _cleanup() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      const activePlayers = [...room.players.values()].filter(
        p => p.disconnectedAt === null
      );
      if (activePlayers.length === 0) {
        const idleMs = now - room.lastActivityAt;
        if (idleMs > GAME.ROOM_EMPTY_CLEANUP_MS) {
          this.deleteRoom(code);
        }
      } else if (room.phase === 'game_over') {
        const idleMs = now - room.lastActivityAt;
        if (idleMs > GAME.ROOM_IDLE_CLEANUP_MS) {
          this.deleteRoom(code);
        }
      }
    }
  }
}

export default new RoomManager();
