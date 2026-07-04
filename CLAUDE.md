# VideoChat — CLAUDE.md

## Estructura del proyecto

Monorepo con dos servicios independientes:

```
video-chat/
├── frontend/          # Next.js 15 (App Router) — puerto 3000
├── backend/           # Express + Socket.io — puerto 3001
├── certs/             # cert.pem + key.pem (mkcert para HTTPS local)
├── PLAN.md            # Arquitectura y decisiones de diseño
└── CLAUDE.md
```

## Cómo levantar el proyecto

```bash
# Backend
cd backend && npm run dev

# Frontend (red local con HTTPS)
cd frontend && npm run dev

# Frontend (solo localhost, sin HTTPS)
cd frontend && npm run dev:local
```

### Variables de entorno necesarias

**`backend/.env`**
```
PORT=3001
FRONTEND_URL=https://192.168.1.14:3000
NODE_ENV=development
```

> El backend corre siempre en HTTP plano: el browser nunca le habla directo. El frontend
> termina TLS y Next.js proxea `/socket.io` → `http://localhost:3001` (rewrite en
> `next.config.ts`), así el browser solo necesita confiar en el cert del frontend.
> `frontend/.env.local` ya no es necesario (`NEXT_PUBLIC_BACKEND_URL` quedó sin uso).

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 4, Socket.io 4, TypeScript |
| Video | WebRTC vanilla (mesh P2P, sin SDK externo) |
| Señalización | Socket.io (relay puro — el servidor nunca inspecciona SDP), same-origin vía rewrite de Next.js |
| HTTPS local | mkcert — certs en `certs/` cubren `192.168.1.14 localhost 127.0.0.1` |

## Arquitectura WebRTC

- **Topología**: mesh P2P — cada peer conecta directamente con todos los demás
- **Roles determinísticos**: quien recibe `existing-peers` es el ofertante; quien recibe `user-joined` espera la oferta
- **ICE buffering**: `pendingCandidates` ref acumula candidatos que llegan antes de `setRemoteDescription`; se drenan en `drainCandidates()` inmediatamente después de `setRemoteDescription`
- **Screen share**: `replaceTrack` en todos los senders — sin renegociación SDP
- **Camera toggle**: `track.stop()` al apagar (libera hardware / LED), `getUserMedia` nuevo al reactivar
- **Estado inicial**: se entra a la sala con mic silenciado y cámara apagada — `init()` solo pide `getUserMedia({ audio: true })` (track deshabilitado); el video se adquiere on-demand en `toggleCamera`, así el LED no enciende hasta que el usuario lo pida

## Archivos clave del frontend

| Archivo | Responsabilidad |
|---------|----------------|
| `src/lib/socket.ts` | Singleton socket.io-client (`globalThis.__socket` sobrevive HMR) — conecta a `window.location.origin`, proxeado al backend |
| `src/hooks/useWebRTC.ts` | Lógica WebRTC completa: media, PCs, señalización, cámara, screen share |
| `src/hooks/useChat.ts` | Mensajes de chat vía Socket.io |
| `src/components/VideoTile.tsx` | `<video>` siempre en DOM, visibilidad por CSS (`invisible`) |
| `src/components/VideoGrid.tsx` | Grid CSS responsivo según cantidad de peers |
| `src/components/Controls.tsx` | Barra de controles: mic, cam, pantalla, chat, salir |
| `src/app/room/[roomId]/page.tsx` | Página de sala — usa `use(params)` de React 19; pide el nombre (`localStorage.displayName`) antes de montar los hooks si no existe |

## Archivos clave del backend

| Archivo | Responsabilidad |
|---------|----------------|
| `src/index.ts` | Servidor Express + Socket.io (HTTP plano detrás del proxy de Next.js) |
| `src/rooms.ts` | `RoomManager` — dos Maps para lookup O(1) en ambas direcciones |
| `src/handlers/roomHandler.ts` | `join-room`, `leave-room`, `disconnect` |
| `src/handlers/signalingHandler.ts` | Relay puro de `offer`, `answer`, `ice-candidate` |
| `src/handlers/chatHandler.ts` | `chat-message` con validación de sala |
| `src/handlers/mediaStateHandler.ts` | `media-state` (mic/cámara) con validación de sala |

## Convenciones importantes

