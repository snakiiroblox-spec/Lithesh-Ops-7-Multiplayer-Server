import { Room, type Client, type AuthContext } from "colyseus";

type JoinOptions = {
  displayName?: string;
  mode?: "coop" | "pvp";
  /** Create an invite-only room. Share its room ID with invited players. */
  privateRoom?: boolean;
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
 * Server-side lobby foundation:
 * - validates Supabase access tokens before allowing a room join
 * - public co-op/PvP matchmaking pools, filtered by mode
 * - optional invite-only rooms (joinable by room ID)
 * - server-controlled maximum of eight players
 * - lobby listing metadata and ready-state messages
 *
 * Human-friendly room codes, Team Fill party grouping, gameplay state
 * synchronization and the actual game-client connection remain future work.
 */
export class PartyRoom extends Room {
  maxClients = 8;

  private players = new Map<string, LobbyPlayer>();
  private mode: "coop" | "pvp" = "coop";
  private isPrivateRoom = false;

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

  async onCreate(options: JoinOptions) {
    this.maxClients = 8;
    this.mode = options.mode === "pvp" ? "pvp" : "coop";
    this.isPrivateRoom = options.privateRoom === true;

    await this.setMatchmaking({
      private: this.isPrivateRoom,
      metadata: {
        mode: this.mode,
        maxPlayers: this.maxClients,
        playerCount: 0,
      },
    });
  }

  async onJoin(client: Client, options: JoinOptions, auth?: SupabaseAuth) {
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

    await this.updateListingMetadata();
    this.broadcastLobby();
    console.log(`Player joined ${this.roomId}: ${auth.userId}`);
  }

  async onLeave(client: Client) {
    this.players.delete(client.sessionId);
    await this.updateListingMetadata();
    this.broadcastLobby();
    console.log(`Player left ${this.roomId}: ${client.sessionId}`);
  }

  private async updateListingMetadata() {
    await this.setMetadata({
      mode: this.mode,
      maxPlayers: this.maxClients,
      playerCount: this.players.size,
    });
  }

  private lobbySnapshot() {
    return {
      roomId: this.roomId,
      mode: this.mode,
      private: this.isPrivateRoom,
      maxPlayers: this.maxClients,
      playerCount: this.players.size,
      players: Array.from(this.players.values()),
    };
  }

  private broadcastLobby() {
    this.broadcast("lobby", this.lobbySnapshot());
  }
}
