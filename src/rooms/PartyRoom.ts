import { Room, type Client } from "colyseus";

type JoinOptions = {
  displayName?: string;
  mode?: "coop" | "pvp";
};

type LobbyPlayer = {
  sessionId: string;
  displayName: string;
  ready: boolean;
  joinedAt: number;
};

/**
 * First networking milestone:
 * - real WebSocket room lifecycle
 * - server-controlled 2–8 player capacity
 * - player join/leave notifications
 * - ready state for a future lobby UI
 *
 * Movement, combat, mission state, Supabase identity verification,
 * private room codes and Team Fill are deliberately not enabled yet.
 */
export class PartyRoom extends Room {
  maxClients = 8;

  private players = new Map<string, LobbyPlayer>();
  private mode: "coop" | "pvp" = "coop";

  onCreate(options: JoinOptions) {
    this.maxClients = 8;
    this.mode = options.mode === "pvp" ? "pvp" : "coop";

    this.onMessage("ready", (client, message: { ready?: unknown }) => {
      const player = this.players.get(client.sessionId);
      if (!player || typeof message?.ready !== "boolean") return;

      player.ready = message.ready;
      this.broadcastLobby();
    });

    this.onMessage("request_lobby", (client) => {
      client.send("lobby", this.lobbySnapshot());
    });
  }

  onJoin(client: Client, options: JoinOptions) {
    const displayName =
      typeof options?.displayName === "string"
        ? options.displayName.trim().slice(0, 20)
        : "";

    this.players.set(client.sessionId, {
      sessionId: client.sessionId,
      displayName: displayName || `Player ${this.players.size + 1}`,
      ready: false,
      joinedAt: Date.now(),
    });

    this.broadcastLobby();
    console.log(`Player joined ${this.roomId}: ${client.sessionId}`);
  }

  onLeave(client: Client) {
    this.players.delete(client.sessionId);
    this.broadcastLobby();
    console.log(`Player left ${this.roomId}: ${client.sessionId}`);
  }

  private lobbySnapshot() {
    return {
      roomId: this.roomId,
      mode: this.mode,
      maxPlayers: this.maxClients,
      playerCount: this.players.size,
      players: Array.from(this.players.values()),
    };
  }

  private broadcastLobby() {
    this.broadcast("lobby", this.lobbySnapshot());
  }
}