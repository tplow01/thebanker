# Scorecard — Fixed Size + Kick-off Badge — Design

**Date:** 2026-06-19
**Branch:** `claude/status-check-tg9zr1`
**Files of record:** `components/ui/LiveGameCard.tsx`, `components/screens/RoomHome.tsx`

## Problem (from the demo screenshot)

The score card at the top of the room pages has three issues:

1. **Cards aren't a guaranteed uniform size.** Swiping the multi-game carousel
   can jump because an UPCOMING card and a LIVE card don't render at identical
   heights — the bottom "band" row carries text on a LIVE card but only the
   redundant `AWAITING KICK-OFF` on an UPCOMING card, and an empty band would
   collapse entirely.
2. **Redundant captions.** Below the dots there's a
   `GAME 1 OF 4 · USA V AUS · UPCOMING` line that duplicates what the dots and
   the card itself already say.
3. **`AWAITING KICK-OFF`** in the band repeats the `UPCOMING` badge in the top
   left — saying the same thing twice.
4. The top-left badge shows the static word `UPCOMING`, which is less useful
   than **when the game actually kicks off**.

## Directions explored

### A. Badge content for an upcoming game

- **A1 — Static word (today):** `● UPCOMING`. Rejected — no information.
- **A2 — Full kick-off string:** `● TODAY · 7:30 PM`. Accurate but long; risks
  overflowing the small badge pill on "Tomorrow"/weekday variants.
- **A3 — Compact, context-aware (chosen):** time-only when the game is today
  (`7:30 PM`), short day prefix otherwise (`SAT 7:30 PM`, `TMRW 7:30 PM`).
  Reuses the same `startDate` → local-time logic already in `Pregame`/`GamePicker`
  so formats stay consistent, stays inside the pill, keeps the dot (neutral grey
  for not-live). Falls back to `UPCOMING` when `startDate` is missing.

### B. Keeping all cards the same size

- **B1 — Hard-code `height`:** fragile; clips if any line grows, leaves blank
  space if not.
- **B2 — Structural parity + height floor (chosen):** every card renders the
  exact same four rows (badge / teams+VS / band / stats) in every state, the
  band row keeps a fixed `minHeight` so it never collapses when empty, and the
  card gets a `minHeight` floor. Identical structure + floor ⇒ identical height,
  with no clipping risk (team names are already single-line ellipsis).

### C. The redundant caption line

- Remove the `Game X of Y · A v B · STATUS` caption entirely. The status dots
  already encode position ("game 1 of 4") and live/final/upcoming state, and the
  card states the matchup. Net: less chrome, more focus on the card.

## Out of scope (YAGNI)

- Countdown timers ("kicks off in 12m").
- Re-flowing the stats grid for upcoming games (dashes stay).
- Any backend/polling/parlay changes.

## Testing

- **Manual:** 4-game room mixing UPCOMING + LIVE games — confirm no height jump
  when swiping, the badge shows a kick-off time for upcoming games, no
  `AWAITING KICK-OFF`, and no caption line under the dots.
- **Build/lint:** `npm run lint` + `tsc` clean.
