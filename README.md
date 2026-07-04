# VideoChat

Aplicación de videollamadas P2P en tiempo real construida con WebRTC, Socket.io y Next.js.

## Características

- Video y audio en tiempo real (WebRTC mesh P2P)
- Chat de texto durante la llamada
- Compartir pantalla sin renegociación
- Salas con link único (UUID)
- Hasta ~5 participantes simultáneos

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 4, Socket.io 4, TypeScript |
| Video | WebRTC vanilla (sin SDK externo) |

## Estructura del proyecto

```
video-chat/
├── frontend/    # Next.js app
├── backend/     # Servidor de señalización Express + Socket.io
└── certs/       # Certificados TLS para desarrollo local (no commitear)
```

## Requisitos

- Node.js 18+
- npm 9+

## Configuración

### 1. Variables de entorno

**`backend/.env`** (crear a partir de `backend/.env.example`)
```
PORT=3001
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

> El frontend no necesita variables de entorno: el cliente de socket.io conecta al
> mismo origen de la página y Next.js proxea `/socket.io` hacia `http://localhost:3001`
> (rewrite en `frontend/next.config.ts`).

### 2. Instalar dependencias

```bash
cd backend && npm install
cd frontend && npm install
```

## Ejecutar en desarrollo

```bash
# Terminal 1 — backend
cd backend
npm run dev

# Terminal 2 — frontend
cd frontend
npm run dev:local
```

Abre [http://localhost:3000](http://localhost:3000).

## Acceso desde la red local (HTTPS)

WebRTC requiere HTTPS cuando se accede desde una IP de red (fuera de `localhost`). Para habilitarlo:

### 1. Instalar mkcert

```bash
# macOS
brew install mkcert
mkcert -install

# Linux
apt install libnss3-tools
curl -JLO "https://dl.filippo.io/mkcert/latest?for=linux/amd64"
chmod +x mkcert-v*-linux-amd64 && mv mkcert-v*-linux-amd64 /usr/local/bin/mkcert
mkcert -install
```

### 2. Generar certificados

```bash
mkdir -p certs
mkcert -key-file certs/key.pem -cert-file certs/cert.pem <tu-ip-local> localhost 127.0.0.1
```

### 3. Configurar las variables de entorno

**`backend/.env`**
```
FRONTEND_URL=https://<tu-ip-local>:3000
```

El backend sigue corriendo en HTTP plano: solo el frontend termina TLS, y todo el
tráfico de señalización pasa por el proxy `/socket.io` de Next.js. El browser solo
necesita confiar en el certificado del frontend.

### 4. Levantar con HTTPS

```bash
# Backend (HTTP en 3001, detrás del proxy)
cd backend && npm run dev

# Frontend (HTTPS con los certs de ../certs/)
cd frontend && npm run dev
```

> Los certs generados por mkcert son de confianza en el sistema local. En otros dispositivos de la red instala el CA raíz de mkcert (`mkcert -CAROOT`).

## Scripts disponibles

### Backend

| Script | Descripción |
|--------|-------------|
| `npm run dev` | Servidor con hot-reload (tsx watch) |
| `npm run build` | Compilar TypeScript |
| `npm start` | Ejecutar build de producción |

### Frontend

| Script | Descripción |
|--------|-------------|
| `npm run dev:local` | Desarrollo en localhost (HTTP) |
| `npm run dev` | Desarrollo con HTTPS (requiere certs en `../certs/`) |
| `npm run build` | Build de producción |
| `npm start` | Ejecutar build de producción |
| `npm run type-check` | Verificar tipos TypeScript |

## Verificar que el backend está activo

```bash
curl http://localhost:3001/health
```

Respuesta esperada:
```json
{
  "status": "ok",
  "uptime": 42.3,
  "rooms": 0,
  "connectedSockets": 0
}
```

## Archivos a no commitear

```
backend/.env
frontend/.env.local
certs/
```

Asegúrate de que `.gitignore` los excluye antes de hacer push.
