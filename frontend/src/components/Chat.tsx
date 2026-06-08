"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/types";

interface ChatProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isOpen: boolean;
  onClose: () => void;
  localSocketId: string | null;
}

export default function Chat({ messages, onSendMessage, isOpen, onClose, localSocketId }: ChatProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput("");
  }

  if (!isOpen) return null;

  return (
    <div className="absolute right-0 top-0 bottom-0 w-72 bg-gray-900 border-l border-gray-800 flex flex-col shadow-xl z-20">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <span className="font-semibold text-sm">Chat</span>
        <button
          onClick={onClose}
          aria-label="Cerrar chat"
          className="text-gray-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {messages.length === 0 && (
          <p className="text-gray-500 text-xs text-center mt-4">No hay mensajes aún</p>
        )}
        {messages.map((msg) => {
          const isOwn = msg.fromSocketId === localSocketId;
          return (
            <div key={msg.id} className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
              <span className="text-xs text-gray-400 mb-0.5">{msg.senderLabel}</span>
              <div
                className={`max-w-[90%] px-3 py-1.5 rounded-2xl text-sm ${
                  isOwn
                    ? "bg-indigo-600 text-white rounded-tr-sm"
                    : "bg-gray-700 text-gray-100 rounded-tl-sm"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-3 py-3 border-t border-gray-800 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Mensaje..."
          className="flex-1 bg-gray-800 text-white text-sm rounded-full px-3 py-1.5 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          aria-label="Enviar"
          className="w-8 h-8 bg-indigo-600 hover:bg-indigo-500 rounded-full flex items-center justify-center transition-colors"
        >
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </div>
  );
}
