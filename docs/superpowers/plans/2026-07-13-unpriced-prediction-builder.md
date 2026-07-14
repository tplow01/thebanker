# Unpriced Points-Based Prediction Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace result-only free predictions with a points-weighted, odds-free market catalog (result, BTTS, totals, team totals, clean sheet, corners, cards, booking points) built into the existing PredictBuilder chip UI, scored per-leg and ranked by earned points.

**Architecture:** A new pure module `lib/predictionMarkets.ts` generates unpriced `PricedOutcome`-shaped entries (with a `points` value, empty `odds`) per fixture — no network. `PredictBuilder.tsx` drops its odds fetching and renders the catalog with point badges. `lib/predictions.ts` gains `predictionScore` (per-leg earned/potential points) and ranking; `exclusivityKey` learns the new market families. RoomHome shows `EARNED X / Y PTS` and ranks the predictor ladder by earned points. All legs use `action`/`target`/`overUnder`/`teamSide`/`outcome` shapes that `lib/legTracking.ts` already resolves — no resolver changes.

**Tech Stack:** Next.js (App Router), TypeScript, React inline-style components, `tsx --test` (node:test + node:assert) for unit tests.

**Spec:** `docs/superpowers/specs/2026-07-13-unpriced-prediction-builder-design.md`

## Global Constraints

- No new odds/provider dependency; the catalog is pure and synchronous.
- Legs must round-trip through `resolveTrackedLegs` (lib/legTracking.ts) unchanged — the resolver is NOT modified.
- A leg the resolver can't settle stays `pending` and earns 0; it must never become `miss`.
- Per-leg scoring: a missed leg earns 0 but never voids the slip.
- Legacy prediction legs without `points` count a flat 10 pts each.
- Design tokens from `lib/tokens.ts` (`C`, `SF`, `E`); match existing inline-style idiom.
- Tests run via package scripts (`tsx --test`); follow the node:test style in `lib/legTracking.test.ts`.
- Point values (from spec, single source of truth `MARKET_POINTS`): result home/away 10, draw 15; BTTS 10; total goals O/U 2.5 → 10, O/U 1.5 & 3.5 → 15; team total O/U 1.5 → 15; clean sheet 20; corners O/U 8.5 & 10.5 → 15; cards O/U 3.5 & 5.5 → 15; booking points O/U 30.5 → 20; basketball: winner 10, total points O/U 221.5 → 10, team total O/U 110.5 → 15.

---

### Task 1: Market catalog module + `points` field on types

**Files:**
- Modify: `types/index.ts` (add `points?: number` to `PricedOutcome` at ~line 221 and to `Leg` at ~line 106)
- Modify: `lib/predictions.ts:15-51` (`buildPredictionLeg` carries `points` through)
- Create: `lib/predictionMarkets.ts`
- Create: `lib/predictionMarkets.test.ts`
- Modify: `package.json` scripts (add `"test:prediction-markets": "tsx --test lib/predictionMarkets.test.ts"`)

**Interfaces:**
- Consumes: `PricedOutcome`, `Match`, `Leg` from `@/types`; `buildPredictionLeg` from `@/lib/predictions`.
- Produces:
  - `MARKET_POINTS: Record<string, number>` — tuning table, exported.
  - `buildMarketCatalog(match: Match, caps?: MarketCaps): PricedOutcome[]` where `type MarketCaps = { corners?: boolean; cards?: boolean }` (both default `true` for soccer; corners/cards never emitted for basketball).
  - Every returned `PricedOutcome` has `odds: ''`, a stable `id` of the form `pm:<fixtureKey>:<market>:<discriminator>`, and `points` set.
  - `Leg.points?: number` and `PricedOutcome.points?: number` exist on the shared types.

- [ ] **Step 1: Add `points` to the two types**

In `types/index.ts`, add to `interface Leg` (after `tracking`):

```ts
  /** Difficulty points this pick is worth on an unpriced prediction. */
  points?: number
```

Add to `interface PricedOutcome` (after `market`):

```ts
  /** Difficulty points for unpriced prediction outcomes (odds === ''). */
  points?: number
```

- [ ] **Step 2: Carry `points` through `buildPredictionLeg`**

In `lib/predictions.ts`, inside `buildPredictionLeg`'s spread block (after the `outcome.outcome` line, ~line 36), add:

```ts
    ...(typeof outcome.points === 'number' ? { points: outcome.points } : {}),
```

