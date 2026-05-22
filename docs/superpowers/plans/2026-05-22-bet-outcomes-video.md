# BetOutcomes Video — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `BetOutcomes` composition to the existing `banker-promo` Remotion project — two phone frames side by side showing a winning betslip (left) and a busted betslip (right) with a 10-second staggered animation.

**Architecture:** A new `PositionedPhoneFrame` component accepts `x`/`y` props so two phones can sit on the same canvas without conflicting with the existing hardcoded `PHONE` constants. A `BetslipScreen` component renders one phone frame + screen content for either the win or bust variant, with all animations driven by the global frame number. `BetOutcomes` composes two `BetslipScreen` instances with a slide-in entrance and is registered alongside `BankerPromo` in `Root.tsx`.

**Tech Stack:** Remotion 4.0.463, React 19, TypeScript 5.9. Dev server: `npm run dev` (opens Remotion Studio). Type check: `npx tsc --noEmit`. All commands run from `banker-promo/`.

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/components/PositionedPhoneFrame.tsx` | **Create** | PhoneFrame with `x`/`y` props instead of hardcoded PHONE constants |
| `src/compositions/BetslipScreen.tsx` | **Create** | Single phone — win or bust variant, all animations |
| `src/compositions/BetOutcomes.tsx` | **Create** | Main composition — two BetslipScreens, slide-in entrance |
| `src/Root.tsx` | **Modify** | Register `BetOutcomes` alongside `BankerPromo` |

---

## Animation Keyframes Reference

| Frame | Time | Event |
|---|---|---|
| 0–30 | 0–1s | Both phones slide in from their sides |
| 30 | 1s | WIN leg 1 ticks lime (Arsenal to Win) |
| 60 | 2s | WIN leg 2 ticks lime (Saka Anytime) |
| 90 | 3s | WIN leg 3 ticks lime (Over 1.5 Goals) |
| 120–150 | 4–5s | WIN payout "+$280.00" slides up with lime glow flash |
| 165 | 5.5s | BUST leg 1 flips red + shake (Real Madrid to Win ✗) |
| 195 | 6.5s | BUST leg 2 fades to voided (Mbappe Anytime) |
| 210 | 7s | BUST "BUSTED" badge fades in |
| 225 | 7.5s | BUST "-$10.00" slides up in red |
| 240–300 | 8–10s | Both hold final states |

---

## Task 1: PositionedPhoneFrame

**Files:**
- Create: `src/components/PositionedPhoneFrame.tsx`

**What:** A parametric version of `PhoneFrame` that accepts `x: number` and `y: number` instead of using `PHONE.bodyLeft` / `PHONE.bodyTop`. All geometry is derived from those two props + the same fixed dimensions (bodyWidth 480, bodyHeight 1020, designWidth 390). Rendering is identical to the existing `PhoneFrame`.

- [ ] **Step 1: Create the file**

```tsx
import React from "react";
import { colors } from "../constants/tokens";

const BODY_WIDTH = 480;
const BODY_HEIGHT = 1020;
const DESIGN_WIDTH = 390;

interface Props {
  x: number;
  y: number;
  children: React.ReactNode;
}

