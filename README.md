# Uwu Song Guess

Standalone Song Guess game, Next.js client and NestJS API. The original `uwu_music` and `uwu-song-guess-server` repositories are independent of this repository.

## Local setup

Requirements: Node.js 22+, Bun 1.4+, Docker Desktop.

1. Install dependencies: `npm --prefix client ci` and, from `server/`, `bun install`.
2. Copy `client/.env.example` to `client/.env.local` and `server/.env.example` to `server/.env`. Change `ADMIN_TOKEN_SECRET` before using the admin page.
3. Start MongoDB replica set and Redis: `docker compose up -d`. Check `docker compose ps` and wait for `mongo-init` to finish.
4. Seed the local song catalog: `npm run db:seed`. Repeating this command preserves `playCount` for existing songs.
5. In separate terminals, run `npm run dev:server` and `npm run dev:client` from this directory.

Open `http://localhost:3000` for the hub, `/game/song-guess` to create a room, and `/admin/songs` to manage songs. The API listens on port 3001. Health check: `http://localhost:3001/health/ready`. MongoDB must run as a replica set because game state uses transactions.

## API settings

The local client uses `http://localhost:3001/api` for game HTTP requests, `http://localhost:3001/api/catalog` for admin requests, and Socket.IO path `/socket.io`. The backend allows `http://localhost:3000` through CORS.

For an ingress that exposes game HTTP at `/api/song-guess` and Socket.IO at `/ws/song-guess/socket.io`, set these in `client/.env.local` before building:

```dotenv
NEXT_PUBLIC_SONG_GUESS_API_ORIGIN=https://api.example.com
NEXT_PUBLIC_SONG_GUESS_API_BASE=https://api.example.com/api/song-guess
NEXT_PUBLIC_SONG_GUESS_SOCKET_PATH=/ws/song-guess/socket.io
```

The ingress must also route `/api/catalog/*` to NestJS for the admin page. Set `CORS_ORIGINS` on the backend to the frontend origin. Never commit `.env` files or use a production MongoDB URI for local development.

## Checks

Run `npm run build`, `npm run test`, and `npm run lint` from the root. Backend integration tests that require MongoDB and Redis use the environment variables described in `server/test/cluster/require-env.mjs`.