- [ ] **Step 3: Write the failing tests**

Create `lib/predictionMarkets.test.ts`:

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg, Match } from '@/types'
import { buildMarketCatalog, MARKET_POINTS } from './predictionMarkets'
import { buildPredictionLeg } from './predictions'
import { resolveTrackedLegs, type GameLive } from './legTracking'

const soccerMatch: Match = {
  sport: 'soccer',
  competition: 'Premier League',
  fixtureId: 'fx1',
  homeCode: 'ARS', awayCode: 'CHE',
  homeName: 'Arsenal', awayName: 'Chelsea',
} as Match

const nbaMatch: Match = {
  sport: 'basketball',
  competition: 'NBA',
  fixtureId: 'fx2',
  homeCode: 'LAL', awayCode: 'BOS',
  homeName: 'Lakers', awayName: 'Celtics',
} as Match

test('soccer catalog contains every v1 market group with points and empty odds', () => {
  const out = buildMarketCatalog(soccerMatch)
  const actions = new Set(out.map(o => o.action))
  for (const a of ['match_result', 'both_teams_to_score', 'total_goals', 'team_total_goals', 'team_clean_sheet', 'total_corners', 'total_cards', 'booking_points']) {
    assert.ok(actions.has(a), `missing action ${a}`)
  }
  for (const o of out) {
    assert.equal(o.odds, '')
    assert.ok(typeof o.points === 'number' && o.points > 0, `no points on ${o.id}`)
    assert.match(o.id, /^pm:fx1:/)
  }
  // Ids are unique
  assert.equal(new Set(out.map(o => o.id)).size, out.length)
})

test('point values follow MARKET_POINTS: draw beats home win, clean sheet beats BTTS', () => {
  const out = buildMarketCatalog(soccerMatch)
  const draw = out.find(o => o.action === 'match_result' && o.outcome === 'draw')
  const home = out.find(o => o.action === 'match_result' && o.teamSide === 'home')
  const cs = out.find(o => o.action === 'team_clean_sheet' && o.teamSide === 'home')
  const btts = out.find(o => o.action === 'both_teams_to_score' && o.outcome === 'yes')
  assert.equal(draw?.points, 15)
  assert.equal(home?.points, 10)
  assert.equal(cs?.points, 20)
  assert.equal(btts?.points, 10)
})

test('total goals lines: 2.5 is 10pts, 1.5 and 3.5 are 15pts, over and under both emitted', () => {
  const totals = buildMarketCatalog(soccerMatch).filter(o => o.action === 'total_goals')
  assert.equal(totals.length, 6) // 3 lines x over/under
  for (const t of totals) {
    assert.equal(t.points, t.target === 2.5 ? 10 : 15)
    assert.ok(t.overUnder === 'over' || t.overUnder === 'under')
  }
})

test('caps gate corners and cards markets off', () => {
  const out = buildMarketCatalog(soccerMatch, { corners: false, cards: false })
  assert.ok(!out.some(o => o.action === 'total_corners'))
  assert.ok(!out.some(o => o.action === 'total_cards'))
  assert.ok(!out.some(o => o.action === 'booking_points')) // booking points ride the cards cap
  assert.ok(out.some(o => o.action === 'match_result')) // rest untouched
})

test('basketball catalog: winner (no draw), total points, team totals; no soccer markets', () => {
  const out = buildMarketCatalog(nbaMatch)
  const actions = new Set(out.map(o => o.action))
  assert.ok(actions.has('match_winner'))
  assert.ok(actions.has('total_points'))
  assert.ok(actions.has('team_total_points'))
  assert.ok(!out.some(o => o.outcome === 'draw'))
  for (const a of ['both_teams_to_score', 'total_corners', 'total_cards', 'booking_points', 'team_clean_sheet']) {
    assert.ok(!actions.has(a), `unexpected ${a} in basketball catalog`)
  }
})

// ── Round-trip: every catalog outcome becomes a leg the live resolver settles ──

const game = (m: Match): Parameters<typeof buildPredictionLeg>[1] => ({
  fixtureId: m.fixtureId ?? null,
  sport: m.sport ?? 'soccer',
  competition: m.competition,
  homeCode: m.homeCode, awayCode: m.awayCode,
  homeName: m.homeName, awayName: m.awayName,
})

