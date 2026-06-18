# Scoreboard Peek Carousel + Status Dots — Design

**Date:** 2026-06-18
**Branch:** `fix/cross-game-parlay-assignment`
**File of record:** `components/screens/RoomHome.tsx`

## Problem

Multi-game rooms need a strong way to navigate between games and their stats.
The deployed `main` renders every game as a `LiveGameCard` stacked vertically
(`RoomHome.tsx:521` `{games.map(...)}`) — "4 score boxes on top of each other."

A swipe carousel already exists on this branch (scroll-snap rail, dot indicators,
"Game X of Y" caption, `prefers-reduced-motion` handling, accessible dots) but has
not been merged/deployed, and has two UX weaknesses:

1. Cards are exactly 100% wide, so there is no visual hint that more games exist
   to the side — swipe is undiscoverable.
2. Dots are state-blind — they don't show which game is LIVE vs FINAL.

This work strengthens the existing carousel, then merges to `main` and deploys.
Single-game rooms are unaffected.

## Approach: Peek carousel + status dots

Build on the existing rail (least churn). Two focused upgrades plus a caption tweak.

### 1. Peek carousel (swipe affordance)

- Card item width: `flex: 0 0 100%` → `flex: 0 0 calc(100% - 28px)`, so a ~28px
  sliver of the next card shows at the right edge.
- Keep the active card visually centered: add matching inline scroll padding /
  item gap so the focused card is not jammed to the left.
- `scrollToGame(i)` and `handleRailScroll()` switch from `rail.clientWidth` to the
  actual card **stride** (card width + gap) for exact snapping:
  - `scrollToGame`: `rail.scrollTo({ left: i * stride, ... })`
  - `handleRailScroll`: `i = Math.round(rail.scrollLeft / stride)`
  - `stride` derived from the rail's first child `offsetWidth` + gap (measured), not
    a hardcoded constant, so it stays correct across viewport widths.
- Preserve existing `prefers-reduced-motion` branch (instant scroll) and the
  scroll-position → `focusedGameIndex` sync.

### 2. Status dots (game status only)

Replace the uniform dots with status-encoding dots. One dot per game:

| Game state                | Condition          | Dot appearance                       |
|---------------------------|--------------------|--------------------------------------|
| LIVE                      | `time > 0`         | lime dot + soft pulsing ring         |
| FINAL                     | `time < 0`         | solid grey dot                       |
| UPCOMING                  | `time <= 0`        | hollow / outlined dot                |
| **Active** (any state)    | `i === focusedGameIndex` | lime **pill** (stretched), overrides status styling |

- Status comes from a new tiny pure helper `getGameStatus(match): 'live' | 'final' | 'upcoming'`
  that encodes the same `time` logic `getLiveText()` already uses in
  `LiveGameCard.tsx`, so the card label and the dots cannot drift.
  - `time < 0` → `'final'`; `time <= 0` → `'upcoming'`; else `'live'`.
  - Lives in `lib/helpers.ts` (alongside `roomGames`).
- Dots remain tappable (`scrollToGame`) and keep `aria-current` + `aria-label`.
- Pulse animation respects `prefers-reduced-motion` (no animation when reduced).

### 3. Caption

Keep "Game X of Y · ARS v CHE" and append the live status word, reusing the
existing `getLiveText(focusedGame)` output, e.g.
"Game 1 of 4 · ARS v CHE · LIVE 67'".

### 4. STATS tab

No code change. Its game chip row already shares `focusedGameIndex`, so swiping the
score carousel and the stats chips stay in sync. Confirm in manual QA.

## Out of scope (YAGNI)

- Per-user leg status on dots (which game has *your* money live).
- The score-strip-tabs navigation redesign.
- The stacked-list-with-expand model.
- Any backend, polling, or parlay-resolution changes.

## Testing

- **Unit:** `getGameStatus` returns `live` / `final` / `upcoming` for representative
  `time` values (e.g. `67`, `1`, `0`, `-1`). Add to an existing `lib` test file.
- **Manual:** run the app in a 4-game room — verify peek sliver is visible, swipe
  snaps centered, dots reflect LIVE/FINAL/UPCOMING, active pill tracks the focused
  game, tapping a dot scrolls, and the STATS tab chips stay in sync.

## Rollout

Merge `fix/cross-game-parlay-assignment` → `main` and deploy once QA passes.
