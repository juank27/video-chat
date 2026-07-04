// Minimal RTC type aliases — avoids adding "dom" lib to Node.js tsconfig
export type RTCSessionDescriptionInit = { type: string; sdp: string };
export type RTCIceCandidateInit = {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
};

// ── Inbound payloads (client → server) ──────────────────────────────────────

export interface JoinRoomPayload {
  roomId: string;
  displayName?: string;
}

export interface OfferPayload {
  targetSocketId: string;
  offer: RTCSessionDescriptionInit;
}

export interface AnswerPayload {
  targetSocketId: string;
  answer: RTCSessionDescriptionInit;
}

export interface IceCandidatePayload {
  targetSocketId: string;
  candidate: RTCIceCandidateInit;
}

export interface ChatMessagePayload {
  roomId: string;
  text: string;
  displayName?: string;
}

export interface MediaStatePayload {
  roomId: string;
  isMuted: boolean;
  // "No video is being sent" — true only when camera is off AND not screen sharing.
  isCameraOff: boolean;
}

// ── Outbound payloads (server → client) ─────────────────────────────────────

export interface PeerInfo {
  socketId: string;
  displayName?: string;
}

export interface ExistingPeersPayload {
  peers: PeerInfo[];
}

export interface UserJoinedPayload {
  socketId: string;
  displayName?: string;
}

export interface UserLeftPayload {
  socketId: string;
}

export interface RelayedOfferPayload {
  fromSocketId: string;
  offer: RTCSessionDescriptionInit;
}

export interface RelayedAnswerPayload {
  fromSocketId: string;
  answer: RTCSessionDescriptionInit;
}

export interface RelayedIceCandidatePayload {
  fromSocketId: string;
  candidate: RTCIceCandidateInit;
}

export interface RelayedChatMessagePayload {
  fromSocketId: string;
  displayName?: string;
  text: string;
  timestamp: number;
}

export interface RelayedMediaStatePayload {
  socketId: string;
  isMuted: boolean;
  isCameraOff: boolean;
}

export interface RelayErrorPayload {
  event: "offer" | "answer" | "ice-candidate";
  targetSocketId: string;
  reason: "peer-not-found";
}

export interface SocketErrorPayload {
  message: string;
}

// ── Typed Socket.io event maps ────────────────────────────────────────────────

export interface ClientToServerEvents {
  "join-room": (payload: JoinRoomPayload) => void;
  offer: (payload: OfferPayload) => void;
  answer: (payload: AnswerPayload) => void;
  "ice-candidate": (payload: IceCandidatePayload) => void;
  "chat-message": (payload: ChatMessagePayload) => void;
  "media-state": (payload: MediaStatePayload) => void;
  "leave-room": () => void;
}

export interface ServerToClientEvents {
  "existing-peers": (payload: ExistingPeersPayload) => void;
  "user-joined": (payload: UserJoinedPayload) => void;
  "user-left": (payload: UserLeftPayload) => void;
  offer: (payload: RelayedOfferPayload) => void;
  answer: (payload: RelayedAnswerPayload) => void;
  "ice-candidate": (payload: RelayedIceCandidatePayload) => void;
  "chat-message": (payload: RelayedChatMessagePayload) => void;
  "media-state": (payload: RelayedMediaStatePayload) => void;
  "relay-error": (payload: RelayErrorPayload) => void;
  error: (payload: SocketErrorPayload) => void;
}

export interface InterServerEvents {}
export interface SocketData {
  displayName?: string;
}
