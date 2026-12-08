# Card Games

An Android-only, offline card-games app with playable Klondike Solitaire and Indian card games. Scores only: no money, chips, purchases, accounts, or online play.

## Run & Operate

- `pnpm --filter @workspace/card-games run dev` — start the Expo app for Android/Expo Go
- `pnpm --filter @workspace/card-games run test` — run the Jest rules tests
- `pnpm --filter @workspace/card-games run typecheck` — typecheck the mobile app
- `pnpm run typecheck` — full typecheck across all packages
- The card-games app has no backend or secrets. `EXPO_PUBLIC_SEO_BASE_PATH` only configures the web route prefix for metadata and the sitemap.

## Stack

- Android mobile app: Expo Router, React Native, TypeScript
- Local persistence: AsyncStorage
- Rules and card logic: pure TypeScript reducers and helpers
- Tests: Jest with the Expo preset

## Where things live

- `artifacts/card-games/app/` — Home, settings, stats, rules, and game routes
- `artifacts/card-games/src/core/` — shared deck, trick, and Teen Patti rules
- `artifacts/card-games/src/games/` — per-game reducers, bots, tables, and rules text
- `artifacts/card-games/src/storage.ts` — on-device preferences, house rules, stats, and game resumes
- `artifacts/card-games/constants/colors.ts` — light apricot-orange theme

## Architecture decisions

- All gameplay and persistence stay on-device; do not add network dependencies for game play.
- Do not add player accounts, login/profile flows, cloud sync, analytics, or crash-reporting uploads. Store settings, stats, house rules, and unfinished games through `src/storage.ts` using AsyncStorage only.
- Keep app data inside the Android app sandbox; do not use secure storage, shared/external files, or cloud containers. Android Auto Backup must stay disabled, and the Settings reset action must clear all game data.
- The `create-launch login` step is Replit development-preview setup, not player authentication; preserve it.
- Mark a game as coming soon only until its rules and playable table have been implemented.
- Scores are the only game values; never add wagering, chips, purchases, or cash-out flows.
- The web build provides crawlable rules and SEO; Android is the only mobile platform.

## Product

The app offers Klondike Solitaire, Teen Patti, 13 Patti, 17 Patti, 7–8, 3–2–5, Twenty-Nine, and Dehla Pakad as playable offline games against computer bots.

## Gotchas

- The audio cue is a bundled local asset; keep it independent of network access and do not enable microphone recording.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