export const PositionedPhoneFrame: React.FC<Props> = ({ x, y, children }) => {
  const screenLeft = x + 20;
  const screenTop = y + 58;
  const screenWidth = BODY_WIDTH - 40;
  const screenHeight = BODY_HEIGHT - 74;
  const scale = screenWidth / DESIGN_WIDTH;
  const designHeight = Math.round(screenHeight / scale);
  const centerX = x + BODY_WIDTH / 2;

  return (
    <>
      {/* Phone body */}
      <div style={{ position: "absolute", left: x, top: y, width: BODY_WIDTH, height: BODY_HEIGHT,
        backgroundColor: "#1a1a1c", borderRadius: 56, border: "1.5px solid rgba(255,255,255,0.18)",
        boxShadow: "0 0 0 1px rgba(255,255,255,0.04) inset, 0 48px 140px rgba(0,0,0,0.85)" }} />

      {/* Left side buttons — silent, vol up, vol down */}
      <div style={{ position: "absolute", left: x - 4, top: y + 180, width: 4, height: 36, backgroundColor: "#2a2a2c", borderRadius: "3px 0 0 3px" }} />
      <div style={{ position: "absolute", left: x - 4, top: y + 228, width: 4, height: 64, backgroundColor: "#2a2a2c", borderRadius: "3px 0 0 3px" }} />
      <div style={{ position: "absolute", left: x - 4, top: y + 304, width: 4, height: 64, backgroundColor: "#2a2a2c", borderRadius: "3px 0 0 3px" }} />

      {/* Right side button — power */}
      <div style={{ position: "absolute", left: x + BODY_WIDTH, top: y + 250, width: 4, height: 90, backgroundColor: "#2a2a2c", borderRadius: "0 3px 3px 0" }} />

      {/* Dynamic Island */}
      <div style={{ position: "absolute", left: centerX - 55, top: y + 20, width: 110, height: 34,
        backgroundColor: "#000", borderRadius: 20, zIndex: 10 }} />

      {/* Screen area */}
      <div style={{ position: "absolute", left: screenLeft, top: screenTop, width: screenWidth,
        height: screenHeight, borderRadius: 44, overflow: "hidden", backgroundColor: colors.bg }}>
        <div style={{ width: DESIGN_WIDTH, height: designHeight, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          {children}
        </div>
      </div>

      {/* Home indicator */}
      <div style={{ position: "absolute", left: centerX - 64, top: y + BODY_HEIGHT - 20, width: 128,
        height: 5, backgroundColor: "rgba(255,255,255,0.35)", borderRadius: 3 }} />
    </>
  );
};
```

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/PositionedPhoneFrame.tsx
git commit -m "feat: add PositionedPhoneFrame with parametric x/y position"
```

---

## Task 2: BetslipScreen — static layout

**Files:**
- Create: `src/compositions/BetslipScreen.tsx`

**What:** Renders one phone via `PositionedPhoneFrame` with a betslip screen inside. Accepts `variant: "win" | "bust"`, `frame: number`, and `x: number`. `y` is always 30. This task builds the static layout — no animations yet. The design space inside the phone is 390 × 839 px (screenHeight 946 / scale 1.128 ≈ 839).

Win content: JAMIE · 3 LEGS, match `UCL · Arsenal 2–1 Real Madrid`, legs "Arsenal to Win" / "Saka Anytime Scorer" / "Over 1.5 Goals", multiplier x15.00, payout +$280.00.

Bust content: CHLOE · 2 LEGS, same match, legs "Real Madrid to Win" / "Mbappe Anytime Scorer", loss -$10.00.

- [ ] **Step 1: Create the file**

```tsx
import React from "react";
import { colors, FONT } from "../constants/tokens";
import { StatusBar } from "../components/StatusBar";
import { PositionedPhoneFrame } from "../components/PositionedPhoneFrame";

const DESIGN_WIDTH = 390;
const DESIGN_HEIGHT = 839;

const WIN_LEGS = ["Arsenal to Win", "Saka Anytime Scorer", "Over 1.5 Goals"];
const BUST_LEGS = ["Real Madrid to Win", "Mbappe Anytime Scorer"];

interface Props {
  variant: "win" | "bust";
  frame: number;
  x: number;
}

export const BetslipScreen: React.FC<Props> = ({ variant, x }) => {
  const isWin = variant === "win";
  const legs = isWin ? WIN_LEGS : BUST_LEGS;
  const player = isWin ? "JAMIE" : "CHLOE";

  return (
    <PositionedPhoneFrame x={x} y={30}>
      <div style={{ width: DESIGN_WIDTH, height: DESIGN_HEIGHT, backgroundColor: colors.bg, display: "flex", flexDirection: "column" }}>
        <StatusBar />

        {/* Header */}
        <div style={{ padding: "12px 20px 10px", borderBottom: `1px solid ${colors.border}`, flexShrink: 0 }}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 22, color: colors.white, letterSpacing: "-0.01em" }}>
            BETSLIP
          </div>
          <div style={{ fontFamily: FONT, fontSize: 11, color: colors.mutedAlt, marginTop: 2 }}>
            UCL · Arsenal 2–1 Real Madrid
          </div>
        </div>

        {/* Player tag */}
        <div style={{ padding: "10px 20px", flexShrink: 0 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, backgroundColor: colors.surface,
            border: `1px solid ${colors.border}`, borderRadius: 4, padding: "6px 12px" }}>
            <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 13, color: colors.white }}>{player}</span>
            <span style={{ width: 1, height: 12, backgroundColor: colors.border }} />
            <span style={{ fontFamily: FONT, fontSize: 11, color: colors.mutedAlt }}>{legs.length} LEGS</span>
          </div>
        </div>

        {/* Legs */}
        <div style={{ flex: 1, padding: "0 20px", display: "flex", flexDirection: "column", gap: 6 }}>
          {legs.map((leg, i) => (
            <div key={i} style={{
              backgroundColor: colors.surface, border: `1px solid ${colors.border}`,
              borderRadius: 4, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: colors.border, flexShrink: 0 }} />
              <span style={{ fontFamily: FONT, fontSize: 13, color: colors.muted }}>{leg}</span>
            </div>
          ))}
        </div>

        {/* Result area */}
        <div style={{ flexShrink: 0, padding: "12px 20px", borderTop: `1px solid ${colors.border}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: FONT, fontSize: 13, color: colors.mutedAlt }}>{isWin ? "x15.00" : "BUSTED"}</span>
            <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 28, color: colors.muted }}>
              {isWin ? "+$280.00" : "-$10.00"}
            </span>
          </div>
        </div>
      </div>
    </PositionedPhoneFrame>
  );
};
```

Note: `frame` is accepted but unused — it'll be wired up in Task 3.

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/compositions/BetslipScreen.tsx
git commit -m "feat: add BetslipScreen static layout (win/bust variants)"
```

