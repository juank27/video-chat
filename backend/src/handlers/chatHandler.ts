import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  ChatMessagePayload,
} from "../types";
import type { RoomManager } from "../rooms";

type IO = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerChatHandlers(io: IO, socket: Sock, roomManager: RoomManager): void {
  socket.on("chat-message", (payload: ChatMessagePayload) => {
    const { roomId, text, displayName } = payload ?? {};

    if (!roomId || typeof roomId !== "string" || !text || typeof text !== "string") {
      socket.emit("error", { message: "Invalid chat-message payload" });
      return;
    }

    const actualRoom = roomManager.getRoomBySocket(socket.id);
    if (actualRoom !== roomId) {
      socket.emit("error", { message: "You are not in that room" });
      return;
    }

    io.to(roomId).emit("chat-message", {
      fromSocketId: socket.id,
      displayName,
      text: text.trim(),
      timestamp: Date.now(),
    });
  });
}