- Todos los componentes, hooks y `lib/socket.ts` requieren `"use client"` (usan APIs del browser)
- `srcObject` de `<video>` **siempre** se asigna en `useEffect([stream])`, nunca como atributo JSX
- `videoSenders` ref almacena el `RTCRtpSender` de video por peer — permite `replaceTrack` aunque el track sea `null` (cámara apagada)
- Al crear una `RTCPeerConnection` sin track de video activo, **solo el ofertante** usa `pc.addTransceiver("video", { direction: "sendrecv" })` para que el m-line exista. El respondedor NO pre-crea transceiver de video: por JSEP solo los creados con `addTrack` se asocian a m-lines entrantes, así que uno pre-creado quedaría huérfano (su sender nunca transmite y el m-line se negocia `recvonly`). En su lugar, `handleOffer` adopta el transceiver que crea la oferta remota tras `setRemoteDescription`, lo fuerza a `sendrecv` y registra su sender en `videoSenders`
- El stream remoto de cada peer es un `MediaStream` sintético acumulado desde `ontrack` (`remoteStreams` ref) — no usar `event.streams[0]`: las ofertas con transceiver sin track no llevan msid y llega vacío
- `socket.once("connect", onJoin)` — `join-room` se emite exactamente una vez por conexión
- El socket singleton puede estar ya conectado al navegar entre salas → verificar `socket.connected` antes de llamar `socket.connect()`

## Eventos Socket.io

| Evento | Dirección | Payload |
|--------|-----------|---------|
| `join-room` | C → S | `{ roomId, displayName? }` — el server guarda el nombre en `socket.data` (trim + máx 40 chars) |
| `existing-peers` | S → C | `{ peers: { socketId, displayName? }[] }` |
| `user-joined` | S → C (broadcast) | `{ socketId, displayName? }` |
| `user-left` | S → C (broadcast) | `{ socketId }` |
| `offer` | C → S → C | envío: `{ targetSocketId, offer }` / recibo: `{ fromSocketId, offer }` |
| `answer` | C → S → C | envío: `{ targetSocketId, answer }` / recibo: `{ fromSocketId, answer }` |
| `ice-candidate` | C → S → C | envío: `{ targetSocketId, candidate }` / recibo: `{ fromSocketId, candidate }` |
| `chat-message` | C → S → room | envío: `{ roomId, text, displayName? }` / recibo: `{ fromSocketId, displayName?, text, timestamp }` |
| `media-state` | C → S → room (sin el emisor) | envío: `{ roomId, isMuted, isCameraOff }` / recibo: `{ socketId, isMuted, isCameraOff }` — `isCameraOff` significa "no se envía video" (es `false` durante screen share aunque la cámara esté apagada). Se emite al entrar a la sala y se re-emite en `user-joined` para sincronizar a los recién llegados |

## Gotchas conocidos

1. **WebRTC requiere HTTPS** — `navigator.mediaDevices` es `undefined` en HTTP puro (salvo `localhost`). Usar `npm run dev:local` si se desarrolla solo en localhost.
2. **Certs mkcert** — válidos para `192.168.1.14 localhost 127.0.0.1` hasta 2028. Si cambia la IP de red, regenerar con `mkcert -key-file certs/key.pem -cert-file certs/cert.pem <nueva-ip> localhost 127.0.0.1`.
3. **React Strict Mode** en desarrollo ejecuta los efectos dos veces — el cleanup desconecta el socket y el segundo mount lo reconecta limpiamente.
4. **`videoSenders` ref** — se pobla en `createPeerConnection`. Si un peer se une con la cámara apagada, se crea un transceiver vacío para que `replaceTrack` funcione al reactivar.
5. **`stopScreenShare` con cámara apagada** — verifica `cameraTrackRef.current?.readyState === "live"` antes de restaurar; si la cámara estaba apagada, restaura `null`.
6. **Trailing slash en el proxy de socket.io** — Next.js redirige `/socket.io/` → `/socket.io` (308) antes de evaluar los rewrites, y engine.io por defecto solo atiende el path CON slash. Por eso `next.config.ts` usa `skipTrailingSlashRedirect: true` y **ambos lados** (cliente `io()` y servidor `new Server()`) llevan `addTrailingSlash: false`. Si se quita en uno solo, el handshake devuelve `404 Cannot GET /socket.io` y nadie se conecta a la sala.
