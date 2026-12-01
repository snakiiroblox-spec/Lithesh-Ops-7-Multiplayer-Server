import { defineRoom, defineServer } from "colyseus";
import { PartyRoom } from "./rooms/PartyRoom.js";

const port = Number(process.env.PORT ?? 2567);

const server = defineServer({
  rooms: {
    party: defineRoom(PartyRoom),
  },
  express: (app) => {
    app.get("/", (_request, response) => {
      response.status(200).json({
        name: "Lithesh Ops 7 Multiplayer Server",
        status: "online",
        stage: "foundation",
        note: "Room networking is being built; this is not yet connected to the live game.",
      });
    });

    app.get("/health", (_request, response) => {
      response.status(200).json({ ok: true });
    });
  },
});

server.listen(port);
console.log(`Lithesh Ops 7 multiplayer server listening on port ${port}`);