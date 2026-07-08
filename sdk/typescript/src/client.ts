/**
 * @pokeisland/sdk — official TypeScript client for the POKEISLAND Game API.
 *
 * The gateway is server-authoritative: this client never decides a gacha
 * outcome, a rank change, or a payout. It submits requests and reads
 * verified results. See ENDPOINTS.md for the full surface.
 */

export interface ClientOptions {
  baseUrl: string;
  /** Optional pre-existing session token. */
  token?: string;
}

export interface PullResult {
  mon: { id: string; name: string; species: number };
  dexIndex: number;
  rarity: 3 | 4 | 5;
  pity: { count: number; guaranteedAt: number };
  seed: number;
}

export interface Ladder {
  season: number;
  endsIn: string;
  pool: number;
  payoutTable: Record<string, number>;
  poolWallet: string;
  top: { rank: number; account: string; points: number }[];
}

export interface AttackResult {
  verified: boolean;
  outcome: "win" | "loss";
  pointsDelta: number;
  newRank: string;
}

export class PokeIslandError extends Error {
  constructor(
    public code: string,
    message: string,
    public requestId?: string,
  ) {
    super(message);
    this.name = "PokeIslandError";
  }
}

export class PokeIslandClient {
  private baseUrl: string;
  private token?: string;

  constructor(opts: ClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/$/, "");
    this.token = opts.token;
  }

  /** Start an anon-guest session (collect + battle, no wallet). */
  async authGuest(): Promise<void> {
    const { token } = await this.post<{ token: string }>("/auth/guest", {});
    this.token = token;
  }

  /** Sign in with a wallet signature over a server nonce. */
  async authWallet(wallet: string, signature: string, nonce: string): Promise<void> {
    const { token } = await this.post<{ token: string }>("/auth/wallet", {
      wallet,
      signature,
      nonce,
    });
    this.token = token;
  }

  readonly gacha = {
    /** Open a ball. The server rolls with locked odds. */
    open: (tier: "poke" | "great" | "ultra" | "master") =>
      this.post<PullResult>("/gacha/open", { tier }),
    dex: () => this.get<{ owned: number; total: number }>("/dex"),
  };

  readonly arena = {
    opponents: () => this.get<{ opponents: unknown[] }>("/arena/opponents"),
    /** Submit a battle; the gateway re-runs it before applying rank. */
    attack: (defenderId: string, seed: number, actions: unknown[]) =>
      this.post<AttackResult>("/arena/attack", { defenderId, seed, actions }),
    setDefense: (monIds: string[]) =>
      this.post<{ defense: string[] }>("/arena/defense", { monIds }),
    ladder: () => this.get<Ladder>("/arena/ladder"),
  };

  // ---- transport ----

  private async get<T>(path: string): Promise<T> {
    return this.request<T>("GET", path);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const json = await res.json();
    if (!res.ok) {
      const e = json?.error ?? {};
      throw new PokeIslandError(e.code ?? "unknown", e.message ?? res.statusText, e.requestId);
    }
    return json as T;
  }
}