// Final: ARS 2-0 CHE, 11 corners, 4 yellows 1 red (cards 5, booking pts 65).
const finalLive: GameLive = {
  isFinal: true,
  players: [],
  match: {
    homeScore: 2, awayScore: 0,
    stats: [['Corners', '7 - 4'], ['Yellow Cards', '1 - 3'], ['Red Cards', '0 - 1']],
  },
}

test('every soccer catalog leg settles to hit or miss on a final game', () => {
  const legs = buildMarketCatalog(soccerMatch).map(o => buildPredictionLeg(o, game(soccerMatch)))
  const { legs: resolved } = resolveTrackedLegs(legs, new Map([['fx1', finalLive]]))
  for (const leg of resolved) {
    assert.ok(leg.status === 'hit' || leg.status === 'miss', `${leg.text} still ${leg.status}`)
    assert.ok(typeof leg.points === 'number', `${leg.text} lost its points`)
  }
})

test('round-trip resolves correctly: 2-0 home win, BTTS no, under 2.5 misses, home clean sheet hits', () => {
  const catalog = buildMarketCatalog(soccerMatch)
  const pick = (pred: (o: (typeof catalog)[number]) => boolean): Leg => {
    const o = catalog.find(pred)
    assert.ok(o, 'catalog entry not found')
    return buildPredictionLeg(o!, game(soccerMatch))
  }
  const legs = [
    pick(o => o.action === 'match_result' && o.teamSide === 'home'),          // hit
    pick(o => o.action === 'both_teams_to_score' && o.outcome === 'no'),      // hit
    pick(o => o.action === 'total_goals' && o.overUnder === 'under' && o.target === 2.5), // hit (2 goals < 2.5)
    pick(o => o.action === 'team_clean_sheet' && o.teamSide === 'home'),      // hit
    pick(o => o.action === 'total_corners' && o.overUnder === 'over' && o.target === 8.5), // hit (11)
    pick(o => o.action === 'total_cards' && o.overUnder === 'under' && o.target === 3.5),  // miss (5)
    pick(o => o.action === 'booking_points' && o.overUnder === 'over' && o.target === 30.5), // hit (65)
  ]
  const { legs: r } = resolveTrackedLegs(legs, new Map([['fx1', finalLive]]))
  assert.equal(r[0].status, 'hit')
  assert.equal(r[1].status, 'hit')
  assert.equal(r[2].status, 'hit') // 2 goals < 2.5 → under hits
  assert.equal(r[3].status, 'hit')
  assert.equal(r[4].status, 'hit')
  assert.equal(r[5].status, 'miss')
  assert.equal(r[6].status, 'hit')
})

test('a corners leg with no corner stats stays pending even on a final game', () => {
  const noStats: GameLive = { isFinal: true, players: [], match: { homeScore: 1, awayScore: 0, stats: [] } }
  const o = buildMarketCatalog(soccerMatch).find(x => x.action === 'total_corners')!
  const leg = buildPredictionLeg(o, game(soccerMatch))
  const { legs: r } = resolveTrackedLegs([leg], new Map([['fx1', noStats]]))
  assert.equal(r[0].status, 'pending')
})
```

- [ ] **Step 4: Add the test script and run to verify failure**

Add to `package.json` scripts:

```json
    "test:prediction-markets": "tsx --test lib/predictionMarkets.test.ts",
```

Run: `npm run test:prediction-markets`
Expected: FAIL — `Cannot find module './predictionMarkets'`

- [ ] **Step 5: Implement `lib/predictionMarkets.ts`**

```ts
import type { Match, MatchTeamSide, PricedOutcome } from '@/types'

/**
 * Difficulty points per unpriced prediction market. One table so tuning is a
 * one-line change. Keys are internal to this module; the emitted outcomes carry
 * the resolved number on `points`.
 */
export const MARKET_POINTS = {
  result_side: 10,
  result_draw: 15,
  btts: 10,
  total_goals_main: 10,   // the 2.5 line
  total_goals_alt: 15,    // 1.5 / 3.5 lines
  team_total_goals: 15,
  clean_sheet: 20,
  corners: 15,
  cards: 15,
  booking_points: 20,
  bk_winner: 10,
  bk_total: 10,
  bk_team_total: 15,
} as const

export interface MarketCaps {
  /** Live corner data available for this competition. */
  corners?: boolean
  /** Live card data available for this competition. */
  cards?: boolean
}

