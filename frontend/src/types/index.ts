export interface Peer {
  peerId: string;
  stream: MediaStream | null;
  displayName?: string;
  isMuted: boolean;
  isCameraOff: boolean;
}

export interface ChatMessage {
  id: string;
  fromSocketId: string;
  senderLabel: string;
  text: string;
  timestamp: number;
}

export interface WebRTCState {
  peers: Peer[];
  localStream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
  isSharingScreen: boolean;
  toggleMute: () => void;
  toggleCamera: () => Promise<void>;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => void;
  leaveRoom: () => void;
  localSocketId: string | null;
}

export interface ChatState {
  messages: ChatMessage[];
  sendMessage: (text: string) => void;
}
