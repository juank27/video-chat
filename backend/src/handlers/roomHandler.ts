import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  JoinRoomPayload,
} from "../types";
import type { RoomManager } from "../rooms";

type IO = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerRoomHandlers(io: IO, socket: Sock, roomManager: RoomManager): void {
  socket.on("join-room", (payload: JoinRoomPayload) => {
    const { roomId, displayName } = payload ?? {};

    if (!roomId || typeof roomId !== "string") {
      socket.emit("error", { message: "Invalid payload: roomId is required" });
      return;
    }

    const name =
      typeof displayName === "string" && displayName.trim()
        ? displayName.trim().slice(0, 40)
        : undefined;
    socket.data.displayName = name;

    const existingPeers = roomManager.joinRoom(roomId, socket.id);
    socket.join(roomId);

    socket.emit("existing-peers", {
      peers: existingPeers.map((socketId) => ({
        socketId,
        displayName: io.sockets.sockets.get(socketId)?.data.displayName,
      })),
    });

    socket.to(roomId).emit("user-joined", { socketId: socket.id, displayName: name });
  });

  socket.on("leave-room", () => {
    const result = roomManager.leaveRoom(socket.id);
    if (!result) return;
    socket.leave(result.roomId);
    io.to(result.roomId).emit("user-left", { socketId: socket.id });
  });

  socket.on("disconnect", () => {
    const result = roomManager.leaveRoom(socket.id);
    if (!result) return;
    io.to(result.roomId).emit("user-left", { socketId: socket.id });
  });
}
