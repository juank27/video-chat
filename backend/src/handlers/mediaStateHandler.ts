import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  MediaStatePayload,
} from "../types";
import type { RoomManager } from "../rooms";

type IO = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerMediaStateHandlers(io: IO, socket: Sock, roomManager: RoomManager): void {
  socket.on("media-state", (payload: MediaStatePayload) => {
    const { roomId, isMuted, isCameraOff } = payload ?? {};

    if (!roomId || typeof roomId !== "string" || typeof isMuted !== "boolean" || typeof isCameraOff !== "boolean") {
      socket.emit("error", { message: "Invalid media-state payload" });
      return;
    }

    const actualRoom = roomManager.getRoomBySocket(socket.id);
    if (actualRoom !== roomId) {
      socket.emit("error", { message: "You are not in that room" });
      return;
    }

    socket.to(roomId).emit("media-state", {
      socketId: socket.id,
      isMuted,
      isCameraOff,
    });
  });
}
