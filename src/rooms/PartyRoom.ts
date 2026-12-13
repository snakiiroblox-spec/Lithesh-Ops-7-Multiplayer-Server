import { randomInt } from "node:crypto";
import { Room, type Client } from "colyseus";

type JoinOptions = {
  displayName?: string;
  mode?: "coop" | "pvp";
  maxPlayers?: number;
  teamFill?: boolean;
  /** Create an invite-only room and use its six-character room ID as the invite code. */
  privateRoom?: boolean;
  /** Optional shared ID supplied by members of the same pre-formed party. */
  partyId?: string;
};

type SupabaseAuth = {
  userId: string;
};

type LobbyPlayer = {
  sessionId: string;
  userId: string;
  displayName: string;
  partyId: string;
  team: "red" | "blue" | "coop";
  ready: boolean;
  joinedAt: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lastMoveAt: number;
};

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_CHANNEL = "$lithesh_ops_7_private_room_codes";

/**
 * Server-side lobby foundation:
 * - validates Supabase access tokens before allowing a room join
 * - public co-op/PvP matchmaking pools, filtered by mode
 * - optional invite-only rooms with six-character room IDs/codes
 * - server-controlled maximum of eight players per room
 * - basic party grouping and balanced 4v4 PvP team assignment
 * - lobby listing metadata and ready-state messages
 * - sends a single match_start message when every player in a 2+ player room is ready
 *
 * Player position sync is active. Combat and mission-state synchronization
 * are still separate milestones.
 */
export class PartyRoom extends Room {
  override maxClients = 8;

  private players = new Map<string, LobbyPlayer>();
  private partyTeams = new Map<string, "red" | "blue">();
  private mode: "coop" | "pvp" = "coop";
  private isPrivateRoom = false;
  private teamFill = true;
  private matchStarted = false;

