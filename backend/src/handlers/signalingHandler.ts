import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  OfferPayload,
  AnswerPayload,
  IceCandidatePayload,
} from "../types";

type IO = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

function relay(
  io: IO,
  socket: Sock,
  event: "offer" | "answer" | "ice-candidate",
  targetSocketId: string,
  payload: object,
): void {
  const target = io.sockets.sockets.get(targetSocketId);
  if (!target) {
    socket.emit("relay-error", { event, targetSocketId, reason: "peer-not-found" });
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (target as any).emit(event, payload);
}

export function registerSignalingHandlers(io: IO, socket: Sock): void {
  socket.on("offer", ({ targetSocketId, offer }: OfferPayload) => {
    relay(io, socket, "offer", targetSocketId, { fromSocketId: socket.id, offer });
  });

  socket.on("answer", ({ targetSocketId, answer }: AnswerPayload) => {
    relay(io, socket, "answer", targetSocketId, { fromSocketId: socket.id, answer });
  });

  socket.on("ice-candidate", ({ targetSocketId, candidate }: IceCandidatePayload) => {
    relay(io, socket, "ice-candidate", targetSocketId, { fromSocketId: socket.id, candidate });
  });
}
