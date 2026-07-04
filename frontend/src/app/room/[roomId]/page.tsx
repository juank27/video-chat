"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useChat } from "@/hooks/useChat";
import VideoGrid from "@/components/VideoGrid";
import Controls from "@/components/Controls";
import Chat from "@/components/Chat";

interface PageProps {
  params: Promise<{ roomId: string }>;
}

const DISPLAY_NAME_KEY = "displayName";

export default function RoomPage({ params }: PageProps) {
  const { roomId } = use(params);
  const [displayName, setDisplayName] = useState<string | null>(null);
  // localStorage is read after mount to avoid an SSR/client hydration mismatch.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDisplayName(localStorage.getItem(DISPLAY_NAME_KEY));
    setReady(true);
  }, []);

  if (!ready) return <div className="h-screen bg-gray-950" />;

  if (!displayName) {
    return (
      <NamePrompt
        onSubmit={(name) => {
          localStorage.setItem(DISPLAY_NAME_KEY, name);
          setDisplayName(name);
        }}
      />
    );
  }

  return <RoomView roomId={roomId} displayName={displayName} />;
}

function NamePrompt({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [name, setName] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed.slice(0, 40));
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 bg-gray-950 text-white p-4">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-1">¿Cómo te llamas?</h1>
        <p className="text-gray-400">Tu nombre se mostrará a los demás participantes</p>
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2 w-full max-w-sm">
        <input
          type="text"
          autoFocus
          maxLength={40}
          placeholder="Tu nombre..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl font-medium transition-colors"
        >
          Entrar
        </button>
      </form>
    </main>
  );
}

function RoomView({ roomId, displayName }: { roomId: string; displayName: string }) {
  const router = useRouter();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const prevMsgCount = useRef(0);

  const {
    peers,
    localStream,
    isMuted,
    isCameraOff,
    isSharingScreen,
    localSocketId,
    toggleMute,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    leaveRoom,
  } = useWebRTC(roomId, displayName);

  const { messages, sendMessage } = useChat(roomId, localSocketId, displayName);

  useEffect(() => {
    if (messages.length > prevMsgCount.current && !isChatOpen) {
      setUnreadCount((c) => c + (messages.length - prevMsgCount.current));
    }
    prevMsgCount.current = messages.length;
  }, [messages.length, isChatOpen]);

  function handleToggleChat() {
    setIsChatOpen((prev) => {
      if (!prev) setUnreadCount(0);
      return !prev;
    });
  }

  function handleNewMessage(text: string) {
    sendMessage(text);
  }

  function handleLeave() {
    leaveRoom();
    router.push("/");
  }

  function copyRoomLink() {
    navigator.clipboard.writeText(window.location.href);
  }

  return (
    <div className="relative h-screen bg-gray-950 flex flex-col overflow-hidden">
      {/* Room info bar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 bg-gray-800/80 backdrop-blur-sm rounded-full px-4 py-1.5 flex items-center gap-3 text-sm">
        <span className="text-gray-400">Sala:</span>
        <span className="font-mono text-white text-xs">{roomId.slice(0, 18)}…</span>
        <button
          onClick={copyRoomLink}
          className="text-indigo-400 hover:text-indigo-300 transition-colors text-xs"
        >
          Copiar link
        </button>
      </div>

      {/* Video area */}
      <VideoGrid
        peers={peers}
        localStream={localStream}
        localSocketId={localSocketId}
        localDisplayName={displayName}
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        isSharingScreen={isSharingScreen}
      />

      {/* Controls */}
      <Controls
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        isSharingScreen={isSharingScreen}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onStartScreenShare={startScreenShare}
        onStopScreenShare={stopScreenShare}
        onLeaveRoom={handleLeave}
        onToggleChat={handleToggleChat}
        isChatOpen={isChatOpen}
        unreadCount={unreadCount}
      />

      {/* Chat panel */}
      <Chat
        messages={messages}
        onSendMessage={handleNewMessage}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        localSocketId={localSocketId}
      />
    </div>
  );
}
