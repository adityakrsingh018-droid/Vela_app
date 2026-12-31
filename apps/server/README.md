# @vela/server

Local-first Express + Socket.IO backend for **Vela** (`#1E3A8A` / `#14B8A6`).

## Features

- **Zero-infra local-first SQLite** powered by Node's built-in `node:sqlite` (`DatabaseSync`) — no native C++ compilation required on Windows, macOS, or Linux.
- **Auto-seeded on first run** with Alex Rivera (`@alex`), 6 contacts + pinned Vela AI assistant, 1:1 & group chats, Community, 24h Status items, Moments feed, Official Accounts/Channels, Mini-Programs metadata, Wallet ($420.50 + transactions + Red Packet demo), and Call history.
- **REST API** (`/api/*`) + **Realtime & WebRTC signaling** over Socket.IO on port `4000` (configurable via `PORT`).
- **Gemini AI Proxy** (`/api/ai/*`) using `@google/genai`:
  - `gemini-helium` — smart replies, tone rewrite, inline translate, chat catch-up digest, AI assistant chat, Moments caption helper
  - `gemini-transcribe-1` (`v1beta`) — voice note transcription & summary
  - `gemini-nano-banana-2.1` — avatar & custom sticker generation
  - Gracefully falls back to structured mock responses with `demoMode: true` when `GEMINI_API_KEY` is unset.

## Database Modes (`DATABASE_MODE`)

```env
DATABASE_MODE=sqlite   # default (local-first, offline-ready)
SQLITE_PATH=./data/vela.sqlite
```

PostgreSQL is **optional and never required**. Reference Prisma schemas are provided for both modes:

- `prisma/schema.sqlite.prisma` — mirrors the local SQLite tables
- `prisma/schema.postgresql.prisma` — optional PostgreSQL schema for hosted/team deployments (`DATABASE_MODE=postgres` + `DATABASE_URL`)

## Commands

```bash
npm run dev:server   # start with watch mode on http://localhost:4000
npm run build:server # compile TypeScript to dist/
npm test             # run smoke tests (health, CRUD, moments, wallet, AI fallback)
```
