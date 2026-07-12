# theBanker

A real-time betslip tracker for squads. A host creates a room and gets a 6-digit code, mates join with no account, everyone uploads a betslip screenshot, Claude-powered OCR parses the legs, and the app grades each leg live against real match data until the room settles. No money moves through the app.

## Stack

- **Frontend:** Next.js 16.2.4 (App Router), React 19, TypeScript, Tailwind v4
- **Backend:** Supabase — Postgres, Realtime, anonymous auth (`supabase/`)
- **OCR:** Anthropic SDK, Claude vision (`lib/slips/`)
- **Live stats:** Sportmonks (primary, soccer), theStatsAPI (NBA), ESPN Soccer (World Cup), SportsGameOdds (odds), ESPN (NFL/MLB)

## Getting started

```bash
cp .env.local.example .env.local   # fill in Supabase, Anthropic, Sportmonks keys
npm install
npm run dev                        # http://localhost:3000
```

Note: this Next.js version has breaking changes — read `node_modules/next/dist/docs/` before writing Next.js code.

## Where truth lives

| What | File |
|---|---|
| Locked decisions, constraints, provider status | `context/strategy.md` (canon — wins on conflict) |
| Design values (colours, type, spacing) | `lib/tokens.ts` |
| Design rules and rationale | `DESIGN.md` |
| Task status | `TASKS.md` |
| Brand, users, voice | `PRODUCT.md`, `MARKETING.md` |
| Full project context for agents | `docs/thebanker-briefing.md` |

## Key code

```
components/screens/   — JoinCreate, GamePicker, Pregame, RoomHome, RoomSettle, UploadBet
lib/slips/            — OCR parsing (parser.ts, claudeVision.ts)
lib/legTracking.ts    — live leg resolution
lib/sportmonks.ts     — primary live-stats provider
lib/sports/registry.ts — sport registry (NFL/MLB/NBA/soccer)
lib/espn.ts           — universal ESPN live-stats provider (NFL/MLB)
app/api/              — rooms, parse-slip, live-stats, games, parlay
```
