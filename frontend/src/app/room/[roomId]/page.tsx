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

export default function RoomPage({ params }: PageProps) {
  const { roomId } = use(params);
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
  } = useWebRTC(roomId);

  const { messages, sendMessage } = useChat(roomId, localSocketId);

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