  static override async onAuth(
    token: string,
    _options: JoinOptions,
    _context: unknown,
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

  private generateRoomCodeSingle(): string {
    let code = "";
    for (let i = 0; i < 6; i += 1) {
      code += ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)];
    }
    return code;
  }

  private async generatePrivateRoomCode(): Promise<string> {
    const activeCodes = await this.presence.smembers(ROOM_CODE_CHANNEL);
    let code: string;
    do {
      code = this.generateRoomCodeSingle();
    } while (activeCodes.includes(code));

    await this.presence.sadd(ROOM_CODE_CHANNEL, code);
    return code;
  }

  override async onCreate(options: JoinOptions) {
    const requestedMax = Number(options.maxPlayers ?? 8);
    this.maxClients = Number.isFinite(requestedMax)
      ? Math.max(2, Math.min(8, Math.floor(requestedMax)))
      : 8;
    this.mode = options.mode === "pvp" ? "pvp" : "coop";
    this.isPrivateRoom = options.privateRoom === true;
    this.teamFill = options.teamFill !== false;

    if (this.isPrivateRoom) {
      // Colyseus supports custom room IDs. Using the code as the room ID
      // lets clients join directly with joinById(code).
      this.roomId = await this.generatePrivateRoomCode();
    }

    await this.setMatchmaking({
      private: this.isPrivateRoom,
      metadata: {
        mode: this.mode,
        maxPlayers: this.maxClients,
        teamFill: this.teamFill,
        playerCount: 0,
      },
    });

    this.onMessage("ready", (client, ready: unknown) => {
      const player = this.players.get(client.sessionId);
      if (!player) return;
      if (typeof ready !== "boolean") return;
      if (this.matchStarted) return;
      player.ready = ready;
      this.broadcastLobby();
      const players = Array.from(this.players.values());
      if (players.length >= 2 && players.every((entry) => entry.ready)) {
        this.matchStarted = true;
        const payload = { roomId: this.roomId, mode: this.mode, playerCount: players.length, teamFill: this.teamFill, startedAt: Date.now() };
        this.broadcast("match_start", payload);
        this.broadcastLobby();
      }
    });

    this.onMessage("request_lobby", (client) => {
      client.send("lobby", this.lobbySnapshot());
    });

    this.onMessage("move", (client, raw: unknown) => {
      const player = this.players.get(client.sessionId);
      if (!player || !raw || typeof raw !== "object") return;
      const data = raw as Record<string, unknown>;
      const { x, y, z, yaw } = data;
      if (![x, y, z, yaw].every((value) => typeof value === "number" && Number.isFinite(value))) return;
      const now = Date.now();
      if (now - player.lastMoveAt < 40) return;
      player.lastMoveAt = now;
      player.x = Math.max(-250, Math.min(250, x as number));
      player.y = Math.max(0, Math.min(40, y as number));
      player.z = Math.max(-250, Math.min(250, z as number));
      player.yaw = (yaw as number) % (Math.PI * 2);
      this.broadcastPlayers();
    });
  }

  private assignTeam(partyId: string): "red" | "blue" | "coop" {
    if (this.mode === "coop") return "coop";

    const existingTeam = this.partyTeams.get(partyId);
    if (existingTeam) return existingTeam;

    let redCount = 0;
    let blueCount = 0;
    for (const player of this.players.values()) {
      if (player.team === "red") redCount += 1;
      if (player.team === "blue") blueCount += 1;
    }

    const team = redCount < blueCount
      ? "red"
      : blueCount < redCount
        ? "blue"
        : randomInt(2) === 0 ? "red" : "blue";

    this.partyTeams.set(partyId, team);
    return team;
  }

  override async onJoin(client: Client, options: JoinOptions, auth?: SupabaseAuth) {
    if (!auth?.userId) {
      throw new Error("Player account verification failed.");
    }

    const displayName =
      typeof options?.displayName === "string"
        ? options.displayName.normalize("NFKC").trim().slice(0, 20)
        : "";
    const blockedName = /(^|[^a-z0-9])(fuck|shit|bitch|asshole|cunt|nazi|porn|rape|pedo|nigger|faggot|retard|motherfucker|dickhead|whore|slut|admin|administrator|moderator|staff|support)([^a-z0-9]|$)/i;
    if (displayName && (displayName.length < 3 || blockedName.test(displayName))) {
      throw new Error("That operative name is not allowed. Choose a clean name.");
    }

    const requestedPartyId =
      typeof options?.partyId === "string"
        ? options.partyId.trim().slice(0, 48)
        : "";

    const partyId = requestedPartyId || client.sessionId;
    const team = this.assignTeam(partyId);

    this.players.set(client.sessionId, {
      sessionId: client.sessionId,
      userId: auth.userId,
      displayName: displayName || `Player ${this.players.size + 1}`,
      partyId,
      team,
      ready: false,
      joinedAt: Date.now(),
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      lastMoveAt: 0,
    });

    await this.updateListingMetadata();
    this.broadcastLobby();
    this.broadcastPlayers();
    console.log(`Player joined ${this.roomId}: ${auth.userId}`);
  }

  override async onLeave(client: Client) {
    const leaving = this.players.get(client.sessionId);
    this.players.delete(client.sessionId);

    // If a player drops after a match was launched, return the remaining
    // party to a fresh ready check instead of leaving the room stuck "started".
    if (this.matchStarted && this.players.size > 0) {
      this.matchStarted = false;
      for (const player of this.players.values()) player.ready = false;
    }

    if (leaving && !Array.from(this.players.values()).some((p) => p.partyId === leaving.partyId)) {
      this.partyTeams.delete(leaving.partyId);
    }

    await this.updateListingMetadata();
    this.broadcastLobby();
    this.broadcastPlayers();
    console.log(`Player left ${this.roomId}: ${client.sessionId}`);
  }

  override async onDispose() {
    if (this.isPrivateRoom) {
      await this.presence.srem(ROOM_CODE_CHANNEL, this.roomId);
    }
  }

  private async updateListingMetadata() {
    await this.setMetadata({
      mode: this.mode,
      maxPlayers: this.maxClients,
      teamFill: this.teamFill,
      playerCount: this.players.size,
    });
  }

  private lobbySnapshot() {
    return {
      roomId: this.roomId,
      roomCode: this.isPrivateRoom ? this.roomId : null,
      mode: this.mode,
      private: this.isPrivateRoom,
      maxPlayers: this.maxClients,
      playerCount: this.players.size,
      matchStarted: this.matchStarted,
      players: Array.from(this.players.values()),
    };
  }

  private broadcastLobby() {
    this.broadcast("lobby", this.lobbySnapshot());
  }

  private broadcastPlayers() {
    this.broadcast("players", Array.from(this.players.values()).map(({ sessionId, displayName, team, x, y, z, yaw }) => ({ sessionId, displayName, team, x, y, z, yaw })));
  }
}