const GOAL_LINES = [1.5, 2.5, 3.5]
const CORNER_LINES = [8.5, 10.5]
const CARD_LINES = [3.5, 5.5]
const BOOKING_LINE = 30.5
const BK_TOTAL_LINE = 221.5
const BK_TEAM_TOTAL_LINE = 110.5

function fixtureKey(m: Match): string {
  return String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
}

/**
 * The full unpriced market board for one fixture — pure and synchronous, no
 * odds provider. Every entry is a PricedOutcome with `odds: ''` and a `points`
 * value, shaped so buildPredictionLeg + legTracking settle it as-is.
 */
export function buildMarketCatalog(match: Match, caps: MarketCaps = {}): PricedOutcome[] {
  const fx = fixtureKey(match)
  const isBasketball = match.sport === 'basketball'
  const out: PricedOutcome[] = []

  const side = (s: MatchTeamSide) => ({
    teamSide: s,
    teamName: s === 'home' ? match.homeName : match.awayName,
    teamCode: s === 'home' ? match.homeCode : match.awayCode,
  })
  const code = (s: MatchTeamSide) => (s === 'home' ? match.homeCode : match.awayCode)

  if (isBasketball) {
    for (const s of ['home', 'away'] as const) {
      out.push({ id: `pm:${fx}:winner:${s}`, action: 'match_winner', label: `${code(s)} win`, odds: '', points: MARKET_POINTS.bk_winner, ...side(s) })
    }
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:total:${ou}:${BK_TOTAL_LINE}`, action: 'total_points', label: `${ou === 'over' ? 'Over' : 'Under'} ${BK_TOTAL_LINE} pts`, odds: '', points: MARKET_POINTS.bk_total, overUnder: ou, target: BK_TOTAL_LINE })
      for (const s of ['home', 'away'] as const) {
        out.push({ id: `pm:${fx}:tt:${s}:${ou}:${BK_TEAM_TOTAL_LINE}`, action: 'team_total_points', label: `${code(s)} ${ou === 'over' ? 'Over' : 'Under'} ${BK_TEAM_TOTAL_LINE} pts`, odds: '', points: MARKET_POINTS.bk_team_total, overUnder: ou, target: BK_TEAM_TOTAL_LINE, ...side(s) })
      }
    }
    return out
  }

  // ── Soccer ──
  for (const s of ['home', 'away'] as const) {
    out.push({ id: `pm:${fx}:result:${s}`, action: 'match_result', label: `${code(s)} win`, odds: '', points: MARKET_POINTS.result_side, outcome: s, ...side(s) })
  }
  out.push({ id: `pm:${fx}:result:draw`, action: 'match_result', label: 'Draw', odds: '', points: MARKET_POINTS.result_draw, outcome: 'draw' })

  out.push({ id: `pm:${fx}:btts:yes`, action: 'both_teams_to_score', label: 'Both teams to score', odds: '', points: MARKET_POINTS.btts, outcome: 'yes' })
  out.push({ id: `pm:${fx}:btts:no`, action: 'both_teams_to_score', label: 'BTTS — No', odds: '', points: MARKET_POINTS.btts, outcome: 'no' })

  for (const line of GOAL_LINES) {
    const points = line === 2.5 ? MARKET_POINTS.total_goals_main : MARKET_POINTS.total_goals_alt
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:goals:${ou}:${line}`, action: 'total_goals', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} goals`, odds: '', points, overUnder: ou, target: line })
    }
  }

  for (const s of ['home', 'away'] as const) {
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:tt:${s}:${ou}:1.5`, action: 'team_total_goals', label: `${code(s)} ${ou === 'over' ? 'Over' : 'Under'} 1.5 goals`, odds: '', points: MARKET_POINTS.team_total_goals, overUnder: ou, target: 1.5, ...side(s) })
    }
    out.push({ id: `pm:${fx}:cs:${s}`, action: 'team_clean_sheet', label: `${code(s)} clean sheet`, odds: '', points: MARKET_POINTS.clean_sheet, ...side(s) })
  }

  if (caps.corners !== false) {
    for (const line of CORNER_LINES) {
      for (const ou of ['over', 'under'] as const) {
        out.push({ id: `pm:${fx}:corners:${ou}:${line}`, action: 'total_corners', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} corners`, odds: '', points: MARKET_POINTS.corners, overUnder: ou, target: line })
      }
    }
  }
  if (caps.cards !== false) {
    for (const line of CARD_LINES) {
      for (const ou of ['over', 'under'] as const) {
        out.push({ id: `pm:${fx}:cards:${ou}:${line}`, action: 'total_cards', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} cards`, odds: '', points: MARKET_POINTS.cards, overUnder: ou, target: line })
      }
    }
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:booking:${ou}:${BOOKING_LINE}`, action: 'booking_points', label: `${ou === 'over' ? 'Over' : 'Under'} ${BOOKING_LINE} booking pts`, odds: '', points: MARKET_POINTS.booking_points, overUnder: ou, target: BOOKING_LINE })
    }
  }

  return out
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm run test:prediction-markets`
Expected: PASS (all tests)

