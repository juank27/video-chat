import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
} from "../types";
import type { RoomManager } from "../rooms";
import { registerRoomHandlers } from "./roomHandler";
import { registerSignalingHandlers } from "./signalingHandler";
import { registerChatHandlers } from "./chatHandler";
import { registerMediaStateHandlers } from "./mediaStateHandler";

type IO = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerHandlers(io: IO, socket: Sock, roomManager: RoomManager): void {
  registerRoomHandlers(io, socket, roomManager);
  registerSignalingHandlers(io, socket);
  registerChatHandlers(io, socket, roomManager);
  registerMediaStateHandlers(io, socket, roomManager);
}
