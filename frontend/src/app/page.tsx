"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const DISPLAY_NAME_KEY = "displayName";

// crypto.randomUUID() requires a secure context (HTTPS or localhost).
// This fallback works on plain HTTP (e.g. local network IP).
function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function HomePage() {
  const router = useRouter();
  const [joinId, setJoinId] = useState("");
  const [name, setName] = useState("");

  // Prefill from localStorage after mount to avoid a hydration mismatch.
  useEffect(() => {
    setName(localStorage.getItem(DISPLAY_NAME_KEY) ?? "");
  }, []);

  function saveName() {
    const trimmed = name.trim().slice(0, 40);
    if (trimmed) localStorage.setItem(DISPLAY_NAME_KEY, trimmed);
    else localStorage.removeItem(DISPLAY_NAME_KEY);
  }

  function createRoom() {
    saveName();
    const roomId = generateUUID();
    router.push(`/room/${roomId}`);
  }

  function joinRoom(e: React.FormEvent) {
    e.preventDefault();
    const id = joinId.trim();
    if (!id) return;
    saveName();
    router.push(`/room/${id}`);
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-8 bg-gray-950 text-white p-4">
      <div className="text-center">
        <h1 className="text-5xl font-bold tracking-tight mb-2">VideoChat</h1>
        <p className="text-gray-400 text-lg">Videollamadas P2P en tiempo real</p>
      </div>

      <input
        type="text"
        maxLength={40}
        placeholder="Tu nombre..."
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full max-w-sm px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      <button
        onClick={createRoom}
        className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-lg font-semibold transition-colors shadow-lg shadow-indigo-500/20"
      >
        Crear sala
      </button>

      <div className="flex items-center gap-3 text-gray-500 w-full max-w-sm">
        <hr className="flex-1 border-gray-700" />
        <span className="text-sm">o únete a una existente</span>
        <hr className="flex-1 border-gray-700" />
      </div>

      <form onSubmit={joinRoom} className="flex gap-2 w-full max-w-sm">
        <input
          type="text"
          placeholder="ID de la sala..."
          value={joinId}
          onChange={(e) => setJoinId(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          className="px-5 py-2.5 bg-gray-700 hover:bg-gray-600 rounded-xl font-medium transition-colors"
        >
          Unirse
        </button>
      </form>
    </main>
  );
}
