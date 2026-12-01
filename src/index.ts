import { defineRoom, defineServer, LobbyRoom } from "colyseus";
import { PartyRoom } from "./rooms/PartyRoom.js";

const port = Number(process.env.PORT ?? 2567);

const server = defineServer({
  rooms: {
    // The built-in lobby lists public rooms for a future room-browser UI.
    lobby: defineRoom(LobbyRoom),
    // joinOrCreate("party", { mode: "coop" | "pvp" }) fills compatible
    // public rooms until their server-enforced capacity of eight is reached.
    party: defineRoom(PartyRoom)
      .filterBy(["mode", "maxPlayers", "teamFill"])
      .enableRealtimeListing(),
  },
  express: (app) => {
    app.get("/", (_request: unknown, response: { status: (code: number) => { json: (body: unknown) => unknown } }) => {
      response.status(200).json({
        name: "Lithesh Ops 7 Multiplayer Server",
        status: "online",
        stage: "lobby-and-position-sync-foundation",
        note: "The client can connect with Supabase-authenticated sessions, join public/private lobbies, and exchange basic player positions. Combat and mission-state synchronization are not implemented yet.",
      });
    });

    app.get("/health", (_request: unknown, response: { status: (code: number) => { json: (body: unknown) => unknown } }) => {
      response.status(200).json({ ok: true });
    });
  },
});

server.listen(port);
console.log(`Lithesh Ops 7 multiplayer server listening on port ${port}`);
