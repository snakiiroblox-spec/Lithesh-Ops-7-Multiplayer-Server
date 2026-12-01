# Lithesh Ops 7 — Multiplayer Server

This repository contains the server-side foundation for online multiplayer.

## Current stage

**Server foundation — not live multiplayer yet.**

Included:
- Colyseus 0.18 server entry point
- Supabase access-token verification through the Supabase Auth user endpoint
- Verified Supabase user ID attached to each joined player
- Server-enforced maximum of 8 players per room
- Public room matching filtered by co-op/PvP mode
- Built-in lobby listing with live room metadata
- Invite-only rooms with six-character room IDs used as join codes
- Basic Team Fill: public matchmaking fills compatible rooms, and PvP players are assigned to the smaller team
- Optional shared `partyId` keeps members of a pre-formed party on the same PvP team
- Lobby player list and ready-state messages
- HTTP health endpoint
- GitHub Actions typecheck/build workflow

Not implemented or verified yet:
- A complete pre-game party/friends/invite interface
- Authoritative movement, shooting, damage, NPCs and mission objectives
- Connection to the Lithesh Ops 7 Netlify client
- Production hosting
- A confirmed successful CI build or multiplayer test

Do not advertise this server as playable multiplayer until the client is connected and the complete flow is tested.

## Matchmaking behavior

The future game client can use:

```ts
client.joinOrCreate("party", { mode: "coop" });
client.joinOrCreate("party", { mode: "pvp" });
```

Co-op and PvP are separate public matchmaking pools. Colyseus reuses a compatible public room while it has space, up to eight players.

For PvP, the server assigns each new player or party to the smaller team. To keep friends together, every member of a pre-formed party must send the same `partyId` when joining. The client-side party creation, invites and party leader flow are not built yet.

## Private room codes

Create a private room with:

```ts
const room = await client.create("party", {
  mode: "coop",
  privateRoom: true
});
const inviteCode = room.id;
```

The server generates a six-character code and uses it as the Colyseus room ID. Share the code only with invited players. They join using:

```ts
const room = await client.joinById(inviteCode);
```

Private rooms are hidden from public matchmaking and listings. Anyone who obtains the code can attempt to join, but they must still authenticate with a valid Supabase session.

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

1. Confirm GitHub Actions typecheck/build passes and fix any errors.
2. Finish the party invite/leader flow and connect it to Team Fill.
3. Connect the existing game lobby and Supabase session to Colyseus.
4. Synchronize player transforms and animations.
5. Move combat, health, NPCs and mission state to the server.
6. Deploy to a WebSocket-capable Node.js host and test with multiple browsers.

See the official [Colyseus matchmaking](https://docs.colyseus.io/matchmaker), [room visibility](https://docs.colyseus.io/matchmaker/visibility), [custom room ID](https://docs.colyseus.io/recipes/custom-room-id), and [authentication](https://docs.colyseus.io/auth/room) documentation.
