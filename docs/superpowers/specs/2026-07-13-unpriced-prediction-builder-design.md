# Unpriced Points-Based Prediction Builder

**Date:** 2026-07-13
**Status:** Approved design, pending implementation plan

## Problem

Free predictions currently only let a member pick the match result. With no odds
provider backing predictions (strategy canon 2026-07: "predictions are unpriced"),
the flow is shallow: one safe pick per game, frequent ties, nothing bold to root for.
Meanwhile `lib/legTracking.ts` already settles a far richer market set live —
BTTS, totals, team totals, clean sheets, corners, cards, booking points and more —
so the constraint is the builder UI and leg construction, not tracking.

## Decisions (locked with Thomas, 2026-07-13)

1. **Stay unpriced.** No odds provider dependency. Matches strategy canon.
2. **Difficulty-weighted points**, not legs-hit ranking. Each market type carries
   a fixed point value; total earned points ranks the room.
3. **Market scope v1:** core game picks + cards & corners. No spicy picks
   (correct score, HT/FT, winning margin), no flow picks, no player props in v1.
4. **UI:** reuse PredictBuilder's grouped chip layout with point badges replacing
   odds. Approach A — convert PredictBuilder to unpriced mode rather than building
   new or extending the manual builder.
5. **Per-leg scoring, not all-or-nothing.** A missed leg earns 0 but does not
   void the slip; boldness is already priced into the point values.

## Architecture

### 1. Market catalog — `lib/predictionMarkets.ts` (new)

A pure, synchronous function; no network calls, no provider risk:

```ts
buildMarketCatalog(match: Match): PredictionMarket[]
```

Each `PredictionMarket` yields a `Leg` (via the existing `buildPredictionLeg`
shape) whose `action` / `target` / `overUnder` / `teamSide` / `outcome` fields
are exactly what `lib/legTracking.ts` already resolves, plus a `points` value.

**v1 catalog (soccer):**

| Group | Picks | Points |
|---|---|---|
| RESULT | Home win / Draw / Away win | 10 / 15 / 10 |
| BOTH TEAMS TO SCORE | Yes / No | 10 |
| TOTAL GOALS | Over/Under 1.5, 2.5, 3.5 | 10 at 2.5; 15 at 1.5 and 3.5 |
| TEAM TOTALS | Each team Over/Under 1.5 goals | 15 |
| CLEAN SHEET | Home / Away keeps a clean sheet | 20 |
| CORNERS | Total Over/Under 8.5, 10.5 | 15 |
| CARDS | Total Over/Under 3.5, 5.5 | 15 |
| BOOKING POINTS | Over/Under 30.5 | 20 |

**Basketball fixtures** get a reduced catalog: result (10 each side, no draw),
total points Over/Under at a fixed line bracket, team totals. Same mechanism,
different table.

Point values live in one exported const (`MARKET_POINTS`) so tuning is a
one-line change. Lines are fixed standard lines — with no odds feed there is no
"true" line, and fixed lines keep picks comparable across members.

**Leg shape addition:** `Leg` gains an optional `points?: number` field
(`types/index.ts`). Absent on real-slip legs and legacy prediction legs.

### 2. Builder UI — `components/screens/PredictBuilder.tsx` (modified)

- **Remove:** the `/api/games` odds fetch, the lazy `/api/predict-markets`
  fetch, loading/error states tied to odds, the pretend-stake input, the
  multiplier / would-return footer math.
- **Replace:** per-fixture outcomes come from `buildMarketCatalog(match)` —
  instantly available, so the builder renders with zero loading state.
- **Chips:** same grouped chip grid; each chip reads `LABEL · 15 PTS` where the
  odds string used to be.
- **Footer:** `4 picks · 55 pts potential` + the existing LOCK IN PREDICTION
  button. No stake, no dollars.
- **Exclusivity:** unchanged — `exclusivityKey` in `lib/predictions.ts` already
  handles winner/total/btts families; extend its `ACTION_FAMILY` map for any new
  action not yet covered (corners, cards, booking points, clean sheet conflict
  only with themselves per fixture+side).
- **Tail the room:** stays. Tailed legs are matched to catalog entries and carry
  the catalog's point value; a friend's leg with no catalog equivalent is not
  tailable (dropped, as unpriceable legs are today).

`app/api/predict-markets/route.ts` loses its only caller and is deleted.

### 3. Scoring — `lib/predictions.ts` (modified)

```ts
predictionScore(slip): { potential: number; earned: number; settled: boolean }
```

- `potential` = sum of `points` across all legs.
- `earned` = sum of `points` on legs with `status === 'hit'`.
- `settled` = no leg still `pending`.
- Legacy prediction slips whose legs lack `points`: each leg counts a flat
  10 pts, so old slips still rank without migration.

**Room ranking** for prediction slips: sort by `earned` desc, tiebreak by legs
hit desc, then by `potential` asc (bolder slate wins the final tie).
`predictionROI` / `shadowMultiplier` remain for rendering previously settled
priced predictions but are not called for new slips.

### 4. Display

Wherever prediction slips render (RoomHome live view, settle screens):

- Slip header shows `EARNED 35 / 55 PTS` in place of the would-return dollar
  figure; `0 / 55 PTS` while everything is pending.
- Each leg row shows its point value on the right: lime when hit, greyed/struck
  when missed, muted while pending.
- Prediction leaderboard ordering switches to the ranking rule above.

### 5. Error handling

- No odds/network failure modes remain in the builder — the catalog is pure.
- A catalog leg the resolver cannot settle (missing live stat, e.g. no corner
  data for a competition) stays `pending` and earns nothing while the game is
  live. Once the game is FINAL, legTracking's settlement guarantee forces any
  unresolved leg to `miss` (deliberate: parlays must bust, not hang) — with
  per-leg scoring this costs 0 points rather than voiding the slip. The real
  protection is the capability gating below: markets without data should not
  be offered at all.
- Corners/cards markets are only emitted for competitions where the live-stats
  provider supplies that data; the catalog takes a capability flag per
  competition so unsupported markets simply don't appear.

### 6. Testing

- `lib/predictionMarkets.test.ts` (new): every catalog entry round-trips
  through `legTracking` fixtures and resolves hit/miss correctly; point values
  match `MARKET_POINTS`; basketball vs soccer catalogs; capability gating.
- `lib/predictions.test.ts` (extended): `predictionScore` math, legacy flat-10
  fallback, ranking comparator, `exclusivityKey` for new O/U lines and
  corner/card/booking-point families.
- Builder: selection/exclusivity behavior with catalog outcomes.

## Out of scope (YAGNI)

- Player props (needs per-sport live player-stat plumbing).
- Spicy markets (correct score, HT/FT, winning margin) — resolver supports
  them; add as a fast-follow group once points scoring proves out.
- Odds layering / reviving priced predictions.
- Migrating or rescoring historical settled predictions.

## Doc updates

`context/strategy.md`: change "free predictions use a manual builder with no
odds, ranked by legs hit" to "free predictions use a points-weighted static
market catalog (no odds); ranked by earned points. PredictBuilder is the live
builder again, in unpriced mode."
