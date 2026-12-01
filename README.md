# Lithesh Ops 7 — Multiplayer Server

This repository contains the server-side foundation for online multiplayer.

## Current stage

**Matchmaking foundation — not live multiplayer yet.**

Included:
- Colyseus 0.18 server entry point
- Supabase access-token verification through the Supabase Auth user endpoint
- Verified Supabase user ID attached to each joined player
- Server-enforced maximum of 8 players per room
- Public room matching filtered by co-op/PvP mode
- Built-in lobby listing with live room metadata
- Optional invite-only rooms, currently shared by room ID
- Lobby player list and ready-state messages
- HTTP health endpoint

Not implemented yet:
- Human-friendly private room codes
- Team Fill that groups a pre-made party together
- Authoritative movement, shooting, damage, NPCs and mission objectives
- Connection to the Lithesh Ops 7 Netlify client
- Production hosting
- A successful build or multiplayer test

Do not advertise this server as playable multiplayer until the client is connected and the complete flow is tested.

## Matchmaking behavior

The future game client will use Colyseus `joinOrCreate("party", { mode: "coop" })` or `joinOrCreate("party", { mode: "pvp" })` for public matchmaking. Colyseus reuses a compatible room while it has room for another player, up to the server limit of eight.

For a private invite-only lobby, the client will create a room with `privateRoom: true` and share the returned room ID with invited players. Private rooms are hidden from public listings and are not selected by public matchmaking. A short human-friendly join code still needs to be built.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the server's private environment. Never put a Supabase secret/service-role key in the browser or commit it to GitHub. The server listens on port 2567 by default. Open http://localhost:2567/ for the status response and http://localhost:2567/health for the health check.

## Build

```bash
npm run typecheck
npm run build
npm start
```

## Security

- The server validates the Supabase access token before allowing a player to join.
- Never commit `.env`, database passwords, Supabase secret keys, or service-role keys.
- The browser must use only the Supabase publishable key.
- The server, not the browser, must validate combat, rewards and mission progress.

## Planned milestones

1. Run CI typecheck/build and fix any framework/API issues it finds.
2. Add human-friendly private room codes and party-based Team Fill.
3. Synchronize player transforms and animations.
4. Move combat, health, NPCs and mission state to the server.
5. Connect the existing game lobby and test with multiple browsers.
6. Deploy to a WebSocket-capable Node.js host.

See the official [Colyseus matchmaking](https://docs.colyseus.io/matchmaker) and [room visibility](https://docs.colyseus.io/matchmaker/visibility) documentation.
