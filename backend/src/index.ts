import http from "http";
import https from "https";
import fs from "fs";
import express from "express";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
} from "./types";
import { RoomManager } from "./rooms";
import { registerHandlers } from "./handlers";

const PORT = parseInt(process.env.PORT ?? "3001", 10);
const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:3000";

const SSL_CERT = process.env.SSL_CERT_FILE;
const SSL_KEY = process.env.SSL_KEY_FILE;
const useHttps =
  SSL_CERT && SSL_KEY && fs.existsSync(SSL_CERT) && fs.existsSync(SSL_KEY);

const app = express();
const httpServer = useHttps
  ? https.createServer(
      { cert: fs.readFileSync(SSL_CERT!), key: fs.readFileSync(SSL_KEY!) },
      app,
    )
  : http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(
  httpServer,
  {
    // The Next.js rewrite proxies /socket.io without the trailing slash that
    // engine.io expects by default — accept the slash-less path instead.
    addTrailingSlash: false,
    cors: {
      origin: FRONTEND_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
  },
);

const roomManager = new RoomManager();

// CORS for regular HTTP routes
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", FRONTEND_URL);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    rooms: roomManager.getRoomCount(),
    connectedSockets: roomManager.getSocketCount(),
    timestamp: new Date().toISOString(),
  });
});

io.on("connection", (socket) => {
  registerHandlers(io, socket, roomManager);
});

process.on("SIGTERM", () => {
  console.log("SIGTERM — closing server");
  io.close();
  httpServer.close(() => process.exit(0));
});

process.on("uncaughtException", (err) => {
  console.error("[FATAL] uncaughtException:", err);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("[FATAL] unhandledRejection:", reason);
  process.exit(1);
});

httpServer.listen(PORT, () => {
  const proto = useHttps ? "https" : "http";
  console.log(`Signaling server running on ${proto}://localhost:${PORT}`);
  console.log(`Allowing connections from: ${FRONTEND_URL}`);
});