---

## Task 3: BetslipScreen — add all animations

**Files:**
- Modify: `src/compositions/BetslipScreen.tsx` (full replacement)

**What:** Wire up `frame` to animate the win and bust sequences per the keyframes table above. Full file paste — replaces the static version.

- [ ] **Step 1: Replace BetslipScreen.tsx with animated version**

```tsx
import React from "react";
import { interpolate } from "remotion";
import { colors, FONT } from "../constants/tokens";
import { FPS } from "../constants/timing";
import { StatusBar } from "../components/StatusBar";
import { PositionedPhoneFrame } from "../components/PositionedPhoneFrame";
import { fadeIn, slideUp, springScale } from "../lib/animation";

const DESIGN_WIDTH = 390;
const DESIGN_HEIGHT = 839;

const WIN_LEGS = ["Arsenal to Win", "Saka Anytime Scorer", "Over 1.5 Goals"];
const BUST_LEGS = ["Real Madrid to Win", "Mbappe Anytime Scorer"];

const WIN_LEG_FRAMES = [30, 60, 90];
const WIN_PAYOUT_FRAME = 120;
const BUST_LEG1_FRAME = 165;
const BUST_LEG2_VOID_FRAME = 195;
const BUST_BADGE_FRAME = 210;
const BUST_LOSS_FRAME = 225;

interface Props {
  variant: "win" | "bust";
  frame: number;
  x: number;
}

export const BetslipScreen: React.FC<Props> = ({ variant, frame, x }) => {
  const isWin = variant === "win";
  const legs = isWin ? WIN_LEGS : BUST_LEGS;
  const player = isWin ? "JAMIE" : "CHLOE";

  // WIN: payout reveal
  const payoutOpacity = isWin ? fadeIn(frame, WIN_PAYOUT_FRAME, 20) : 0;
  const payoutY = isWin ? slideUp(frame, WIN_PAYOUT_FRAME, 20, 20) : 0;
  const glowOpacity = isWin
    ? interpolate(
        frame,
        [WIN_PAYOUT_FRAME, WIN_PAYOUT_FRAME + 10, WIN_PAYOUT_FRAME + 20, WIN_PAYOUT_FRAME + 40],
        [0, 0.6, 0.3, 0.15],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      )
    : 0;

  // BUST: leg 1 shake
  const bust_leg1Revealed = frame >= BUST_LEG1_FRAME;
  const bust_leg1ShakeX = interpolate(
    frame,
    [BUST_LEG1_FRAME, BUST_LEG1_FRAME + 4, BUST_LEG1_FRAME + 8, BUST_LEG1_FRAME + 12, BUST_LEG1_FRAME + 16, BUST_LEG1_FRAME + 20],
    [0, 8, -6, 4, -2, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const bust_leg2Voided = frame >= BUST_LEG2_VOID_FRAME;
  const bust_badgeOpacity = !isWin ? fadeIn(frame, BUST_BADGE_FRAME, 15) : 0;
  const bust_lossOpacity = !isWin ? fadeIn(frame, BUST_LOSS_FRAME, 15) : 0;
  const bust_lossY = !isWin ? slideUp(frame, BUST_LOSS_FRAME, 20, 15) : 0;

  const getLegStyle = (i: number) => {
    if (isWin) {
      const tickFrame = WIN_LEG_FRAMES[i];
      const revealed = frame >= tickFrame;
      return {
        revealed,
        scale: revealed ? springScale(frame, tickFrame, FPS, 0.88, 1.0) : 1,
        dotColor: revealed ? colors.lime : colors.border,
        textColor: revealed ? colors.lime : colors.muted,
        borderColor: revealed ? colors.lime + "33" : colors.border,
        shakeX: 0,
        strikethrough: false,
        opacity: 1,
        checkmark: revealed ? "✓" : null,
        crossmark: null,
      };
    }
    if (i === 0) {
      return {
        revealed: bust_leg1Revealed,
        scale: 1,
        dotColor: bust_leg1Revealed ? colors.red : colors.border,
        textColor: bust_leg1Revealed ? colors.red : colors.muted,
        borderColor: bust_leg1Revealed ? colors.red + "33" : colors.border,
        shakeX: bust_leg1Revealed ? bust_leg1ShakeX : 0,
        strikethrough: bust_leg1Revealed,
        opacity: 1,
        checkmark: null,
        crossmark: bust_leg1Revealed ? "✗" : null,
      };
    }
    return {
      revealed: false,
      scale: 1,
      dotColor: colors.border,
      textColor: bust_leg2Voided ? "#444" : colors.muted,
      borderColor: colors.border,
      shakeX: 0,
      strikethrough: false,
      opacity: bust_leg2Voided ? 0.3 : 1,
      checkmark: null,
      crossmark: null,
    };
  };

  return (
    <PositionedPhoneFrame x={x} y={30}>
      <div style={{ width: DESIGN_WIDTH, height: DESIGN_HEIGHT, backgroundColor: colors.bg, display: "flex", flexDirection: "column" }}>
        <StatusBar />

        {/* Header */}
        <div style={{ padding: "12px 20px 10px", borderBottom: `1px solid ${colors.border}`, flexShrink: 0 }}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 22, color: colors.white, letterSpacing: "-0.01em" }}>
            BETSLIP
          </div>
          <div style={{ fontFamily: FONT, fontSize: 11, color: colors.mutedAlt, marginTop: 2 }}>
            UCL · Arsenal 2–1 Real Madrid
          </div>
        </div>

        {/* Player tag */}
        <div style={{ padding: "10px 20px", flexShrink: 0 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, backgroundColor: colors.surface,
            border: `1px solid ${colors.border}`, borderRadius: 4, padding: "6px 12px" }}>
            <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 13, color: colors.white }}>{player}</span>
            <span style={{ width: 1, height: 12, backgroundColor: colors.border }} />
            <span style={{ fontFamily: FONT, fontSize: 11, color: colors.mutedAlt }}>{legs.length} LEGS</span>
          </div>
        </div>

        {/* Legs */}
        <div style={{ flex: 1, padding: "0 20px", display: "flex", flexDirection: "column", gap: 6 }}>
          {legs.map((leg, i) => {
            const ls = getLegStyle(i);
            return (
              <div key={i} style={{
                backgroundColor: colors.surface,
                border: `1px solid ${ls.borderColor}`,
                borderRadius: 4,
                padding: "10px 14px",
                display: "flex", alignItems: "center", gap: 10,
                transform: `scale(${ls.scale}) translateX(${ls.shakeX}px)`,
                transformOrigin: "left center",
                opacity: ls.opacity,
              }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: ls.dotColor, flexShrink: 0 }} />
                <span style={{ fontFamily: FONT, fontSize: 13, color: ls.textColor, textDecoration: ls.strikethrough ? "line-through" : "none" }}>
                  {leg}
                </span>
                {ls.checkmark && (
                  <span style={{ marginLeft: "auto", fontFamily: FONT, fontSize: 11, color: colors.lime }}>{ls.checkmark}</span>
                )}
                {ls.crossmark && (
                  <span style={{ marginLeft: "auto", fontFamily: FONT, fontSize: 11, color: colors.red }}>{ls.crossmark}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Result area */}
        <div style={{ flexShrink: 0, padding: "12px 20px", borderTop: `1px solid ${colors.border}`, position: "relative", overflow: "hidden" }}>
          {/* Lime glow behind payout */}
          <div style={{ position: "absolute", inset: 0, backgroundColor: colors.limeGlow, opacity: glowOpacity }} />

          {isWin ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
              opacity: payoutOpacity, transform: `translateY(${payoutY}px)`, position: "relative" }}>
              <span style={{ fontFamily: FONT, fontSize: 13, color: colors.mutedAlt }}>x15.00</span>
              <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 28, color: colors.lime }}>+$280.00</span>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative" }}>
              <span style={{ fontFamily: FONT, fontSize: 13, color: colors.red, opacity: bust_badgeOpacity }}>BUSTED</span>
              <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 28, color: colors.red,
                opacity: bust_lossOpacity, transform: `translateY(${bust_lossY}px)` }}>
                -$10.00
              </span>
            </div>
          )}
        </div>
      </div>
    </PositionedPhoneFrame>
  );
};
```

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/compositions/BetslipScreen.tsx
git commit -m "feat: animate BetslipScreen — leg ticks, payout reveal, bust sequence"
```

---

## Task 4: BetOutcomes composition

**Files:**
- Create: `src/compositions/BetOutcomes.tsx`

**What:** Main composition. Two `BetslipScreen` instances at `x=450` (win) and `x=990` (bust). Both phones slide in from their respective sides between frames 0–30.

Phone positions: bodyWidth = 480, gap = 60, total = 1020. Canvas width 1920 → start = (1920−1020)/2 = 450. Win phone: x=450, Bust phone: x=450+480+60=990.

- [ ] **Step 1: Create the file**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import { colors } from "../constants/tokens";
import { BetslipScreen } from "./BetslipScreen";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const BetOutcomes: React.FC = () => {
  const frame = useCurrentFrame();

  const winSlide = interpolate(frame, [0, 30], [-300, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOutCubic,
  });
  const bustSlide = interpolate(frame, [0, 30], [300, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOutCubic,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.bg }}>
      <BetslipScreen variant="win"  frame={frame} x={450 + winSlide}  />
      <BetslipScreen variant="bust" frame={frame} x={990 + bustSlide} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/compositions/BetOutcomes.tsx
git commit -m "feat: add BetOutcomes composition with two phones and slide-in entrance"
```

