"use client";

// Only import the type — the value is loaded lazily via require() to avoid
// socket.io-client running localStorage.getItem during Next.js SSR.
import type { Socket } from "socket.io-client";

type G = typeof globalThis & { __socket?: Socket };

function initSocket(): Socket | null {
  if (typeof window === "undefined") return null;

  const g = globalThis as G;
  if (!g.__socket) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { io } = require("socket.io-client") as typeof import("socket.io-client");
    // Connect to the current page origin — Next.js proxies /socket.io/ to the
    // backend (http://localhost:3001). This way the browser only needs to trust
    // one certificate (the frontend's) regardless of the network configuration.
    g.__socket = io(window.location.origin, {
      autoConnect: false,
      transports: ["polling", "websocket"],
      reconnectionAttempts: 5,
      // The Next.js rewrite proxies /socket.io (no trailing slash) — the
      // backend Server sets addTrailingSlash: false to match.
      addTrailingSlash: false,
    });
  }
  return g.__socket ?? null;
}

export const socket = initSocket() as Socket;