Also run existing suites to confirm nothing broke: `npm run test:predictions && npm run test:leg-tracking`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add types/index.ts lib/predictions.ts lib/predictionMarkets.ts lib/predictionMarkets.test.ts package.json
git commit -m "feat: unpriced prediction market catalog with difficulty points"
```

---

### Task 2: Scoring, ranking, and exclusivity for the new markets

**Files:**
- Modify: `lib/predictions.ts` (add `predictionScore`, `comparePredictionScores`; extend `ACTION_FAMILY` and `exclusivityKey`)
- Modify: `lib/predictions.test.ts` (extend)

**Interfaces:**
- Consumes: `Leg.points` from Task 1.
- Produces:
  - `predictionScore(slip: Pick<Slip, 'legs'>): { potential: number; earned: number; settled: boolean }`
  - `comparePredictionScores(a, b)` — sort comparator over `{ score: ReturnType<typeof predictionScore>; legsHit: number }`: earned desc, legs hit desc, potential asc.
  - `exclusivityKey` returns non-null keys for `total_corners`, `total_cards`, `booking_points` (fixture-wide families) and `team_clean_sheet` (per fixture+side).
  - Legacy legs without `points` count `LEGACY_LEG_POINTS = 10` each.

- [ ] **Step 1: Write the failing tests**

Append to `lib/predictions.test.ts` (it already imports `node:test`, `assert`, and functions from `./predictions` — extend the import line to include `predictionScore, comparePredictionScores`):

```ts
test('predictionScore sums points per hit leg; misses earn 0 but do not void', () => {
  const legs = [
    { text: 'a', odds: '', status: 'hit', points: 10 },
    { text: 'b', odds: '', status: 'miss', points: 20 },
    { text: 'c', odds: '', status: 'hit', points: 15 },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 45, earned: 25, settled: true })
})

test('predictionScore: pending legs leave settled false and earn nothing yet', () => {
  const legs = [
    { text: 'a', odds: '', status: 'hit', points: 10 },
    { text: 'b', odds: '', status: 'pending', points: 20 },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 30, earned: 10, settled: false })
})

test('predictionScore: legacy legs without points count a flat 10', () => {
  const legs = [
    { text: 'a', odds: '+120', status: 'hit' },
    { text: 'b', odds: '-110', status: 'miss' },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 20, earned: 10, settled: true })
})

test('comparePredictionScores: earned desc, then legs hit desc, then potential asc (bolder slate wins)', () => {
  const mk = (earned: number, legsHit: number, potential: number) => ({
    score: { earned, potential, settled: true }, legsHit,
  })
  assert.ok(comparePredictionScores(mk(30, 2, 60), mk(20, 3, 40)) < 0) // more points first
  assert.ok(comparePredictionScores(mk(30, 3, 60), mk(30, 2, 40)) < 0) // tie → more legs hit
  assert.ok(comparePredictionScores(mk(30, 2, 40), mk(30, 2, 60)) < 0) // tie → smaller potential (bolder) first
})

