"use client";

// Only import the type — the value is loaded lazily via require() to avoid
// socket.io-client running localStorage.getItem during Next.js SSR.
import type { Socket } from "socket.io-client";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

type G = typeof globalThis & { __socket?: Socket };

function initSocket(): Socket | null {
  if (typeof window === "undefined") return null;

  const g = globalThis as G;
  if (!g.__socket) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { io } = require("socket.io-client") as typeof import("socket.io-client");
    g.__socket = io(BACKEND_URL, {
      autoConnect: false,
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });
  }
  return g.__socket ?? null;
}

export const socket = initSocket() as Socket;
