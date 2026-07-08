/**
 * basic-usage.ts — a full guest-to-arena flow with @pokeisland/sdk.
 *
 * Run: npx tsx examples/basic-usage.ts
 */

import { PokeIslandClient, PokeIslandError } from "../sdk/typescript/src/client";

async function main() {
  const client = new PokeIslandClient({ baseUrl: "https://pokeisland.fun/api" });

  // 1. Play instantly with no wallet.
  await client.authGuest();
  console.log("Guest session started.");

  // 2. Open an Ultra ball. The server rolls; odds are locked and logged.
  try {
    const pull = await client.gacha.open("ultra");
    console.log(`Pulled ${pull.mon.name} — ${pull.rarity}★ (#${pull.dexIndex}/649)`);
    console.log(`Pity: ${pull.pity.count}/20 -> guaranteed ★4+ in ${20 - pull.pity.count}`);
  } catch (e) {
    if (e instanceof PokeIslandError && e.code === "insufficient_balls") {
      console.log("No balls yet — clear a dungeon or claim a daily quest first.");
    } else {
      throw e;
    }
  }

  // 3. Read the live arena ladder and pool. Every claim resolves to a wallet.
  const ladder = await client.arena.ladder();
  console.log(`Season ${ladder.season} · ends in ${ladder.endsIn}`);
  console.log(`Pool: ${ladder.pool.toLocaleString()} $ISLAND`);
  console.log(`Tonight: #1 ${ladder.payoutTable["1"]} · #2 ${ladder.payoutTable["2"]} · #3 ${ladder.payoutTable["3"]}`);
  console.log(`Verify the pool yourself: ${ladder.poolWallet}`);
}

main().catch((err) => {
  console.error("Flow failed:", err);
  process.exit(1);
});
