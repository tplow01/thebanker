# theBanker — Strategy & Locked Decisions (Canon)

> This file is the single source of truth for product decisions and constraints.
> If another doc disagrees with this file, this file wins.
> Last updated: 2026-07-13

## Sources of truth (one file per kind of truth)

| Kind of truth | Lives in |
|---|---|
| Product decisions, constraints, provider status | `context/strategy.md` (this file) |
| Design values (colours, type, spacing, radii) | `lib/tokens.ts` |
| Design rules and rationale | `DESIGN.md` (values there are descriptive; tokens.ts wins on conflict) |
| Implementation status | `TASKS.md` |
| Brand, users, voice | `PRODUCT.md`, `MARKETING.md` |
| Stable project context for agents | `docs/thebanker-briefing.md` |

Do not copy values between these files. Point, don't repeat.

## UX decisions — locked 2026-06-03

| Area | Decision |
|---|---|
| Home | Join-first — join dominant, create secondary |
| Game picker | Rich game cards (not list/pill) |
| Pregame order | Code card → Match → Pot → Slip CTA → Who's in → Share/Copy → Start |
| Code card | SHARE (¾ width, solid lime, left) · COPY (¼ width, outline, right) |
| Bet upload | Screenshot zone — big dashed tap target → photo library |
| Live room | Score carousel + pill tabs: SLIPS / STATS / CHAT |
| Score card density | Score + status only up top; match stats in STATS tab |
| Score card layout | D1 mini-scoreboard rail (locked 2026-06-20) |
| Settle | Ready-state banner + host CONFIRM tap. Never auto-settle, never on score card |
| Navigation | Transforming bottom bar — changes per screen state |
| Slip cards | Name + dashes + multiplier header; all legs always expanded; pending legs show live stat inline |
| Onboarding | No splash → straight to home; name prompt on first action; one-time contextual tooltips |
| Micro-interactions | Leg hit = lime border pulse + haptic; score digit = 1.3× scale + lime over 600ms; goal toast slides from top |
| Multi-sport | Palette identical across sports — sport indicated by icon only on score card |

## Later decisions

- **Predictions are unpriced (2026-07)** — free predictions pick from a points-weighted static market catalog (`lib/predictionMarkets.ts`, no odds provider), scored per leg and ranked by earned points. PredictBuilder is the live builder, in unpriced mode. Corners/cards/booking markets assume the live-stats provider supplies corner and card stats for every offered soccer competition; if a competition without that data is added, gate those markets off via `MarketCaps` in `buildMarketCatalog` (mechanism exists, currently defaults to on).
- **Moments feed cut (2026-07-02)** — trialled on 2026-07-01, dropped the next day (`20260702_drop_moments.sql`). The live room and slip cards already carry the moment; a separate feed diluted it. Do not rebuild without a new decision here.
- **Scorecard** — score-only top box, stats in STATS tab (2026-06-20).
- **Type-scale deviation (recorded 2026-07-12)** — DESIGN.md's One Label Rule bans caps below 12px, but shipped dense label tags use 9–10px (`T.xs = 10`, briefing component vocab fontSize 9). Treated as a sanctioned deviation for micro-tags only until a deliberate pass unifies them; do not "fix" one side to match the other without a decision here.
- **Multi-sport Phase 1 shipped (2026-07-12)** — NFL + MLB via sport registry + ESPN backbone; Phase 2 = NHL (October); Phase 3 = tennis/UFC/golf (own spec). Grading tiers: LIVE / FINAL GRADE / MANUAL.
- **Pot cards blessed (2026-07-13)** — supersedes DESIGN.md §5's "pot deliberately absent": the room pot renders as a card in the pregame lobby and as a swipe-deck card in the live room. The leaderboard still leads the SLIPS tab.
- **Monochrome members (2026-07-13)** — member avatars and chat attribution are monochrome (surface2/borderAccent/mutedAlt); the 7-colour set removed per the one-signal rule.
- **Sheet radius (2026-07-13)** — R.sheet=16 sanctioned for bottom-sheet top corners (platform convention); everything else stays R.base=4.
- **fontSize 20 (2026-07-13)** — de facto scale step used ~15×; tolerated pending a deliberate type pass, do not add new uses.

## Live data providers (status as of 2026-07-12)

| Provider | File | Role | Status |
|---|---|---|---|
| Sportmonks | `lib/sportmonks.ts` | Primary — soccer fixtures, live stats, leg tracking | Active (key in `.env.local`) |
| theStatsAPI | `lib/thestatsapi.ts` | NBA live stats | Active |
| ESPN Soccer | `lib/espnSoccer.ts` | World Cup coverage | Active |
| SportsGameOdds | `lib/sportsGameOdds.ts` | Odds / game picker events | Active |
| ESPN (universal) | lib/espn.ts | NFL + MLB live stats (registry sports) | Active |
| API-Football | removed 2026-07-12 | former primary; account suspended | Deleted (in git history) |
| Sportradar | removed 2026-07-12 | never wired | Deleted (in git history) |

Rule: one primary stats provider at a time. Do not add a provider module unless a route imports it in the same PR.

## Key constraints

- No money transacted on the app — no regulatory overhead. Keep it that way.
- Zero-friction joining: no accounts, name prompt on first action only.
- One accent colour (lime). R.base = 4px always. UPPERCASE buttons. No shadows, gradients, or glassmorphism.
- Next.js 16 has breaking changes — read `node_modules/next/dist/docs/` before writing Next.js code.

## Maintenance

After each sprint (or monthly, whichever comes first):
1. Reconcile `TASKS.md` checkboxes against `git log`.
2. Bump the `Last updated` line here and in `docs/thebanker-briefing.md`.
3. Record any new locked decision in this file with its date, and delete superseded mockups from `docs/`.
4. Run `/retro`.
