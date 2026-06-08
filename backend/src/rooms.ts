export class RoomManager {
  private rooms = new Map<string, Set<string>>();
  private sockets = new Map<string, string>();

  joinRoom(roomId: string, socketId: string): string[] {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }
    const room = this.rooms.get(roomId)!;
    const existingPeers = Array.from(room).filter((id) => id !== socketId);
    room.add(socketId);
    this.sockets.set(socketId, roomId);
    return existingPeers;
  }

  leaveRoom(socketId: string): { roomId: string; remaining: string[] } | null {
    const roomId = this.sockets.get(socketId);
    if (!roomId) return null;

    this.sockets.delete(socketId);
    const room = this.rooms.get(roomId);
    if (room) {
      room.delete(socketId);
      if (room.size === 0) {
        this.rooms.delete(roomId);
      }
    }

    const remaining = room ? Array.from(room) : [];
    return { roomId, remaining };
  }

  getPeersInRoom(roomId: string): string[] {
    return Array.from(this.rooms.get(roomId) ?? []);
  }

  getRoomBySocket(socketId: string): string | undefined {
    return this.sockets.get(socketId);
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getSocketCount(): number {
    return this.sockets.size;
  }
}
