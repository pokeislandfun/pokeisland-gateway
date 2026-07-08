# Changelog

All notable changes to `pokeisland-gateway` (Game API + SDK) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]
### Added
- `GET /arena/ladder` `poolWallet` field so clients can deep-link to Solscan.

## [0.2.0] - 2026-07-06
### Added
- SDK `arena` namespace: `opponents`, `attack`, `setDefense`, `ladder`.
- `POST /arena/attack` now returns `verified` and rejects mismatched replays with `409 verification_failed`.
### Changed
- Anon-guest sessions issued via `authGuest()` for zero-wallet play.

## [0.1.0] - 2026-06-18
### Added
- Initial Game API surface: auth, gacha, dex, coins, shop, quests.
- `@pokeisland/sdk` TypeScript client scaffold with typed error envelope.
