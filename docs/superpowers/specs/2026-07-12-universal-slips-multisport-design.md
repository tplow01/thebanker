# Universal Slip Parsing + Multi-Sport Expansion — Design

> Date: 2026-07-12. Status: approved (Approach A).
> Canon: `context/strategy.md`. This spec covers Phase 1 only (parser + registry + NFL + MLB).

## Goal

1. Read betslips from **any** sportsbook, including books the parser has never seen.
2. Expand beyond soccer/NBA to NFL, MLB, then NHL (Phase 2) and tennis/UFC/golf (Phase 3, own spec).
3. Keep live auto-grading as the default, degrading gracefully where free data can't grade a prop live.

## Decisions locked during brainstorming

| Question | Decision |
|---|---|
| Sports in scope | NFL, MLB, NHL, tennis/UFC/golf (phased; Phase 1 = NFL + MLB) |
| Tracking depth | Full auto-grading, with visible fallback tiers where data lacks |
| Unknown sportsbooks | Generic-first: Claude vision extracts any slip; known-book rules become confidence boosters |
| Prediction markets (Kalshi) | Out of scope this round |
| Provider budget | Free/cheap tiers only; ESPN public endpoints as the multi-sport backbone |
| Provider strategy | One backbone (ESPN) for new sports; soccer stays Sportmonks, NBA stays theStatsAPI. MLB official StatsAPI is the sanctioned later swap if ESPN prop coverage disappoints |

## Architecture

### Sport registry — `lib/sports/registry.ts` (new)

One config entry per sport; all sport-specific behaviour reads from it:

```ts
interface SportConfig {
  key: string                    // 'nfl', 'mlb', ...
  espnPath: string               // 'football/nfl' — scoreboard/summary endpoints
  oddsApiKey: string             // 'americanfootball_nfl' — parlay.ts market discovery
  icon: string                   // sport icon (palette never changes per locked decision)
  statCatalog: StatDef[]         // MatchStatsSheet display catalog
  graders: Record<string, Grader> // market key → pure grader function
  pollMs: number
  clockShape: 'quarters' | 'innings' | 'halves' | 'periods'
}
```

Existing soccer/NBA if-else branches (`isBasketball`, hardcoded stat catalogs) migrate to registry lookups. Adding a sport = one registry entry + graders.

### Universal ESPN provider — `lib/espn.ts` (generalised from `espnSoccer.ts`)

- Fetches scoreboard + event summary for any `espnPath`.
- Normalises to the existing shared `PlayerMatchStats` type plus a team-level `MatchState` (score, clock/inning, status).
- Serves all NEW sports. Soccer (Sportmonks) and NBA (theStatsAPI) are untouched.
- Typed results, never throws into room code.

### Universal parser — `lib/slips/claudeVision.ts` promoted to primary

Vision extraction returns a universal schema for any slip image:

```ts
{ sportsbook?: string, sport: string,
  legs: [{ market, selection, player?, line?, odds? }],
  oddsFormat, confidence }
```

- The vision prompt receives the registry's market vocabulary per sport.
- `detectSportsbook` + per-book rules in `parser.ts` remain as confidence boosters and odds-format normalisers. Unknown books parse at slightly lower confidence instead of failing.
- `marketSynonyms.ts` gains per-sport sections (NFL: "pass yds", "ATTD"; MLB: "Ks", "total bases").

## Grading tiers (the honest fallback)

Each leg maps to a grader key at parse time, or null:

| Tier | Condition | Behaviour |
|---|---|---|
| LIVE | Grader exists, stat in live box score | Grades live — progress inline, lime/red pulse (as soccer today) |
| FINAL GRADE | Grader exists, stat only in final summary | Badge on leg; resolves when event completes |
| MANUAL | No grader matches the market | Badge on leg; host taps hit/miss at settle |

Every leg always resolves. Degradation is visible, never silent.

## UX changes

- **GamePicker:** registry-driven sport switcher; rich game cards unchanged.
- **Score cards:** D1 mini-scoreboard rail unchanged; registry `clockShape` drives status text (Q3 8:12 / Top 7th).
- **STATS tab:** `MatchStatsSheet.tsx` reads `statCatalog` from the registry.
- **Slip cards:** two new leg badges (FINAL GRADE, MANUAL) using the existing label-tag style. No new visual vocabulary.
- **Upload:** unchanged flow; low confidence routes to existing one-tap uncertain-leg fix. No blocking review gates (locked rule).

## Data flow

```
slip image → claudeVision (universal schema, registry vocab)
          → parser.ts (book hints, odds normalisation, synonyms)
          → leg stored with { sport, market, graderKey | null }

room live → per-sport poll (registry.pollMs) → lib/espn.ts (new sports)
          → PlayerMatchStats / MatchState
          → legTracking.ts resolves via registry.graders
          → Supabase realtime → slip cards update
```

`legTracking.ts` becomes a grader dispatcher; sport knowledge lives in small pure grader functions.

## Error handling

- **ESPN failure/drift:** typed results; 3 consecutive failed polls → stale-data indicator, legs hold last state. Sports isolated from each other.
- **Vision failure:** manual leg entry remains the floor; thresholds route to one-tap fixes.
- **Grader mismatch:** leg goes MANUAL and the raw market string is logged — real usage prioritises which graders to write next.

## Testing

- **Graders:** pure `(leg, stats) → hit | miss | pending | progress`; unit tests per sport (pattern: `legTracking.test.ts`).
- **Parser:** fixture folder of real slip screenshots per book/sport with expected JSON (extends `parser.test.ts`).
- **ESPN normaliser:** saved API response fixtures per sport, so endpoint drift fails a test, not a live room.

## Phasing

1. **Phase 1 (this spec):** registry + universal parser + `lib/espn.ts` + NFL and MLB graders.
2. **Phase 2 (October):** NHL registry entry + graders.
3. **Phase 3 (own spec):** tennis/UFC/golf — event/card model, not fixture model; needs its own design.

## Out of scope

- Kalshi / prediction markets (needs a `resolution: 'stat' | 'market'` leg-model decision in `context/strategy.md` first).
- Paid stats providers.
- Any palette/brand change per sport (icon only, per locked decision).