test('exclusivityKey groups the new market families per fixture', () => {
  const base = { text: '', odds: '', status: 'pending' as const, fixtureId: 'fx1' }
  const cornersOver = { ...base, action: 'total_corners', overUnder: 'over' as const, target: 8.5 }
  const cornersUnder = { ...base, action: 'total_corners', overUnder: 'under' as const, target: 10.5 }
  const cardsOver = { ...base, action: 'total_cards', overUnder: 'over' as const, target: 3.5 }
  const booking = { ...base, action: 'booking_points', overUnder: 'over' as const, target: 30.5 }
  const csHome = { ...base, action: 'team_clean_sheet', teamSide: 'home' as const }
  const csAway = { ...base, action: 'team_clean_sheet', teamSide: 'away' as const }
  assert.equal(exclusivityKey(cornersOver), exclusivityKey(cornersUnder)) // one corners pick per game
  assert.notEqual(exclusivityKey(cornersOver), exclusivityKey(cardsOver))
  assert.notEqual(exclusivityKey(cardsOver), exclusivityKey(booking))
  assert.ok(exclusivityKey(csHome))
  assert.notEqual(exclusivityKey(csHome), exclusivityKey(csAway)) // per side
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test:predictions`
Expected: FAIL — `predictionScore` / `comparePredictionScores` not exported; exclusivity assertions fail (new actions return null).

- [ ] **Step 3: Implement in `lib/predictions.ts`**

Extend `ACTION_FAMILY` (line ~79):

```ts
const ACTION_FAMILY: Record<string, string> = {
  match_result: 'winner',
  match_winner: 'winner',
  draw_no_bet: 'winner',
  asian_handicap: 'spread',
  point_spread: 'spread',
  total_goals: 'total',
  total_points: 'total',
  both_teams_to_score: 'btts',
  total_corners: 'corners',
  total_cards: 'cards',
  booking_points: 'booking',
}
```

In `exclusivityKey`, add a clean-sheet branch next to the team-totals branch (before the `ACTION_FAMILY` lookup):

```ts
  if (leg.action === 'team_clean_sheet') {
    return leg.teamSide ? `${fixture}:cleansheet:${leg.teamSide}` : null
  }
```

Add the scoring section after `predictionROI`:

```ts
// ── Points scoring (unpriced predictions) ───────────────────────────────────

/** Point value for legacy prediction legs saved before difficulty points existed. */
export const LEGACY_LEG_POINTS = 10

/**
 * Per-leg points score of a prediction: earned = points on hit legs, a missed
 * leg earns 0 but never voids the slip (boldness is priced into the values).
 */
export function predictionScore(slip: Pick<Slip, 'legs'>): { potential: number; earned: number; settled: boolean } {
  let potential = 0
  let earned = 0
  let settled = true
  for (const leg of slip.legs) {
    const pts = typeof leg.points === 'number' ? leg.points : LEGACY_LEG_POINTS
    potential += pts
    if (leg.status === 'hit') earned += pts
    else if (leg.status === 'pending') settled = false
  }
  return { potential, earned, settled }
}

/**
 * Room ranking for prediction slips: earned points desc, legs hit desc, then
 * the bolder (smaller-potential) slate wins the final tie.
 */
export function comparePredictionScores(
  a: { score: { earned: number; potential: number }; legsHit: number },
  b: { score: { earned: number; potential: number }; legsHit: number },
): number {
  return (b.score.earned - a.score.earned)
    || (b.legsHit - a.legsHit)
    || (a.score.potential - b.score.potential)
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run test:predictions && npm run test:prediction-markets`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/predictions.ts lib/predictions.test.ts
git commit -m "feat: points scoring, ranking, and exclusivity for unpriced markets"
```

---

### Task 3: Convert PredictBuilder to unpriced catalog mode

**Files:**
- Modify: `components/screens/PredictBuilder.tsx`
- Delete: `app/api/predict-markets/route.ts` (loses its only caller)

**Interfaces:**
- Consumes: `buildMarketCatalog` (Task 1), `predictionScore` semantics via `Leg.points`; existing `buildPredictionLeg`, `buildTailableLegs`, `exclusivityKey`, `selectLeg` logic.
- Produces: `onSubmit({ legs, mult: 1, wager: 0, games })` — legs carry `points`; `mult`/`wager` are vestigial for unpriced slips. `AddSlipShell` and `RoomClient.handleSlipSubmit` keep their signatures — no changes there.

Notes for the implementer:
- This component has NO unit test (UI is untested in this repo); verification is typecheck + lint + a manual smoke below.
- Tail-the-room: `buildTailableLegs` matches friends' legs against `outcomesByFixture` — feed it the catalog. Matched entries reprice to `odds: ''` and pick up catalog `points` automatically via `buildPredictionLeg`. A friend's leg with no catalog equivalent falls through to its own-odds path and keeps working; its legs lack `points`, scoring falls back to `LEGACY_LEG_POINTS`.

- [ ] **Step 1: Replace odds fetching with the catalog**

In `PredictBuilder.tsx`, delete the entire `useEffect` (lines ~52-101), the `loading`/`error` state, and the `stakeInput` state. Replace `outcomesByFixture` state with a memo:

```ts
  const outcomesByFixture = useMemo(() => {
    const map: Record<string, PricedOutcome[]> = {}
    for (const m of matches) {
      map[String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)] = buildMarketCatalog(m)
    }
    return map
  }, [matches])
```

Import `buildMarketCatalog` from `@/lib/predictionMarkets`. Remove now-unused imports (`useEffect`, `useState` slots, `shadowMultiplier`, `Game` type if unused).

- [ ] **Step 2: Points math replaces stake/multiplier math**

Replace the `mult`/`stake`/`wouldReturn` block (~lines 104-107) with:

```ts
  const legs = useMemo(() => Object.values(selected), [selected])
  const potential = useMemo(
    () => legs.reduce((sum, l) => sum + (l.points ?? 0), 0),
    [legs]
  )
  const anyOdds = Object.values(outcomesByFixture).some(o => o.length > 0)
```

In `submit()`, change the payload to `await onSubmit({ legs, mult: 1, wager: 0, games: matches })`.

- [ ] **Step 3: Update copy, chips, groups, and footer**

- Intro copy (line ~160): `Free picks, no money. Every pick is worth points — bolder picks pay more. Most points wins bragging rights.`
- Remove the `loading` paragraph and odds-error block; keep the `!anyOdds` empty state but reword: `No games available to predict right now.`
- Add the new groups to `GROUPS` (line ~221):

```ts
          const GROUPS = [
            { label: 'RESULT', actions: new Set(['match_result', 'match_winner']) },
            { label: 'BOTH TEAMS TO SCORE', actions: new Set(['both_teams_to_score']) },
            { label: 'TOTAL GOALS', actions: new Set(['total_goals', 'total_points']) },
            { label: 'TEAM TOTALS', actions: new Set(['team_total_goals', 'team_total_points']) },
            { label: 'CLEAN SHEET', actions: new Set(['team_clean_sheet']) },
            { label: 'CORNERS', actions: new Set(['total_corners']) },
            { label: 'CARDS', actions: new Set(['total_cards', 'booking_points']) },
          ]
```

- Chip right-hand span: replace `{o.odds}` with `{o.points} PTS` (same style block). In the tail-the-room list, replace `{t.odds}` with `{t.leg.points != null ? `${t.leg.points} PTS` : t.odds}`.
- Footer: delete the pretend-stake input `div`; replace the right-hand column with:

```tsx
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontFamily: SF, fontSize: 11, color: C.muted, letterSpacing: '0.4px' }}>
                {legs.length} pick{legs.length > 1 ? 's' : ''}
              </span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.lime, letterSpacing: '-0.4px' }}>
                {potential} pts potential
              </span>
            </div>
```

- [ ] **Step 4: Delete the orphaned route**

```bash
git rm app/api/predict-markets/route.ts
```

Then grep to confirm nothing references it: `grep -rn "predict-markets" app components lib` → expected: no matches.

- [ ] **Step 5: Typecheck, lint, smoke**

Run: `npx tsc --noEmit && npm run lint`
Expected: clean (pre-existing issues aside).

Manual smoke: `npm run dev`, open a room, ADD SLIP → FREE PREDICTION tab: catalog chips render instantly (no loading state), point badges show, selecting Over 1.5 goals deselects Under 2.5 (same family), footer totals points, LOCK IN saves.

- [ ] **Step 6: Commit**

```bash
git add components/screens/PredictBuilder.tsx
git commit -m "feat: PredictBuilder unpriced mode — catalog chips with point badges"
```

---

### Task 4: RoomHome display — earned points and ladder ranking

**Files:**
- Modify: `components/screens/RoomHome.tsx` (prediction footer ~lines 261-273; `predictorLadder` ~lines 630-637; import line 10)

**Interfaces:**
- Consumes: `predictionScore`, `comparePredictionScores` from `@/lib/predictions` (Task 2).
- Produces: UI only. Legacy behavior preserved: prediction slips with `wager > 0` (old priced/staked ones) keep the virtual-P/L copy.

- [ ] **Step 1: Rank the predictor ladder by earned points**

Replace the `predictorLadder` block (~line 630):

```ts
  // Predictors micro-ladder — points-scored: earned pts desc, legs hit, then
  // the bolder slate. Renders only when predictions are a contest (≥2 predictors).
  const predictorLadder = predictionEntries
    .map(e => {
      const score = predictionScore(e.slip)
      const legsHit = e.slip.legs.filter(l => l.status === 'hit').length
      return { entry: e, score, legsHit, settled: score.settled }
    })
    .sort((a, b) => comparePredictionScores(a, b))
```

Update the import on line 10: `import { comparePredictionScores, predictionScore } from '@/lib/predictions'` (drop `predictionROI` if now unused — check the ladder's render further down: anywhere it displayed `pnl`, show `score.earned` with a `PTS` suffix instead, e.g. `+$12.40` → `35 PTS`).

- [ ] **Step 2: Points footer on prediction slip cards**

Replace the prediction footer block (~lines 261-273) so new unpriced slips (wager 0) show points and legacy staked slips keep their P/L copy:

```tsx
      {entry.isPrediction && (() => {
        const score = predictionScore(entry.slip)
        if (entry.slip.wager > 0) {
          // Legacy priced/staked prediction — keep the virtual-money copy.
          return (
            <div style={{ fontFamily: SF, fontSize: 12, color: entry.status === 'won' ? C.lime : entry.status === 'busted' ? C.red : C.muted, marginTop: 8 }}>
              {entry.status === 'won'
                ? `virtual P/L: +$${(entry.slip.wager * (entry.mult - 1)).toFixed(2)} · staked $${entry.slip.wager.toFixed(2)} at x${entry.mult.toFixed(1)} · not real money`
                : entry.status === 'busted'
                  ? `virtual P/L: −$${entry.slip.wager.toFixed(2)} · not real money`
                  : `would return $${entry.potential.toFixed(2)} on a $${entry.slip.wager.toFixed(2)} stake · not real money`}
            </div>
          )
        }
        return (
          <div style={{ fontFamily: SF, fontSize: 12, color: score.earned > 0 ? C.lime : C.muted, marginTop: 8 }}>
            {`EARNED ${score.earned} / ${score.potential} PTS`}{score.settled ? '' : ' · live'}
          </div>
        )
      })()}
```

- [ ] **Step 3: Per-leg point values in LegRow**

Find the `LegRow` component (in `RoomHome.tsx` or its own file — `grep -rn "function LegRow\|const LegRow" components`). Add a trailing points span when `leg.points` is set: lime when `status === 'hit'`, `C.red` with `textDecoration: 'line-through'` when `'miss'`, `C.muted` otherwise:

```tsx
      {typeof leg.points === 'number' && (
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, flexShrink: 0, marginLeft: 6, color: leg.status === 'hit' ? C.lime : leg.status === 'miss' ? C.red : C.muted, textDecoration: leg.status === 'miss' ? 'line-through' : 'none' }}>
          {leg.points} PTS
        </span>
      )}
```

Place it to match LegRow's existing layout (right-aligned, after the leg text). Real-slip legs never have `points`, so nothing changes for them.

- [ ] **Step 4: Typecheck, lint, smoke**

Run: `npx tsc --noEmit && npm run lint`
Expected: clean.

Manual smoke: room with a locked prediction → slip card shows `EARNED 0 / N PTS · live`, leg rows show point chips; STATS/ladder orders predictors by earned points.

- [ ] **Step 5: Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "feat: show earned points on prediction slips and rank ladder by points"
```

---

### Task 5: Docs, full test sweep, build

**Files:**
- Modify: `context/strategy.md` (predictions canon line, ~line 41)
- Modify: `docs/superpowers/specs/2026-07-13-unpriced-prediction-builder-design.md` (status line)

- [ ] **Step 1: Update strategy canon**

Replace the line:

```
- **Predictions are unpriced (2026-07)** — free predictions use a manual builder with no odds, ranked by legs hit. PredictBuilder is dormant, not dead.
```

with:

```
- **Predictions are unpriced (2026-07)** — free predictions pick from a points-weighted static market catalog (`lib/predictionMarkets.ts`, no odds provider), scored per leg and ranked by earned points. PredictBuilder is the live builder, in unpriced mode.
```

Update the spec's `**Status:**` line to `Implemented 2026-07-13`.

- [ ] **Step 2: Full verification**

Run: `npm run test:predictions && npm run test:prediction-markets && npm run test:leg-tracking && npm run test:helpers && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass; build succeeds.

- [ ] **Step 3: Commit**

```bash
git add context/strategy.md docs/superpowers/specs/2026-07-13-unpriced-prediction-builder-design.md
git commit -m "docs: predictions canon — points-weighted catalog replaces legs-hit ranking"
```
