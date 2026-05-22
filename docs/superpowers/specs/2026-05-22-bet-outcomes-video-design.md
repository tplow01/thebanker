# Bet Outcomes Video — Design Spec

**Date:** 2026-05-22  
**Project:** theBanker / banker-promo  
**Status:** Approved

---

## Overview

A 10-second Remotion video showing two phone frames side by side: one person's bet goes through (wins), another's goes bust. Intended for social posts and the portfolio website.

---

## Composition

- **ID:** `BetOutcomes`
- **Location:** `banker-promo/src/` — new composition added to existing project
- **Dimensions:** 1920×1080
- **FPS:** 30
- **Duration:** 300 frames (10 seconds)
- **Background:** `#131313`

---

## Layout

Two phone frames centered horizontally on the canvas, 60px gap between them.

- **Left phone (WIN):** `bodyLeft: 450`, `bodyTop: 30`
- **Right phone (BUST):** `bodyLeft: 990`, `bodyTop: 30`

Math: phone body is 480px wide. Two phones + 60px gap = 1020px total. `(1920 − 1020) / 2 = 450`.

The existing `PhoneFrame` component uses hardcoded `PHONE.bodyLeft / PHONE.bodyTop` constants, so it can only render one phone. For this composition, create a `PositionedPhoneFrame` component (new file `src/components/PositionedPhoneFrame.tsx`) that accepts `x` and `y` props and replaces the hardcoded PHONE constants with those values. All other rendering (screen area, buttons, dynamic island, home indicator) stays identical.

---

## Screen Content

### Left phone — WIN (Jamie)

A betslip result screen built inline (no reuse of existing scene components to avoid coupling). Contents:

- Header: `JAMIE · 3 LEGS` + match subtitle `UCL · Arsenal 2–1 Real Madrid`
- Legs list:
  - Arsenal HT/FT
  - Saka BTTS
  - Over 2.5
- Multiplier: `x15.00`
- Payout: `+$280.00` in `colors.lime`
- Final state badge: `WON` with lime glow background

### Right phone — BUST (Chloe)

- Header: `CHLOE · 2 LEGS` + match subtitle
- Legs list:
  - Real Madrid HT/FT
  - Mbappe BTTS
- Loss: `-$10.00` in `colors.red`
- Final state badge: `BUSTED` in red

---

## Animation Timing

| Frames | Time | Event |
|--------|------|-------|
| 0–30 | 0–1s | Both phones slide in from their respective sides (left from left, right from right). `translateX` from ±200px to 0, with `easeOutCubic`. |
| 30–120 | 1–4s | WIN phone: each of the 3 legs ticks ✓ in lime, staggered ~30f apart (frames 30, 60, 90). Each tick is a quick scale pop + colour swap from muted to lime. |
| 120–150 | 4–5s | WIN phone: `+$280.00` payout slides up and locks in. Lime glow pulses once (opacity flash on the background). |
| 150–165 | 5–5.5s | Brief hold — WIN phone settled, BUST phone idle. |
| 165–210 | 5.5–7s | BUST phone: first leg (Real Madrid HT/FT) flips red ✗ with a shake. Second leg (Mbappe BTTS) fades to muted/strikethrough. |
| 210–240 | 7–8s | BUST phone: `BUSTED` badge fades in, `-$10.00` drops in red. |
| 240–300 | 8–10s | Both phones hold final states. |

---

## Implementation Notes

- **No new dependencies.** Uses existing Remotion 4.x, `PhoneFrame`, `colors`, `FONT`, `StatusBar`, and animation helpers (`fadeIn`, `slideUp`) from `banker-promo/src/`.
- **New files:**
  - `src/compositions/BetOutcomes.tsx` — main composition component
  - `src/compositions/BetslipScreen.tsx` — single-phone screen (accepts `variant: 'win' | 'bust'`, `frame`, `x`, `y`)
  - `src/components/PositionedPhoneFrame.tsx` — `PhoneFrame` variant that accepts `x`/`y` props instead of using global `PHONE` constants
- **Register** `BetOutcomes` in `Root.tsx` alongside `BankerPromo`.
- **No audio** required for this composition.

---

## Design Tokens (existing)

```ts
colors.bg          // #131313 — canvas background
colors.lime        // #c3f400 — win colour
colors.limeGlow    // rgba(195,244,0,0.15) — win glow
colors.red         // #ffb4ab — bust colour
colors.redGlow     // rgba(255,180,171,0.15) — bust glow
FONT               // 'Space Grotesk', system-ui
```
