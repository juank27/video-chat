"use client";

import { useEffect, useState, useCallback } from "react";
import { socket } from "@/lib/socket";
import type { ChatMessage, ChatState } from "@/types";

export function useChat(roomId: string, localSocketId: string | null, displayName?: string): ChatState {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    function handleMessage(payload: {
      fromSocketId: string;
      displayName?: string;
      text: string;
      timestamp: number;
    }) {
      const msg: ChatMessage = {
        id: `${payload.fromSocketId}-${payload.timestamp}`,
        fromSocketId: payload.fromSocketId,
        senderLabel: payload.fromSocketId === localSocketId ? "Tú" : (payload.displayName ?? payload.fromSocketId.slice(0, 6)),
        text: payload.text,
        timestamp: payload.timestamp,
      };
      setMessages((prev) => [...prev, msg]);
    }

    socket.on("chat-message", handleMessage);
    return () => {
      socket.off("chat-message", handleMessage);
    };
  }, [localSocketId]);

  const sendMessage = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      socket.emit("chat-message", { roomId, text: text.trim(), displayName: displayName || undefined });
    },
    [roomId, displayName],
  );

  return { messages, sendMessage };
}
