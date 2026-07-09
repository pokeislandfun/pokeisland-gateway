# ENDPOINTS.md — POKEISLAND Game API

Reference for the POKEISLAND Game API, served from `https://pokeisland.fun/api/*`. The API is implemented as edge functions over managed Postgres. It owns every privileged operation: server-side gacha rolls, the coin ledger, arena matchmaking and rank math, and the replay verifier.

- **Base URL:** `https://pokeisland.fun/api`
- **Format:** JSON over HTTPS
- **Auth:** Bearer session token (wallet-signed or anon-guest)

---

## Authentication

Two session types exist. An **anon-guest** session lets a player collect and battle with no wallet. A **wallet** session unlocks deposits, the shop, and the arena.

### `POST /auth/wallet`

Sign in by proving wallet ownership.

**Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `wallet` | string | Yes | Base58 Solana address |
| `signature` | string | Yes | Signature over the server-issued nonce |
| `nonce` | string | Yes | Nonce from the challenge step |

**Responses**

- `200` — `{ token, account, expiresAt }`
- `401` — invalid signature

All subsequent calls send `Authorization: Bearer <token>`.

---

## Gacha

### `POST /gacha/open`

Open a ball. The roll happens **server-side** with odds locked; the client never decides the outcome.

**Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `tier` | string | Yes | `poke` \| `great` \| `ultra` \| `master` |

**Responses**

- `200` — `{ mon, dexIndex, rarity, pity: { count, guaranteedAt }, seed }`
- `402` — `insufficient_balls`
- `429` — rate limited

The returned `seed` is archived server-side to `gacha_log` so the roll is auditable after the fact.

### `GET /dex`

Return the caller's collection and dex progress.

**Response `200`**

```json
{
  "owned": 104,
  "total": 649,
  "byRarity": { "3": 88, "4": 14, "5": 2 },
  "mons": [{ "id": "m_1a2b", "species": 6, "rarity": 5, "level": 30 }]
}
```

---

## Coins & shop

### `POST /coins/quote`

Get a deposit address and memo. Deposits are detected automatically by the on-chain listener and credited to the coin ledger.

**Response `200`** — `{ depositAddress, memo, rate: "1 SOL = 1000 coins" }`

### `POST /shop/buy`

Debit coins for an item. Paying the top-up in `$ISLAND` grants +25% coins (a portion is burned).

**Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `item` | string | Yes | `great` \| `ultra` \| `master` \| `island_tier_3` \| `island_tier_4` \| `attacks_plus5` \| cosmetic id |

**Responses**

- `200` — `{ balance, granted }`
- `402` — `insufficient_coins`

---

## Arena

### `GET /arena/opponents`

Return 3 matchmaker-selected candidates near the caller's rank. Players cannot freely choose targets (win-trading defense).

**Response `200`** — `{ opponents: [{ id, mons: 4, expectedPts }], refreshesLeft }`

### `POST /arena/attack`

Submit a battle. The server re-runs it through the replay verifier before applying any rank change.

**Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `defenderId` | string | Yes | Opponent account id |
| `seed` | number | Yes | Battle seed used client-side |
| `actions` | array | Yes | Action log `{ turn, actorId, skillId, targetId }` |

**Responses**

- `200` — `{ verified: true, outcome: "win", pointsDelta: 18, newRank: "STORM" }`
- `409` — `verification_failed` (submitted result did not match the replay)
- `402` — `no_attacks_left`
- `429` — rate limited

### `POST /arena/defense`

Set the 4-mon defense the battle AI will run.

**Body** — `{ monIds: [string, string, string, string] }`

**Responses** — `200` `{ defense }` · `422` `invalid_team`

### `GET /arena/ladder`

Season leaderboard plus live pool balance.

**Response `200`**

```json
{
  "season": 3,
  "endsIn": "11d",
  "pool": 412500,
  "payoutTable": { "1": 1000, "2": 500, "3": 250 },
  "poolWallet": "So1scanVerifiablePoolAddress...",
  "top": [{ "rank": 1, "account": "Sky...1a", "points": 1980 }]
}
```

---

## Quests & daily

### `GET /quests`

Daily, weekly, and achievement state, including the login streak.

**Response `200`** — `{ daily: [...], weekly: [...], achievements: [...], streak, lastDaily }`

| Field | Type | Description |
|-------|------|-------------|
| `streak` | number | Login streak as of the last login claim. Carried across day rollover; stored inside the daily state, no schema change. |
| `lastDaily` | string \| null | UTC date of the last login claim — lets clients tell an intact chain (yesterday) from a broken one. |

### `POST /quests/claim`

Claim a completed quest reward (balls).

**Body** — `{ questKey: string }` · **Responses** — `200` `{ granted }` · `409` `already_claimed`

**Login streak:** claiming `login` walks a 7-day calendar instead of paying a flat ball. The chain advances only if the previous claim was yesterday; otherwise it resets to Day 1. The response includes the new `streak`.

| Day | Reward |
|-----|--------|
| 1 | Poké Ball ×2 |
| 2 | Great Ball ×1 |
| 3 | 500 gold |
| 4 | Great Ball ×2 |
| 5 | 10 crystals |
| 6 | Poké Ball ×3 |
| 7 | **Ultra Ball ×1** — then the cycle repeats |

---

## Error envelope

Every error shares one shape:

```json
{ "error": { "code": "verification_failed", "message": "Submitted battle did not match replay.", "requestId": "req_9f3a" } }
```

## Rate limits

Mutating routes (`/gacha/open`, `/arena/attack`, `/shop/buy`, `/quests/claim`) are limited **per account and per IP**. Exceeding a limit returns `429` with a `Retry-After` header. Read routes are limited more loosely.
