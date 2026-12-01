# Lithesh Ops 7 — Multiplayer Server

This repository contains the first server-side foundation for online multiplayer.

## Current stage

**Foundation only — not live multiplayer yet.**

Included:
- Colyseus 0.18 server entry point
- WebSocket room lifecycle
- Supabase access-token verification through the Supabase Auth user endpoint
- Verified Supabase user ID attached to each joined player
- Server-enforced maximum of 8 players per room
- Co-op/PvP room mode metadata
- Lobby player list and ready-state messages
- HTTP health endpoint
- Environment-variable template and secret-safe ignore rules

Not implemented yet:
- Public matchmaking / Team Fill queue
- Private rooms and join codes
- Authoritative movement, shooting, damage, NPCs and mission objectives
- Connection to the Lithesh Ops 7 Netlify client
- Production hosting
- A successful local typecheck/build or multiplayer test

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

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the server's private environment. The server listens on port 2567 by default. Open http://localhost:2567/ for the status response and http://localhost:2567/health for the health check.

## Build

```bash
npm run typecheck
npm run build
npm start
```

## Security

- Never commit `.env`, database passwords, Supabase secret keys, or service-role keys.
- The browser must use only the Supabase publishable key.
- The server validates the Supabase access token before allowing a player to join.
- The server, not the browser, must validate combat, rewards and mission progress.

## Planned milestones

1. Complete a local typecheck/build and test authenticated room joining.
2. Add public matchmaking and Team Fill.
3. Add private rooms with short join codes.
4. Synchronize player transforms and animations.
5. Move combat, health, NPCs and mission state to the server.
6. Connect the existing game lobby and test with multiple browsers.
7. Deploy to a WebSocket-capable Node.js host.

See the official [Colyseus documentation](https://docs.colyseus.io/) before changing framework APIs.
