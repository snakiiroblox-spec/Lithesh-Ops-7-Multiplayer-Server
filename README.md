# Lithesh Ops 7 — Multiplayer Server

This repository contains the first server-side foundation for online multiplayer.

## Current stage

**Foundation only — not live multiplayer yet.**

Included:
- Colyseus 0.18 server entry point
- WebSocket room lifecycle
- Server-enforced maximum of 8 players per room
- Co-op/PvP room mode metadata
- Lobby player list and ready-state messages
- HTTP health endpoint
- Environment-variable template and secret-safe ignore rules

Not implemented yet:
- Supabase access-token verification and account-to-player identity
- Public matchmaking / Team Fill queue
- Private rooms and join codes
- Authoritative movement, shooting, damage, NPCs and mission objectives
- Connection to the Lithesh Ops 7 Netlify client
- Production hosting

Do not advertise this server as playable multiplayer until those items are implemented and tested.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

The server listens on port 2567 by default. Open http://localhost:2567/ for the status response and http://localhost:2567/health for the health check.

## Build

```bash
npm run typecheck
npm run build
npm start
```

## Security

- Never commit `.env`, database passwords, Supabase secret keys, or service-role keys.
- The browser must use only the Supabase publishable key.
- Player identity must be verified on the server before trusting room actions.
- The server, not the browser, must validate combat, rewards and mission progress.

## Planned milestones

1. Finish authenticated room joining with Supabase Auth.
2. Add public matchmaking and Team Fill.
3. Add private rooms with short join codes.
4. Synchronize player transforms and animations.
5. Move combat, health, NPCs and mission state to the server.
6. Connect the existing game lobby and test with multiple browsers.
7. Deploy to a WebSocket-capable Node.js host.

See the official [Colyseus documentation](https://docs.colyseus.io/) before changing framework APIs.