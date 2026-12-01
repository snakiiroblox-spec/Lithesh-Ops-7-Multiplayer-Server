import { Room, type Client, type AuthContext } from "colyseus";

type JoinOptions = {
  displayName?: string;
  mode?: "coop" | "pvp";
};

type SupabaseAuth = {
  userId: string;
};

type LobbyPlayer = {
  sessionId: string;
  userId: string;
  displayName: string;
  ready: boolean;
  joinedAt: number;
};

/**
 * First networking milestone:
 * - validates Supabase access tokens before allowing a room join
 * - real WebSocket room lifecycle
 * - server-controlled 2–8 player capacity
 * - player join/leave notifications
 * - ready state for a future lobby UI
 *
 * Movement, combat, mission state, private room codes and Team Fill
 * are deliberately not enabled yet.
 */
export class PartyRoom extends Room {
  maxClients = 8;

  private players = new Map<string, LobbyPlayer>();
  private mode: "coop" | "pvp" = "coop";

  static async onAuth(
    token: string,
    _options: JoinOptions,
    _context: AuthContext,
  ): Promise<SupabaseAuth> {
    const supabaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !publishableKey) {
      throw new Error("Multiplayer server authentication is not configured.");
    }
    if (!token) {
      throw new Error("Please sign in before joining a multiplayer lobby.");
    }

    // Ask Supabase Auth to validate the access token. This avoids
    // implementing JWT signature checks ourselves and supports the
    // project's configured signing-key type.
    const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Your sign-in has expired. Please sign in again.");
    }

    const user = (await response.json()) as { id?: unknown };
    if (typeof user.id !== "string" || user.id.length === 0) {
      throw new Error("Supabase did not return a valid player account.");
    }

    return { userId: user.id };
  }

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

  onJoin(client: Client, options: JoinOptions, auth?: SupabaseAuth) {
    if (!auth?.userId) {
      throw new Error("Player account verification failed.");
    }

    const displayName =
      typeof options?.displayName === "string"
        ? options.displayName.trim().slice(0, 20)
        : "";

    this.players.set(client.sessionId, {
      sessionId: client.sessionId,
      userId: auth.userId,
      displayName: displayName || `Player ${this.players.size + 1}`,
      ready: false,
      joinedAt: Date.now(),
    });

    this.broadcastLobby();
    console.log(`Player joined ${this.roomId}: ${auth.userId}`);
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