---

## Task 5: Register in Root.tsx

**Files:**
- Modify: `src/Root.tsx`

**What:** Add `BetOutcomes` as a second `<Composition>` in `RemotionRoot` so it appears in Remotion Studio alongside `BankerPromo`.

- [ ] **Step 1: Replace Root.tsx**

```tsx
import React from "react";
import "./index.css";
import { Composition } from "remotion";
import { BankerPromo } from "./BankerPromo";
import { BetOutcomes } from "./compositions/BetOutcomes";
import { FPS, SCENE_RANGES } from "./constants/timing";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BankerPromo"
        component={BankerPromo}
        durationInFrames={SCENE_RANGES.brand.to}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="BetOutcomes"
        component={BetOutcomes}
        durationInFrames={300}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
```

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Open Remotion Studio and verify**

```bash
npm run dev
```

Select `BetOutcomes` in the sidebar and scrub through the timeline:

- Frame 0–30: both phones slide in from sides ✓
- Frame 30: win leg 1 (Arsenal to Win) ticks lime with scale pop ✓
- Frame 60: win leg 2 (Saka Anytime) ticks lime ✓
- Frame 90: win leg 3 (Over 1.5 Goals) ticks lime ✓
- Frame 120–150: "+$280.00" slides up, lime glow flashes behind it ✓
- Frame 165: bust leg 1 (Real Madrid to Win) flips red with shake ✓
- Frame 195: bust leg 2 (Mbappe Anytime) fades out ✓
- Frame 210: "BUSTED" fades in on right phone ✓
- Frame 225: "-$10.00" slides up in red ✓
- Frame 240–300: both phones hold ✓

- [ ] **Step 4: Commit**

```bash
git add src/Root.tsx
git commit -m "feat: register BetOutcomes composition"
```
