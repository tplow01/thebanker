---
name: theBanker
description: A real-time betslip terminal for squads — numbers are the instrument, lime is the only signal.
colors:
  bg: "#131313"
  surface: "#1e1e1e"
  surface-raised: "#2a2a2a"
  card: "#0e0e0e"
  border: "#2a2a2a"
  border-accent: "#444933"
  lime: "#c3f400"
  lime-dark: "#556d00"
  lime-darker: "#263500"
  lime-outline: "#8e9379"
  accent2: "#6a9df0"
  white: "#ffffff"
  text: "#e5e2e1"
  muted: "#c8c6c5"
  muted-alt: "#d4c9ac"
  placeholder: "#656464"
  red: "#ffb4ab"
  red-border: "#7a2a2a"
  red-dark: "#2a1515"
  warning: "#f4d17a"
  warning-border: "#8a6b1f"
typography:
  display:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-1.6px"
  data-hero:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.96px"
  heading:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.4px"
  title:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "normal"
  stat:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "normal"
  body:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  caption:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  label:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.8px"
  micro:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "10px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.8px"
rounded:
  sm: "2px"
  base: "4px"
  full: "9999px"
spacing:
  hairline: "1px"
  0.5: "2px"
  1: "4px"
  1.5: "6px"
  2: "8px"
  2.5: "10px"
  3: "12px"
  3.5: "14px"
  4: "16px"
  5: "20px"
  6: "24px"
  8: "32px"
  10: "40px"
  12: "48px"
components:
  button-primary:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.lime-dark}"
    rounded: "{rounded.base}"
    padding: "16px 24px"
    typography: "{typography.label}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.white}"
    rounded: "{rounded.base}"
    padding: "16px 24px"
    typography: "{typography.label}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.base}"
    padding: "16px 24px"
    typography: "{typography.label}"
  button-danger:
    backgroundColor: "{colors.red-dark}"
    textColor: "{colors.red}"
    rounded: "{rounded.base}"
    padding: "16px 24px"
    typography: "{typography.label}"
  card-base:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.base}"
    padding: "16px"
  card-inset:
    backgroundColor: "{colors.card}"
    textColor: "{colors.text}"
    rounded: "{rounded.base}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.card}"
    textColor: "{colors.white}"
    rounded: "{rounded.base}"
    padding: "12px 16px"
    typography: "{typography.body}"
---

# Design System: theBanker

> **Source of truth for values: `lib/tokens.ts`.** This document holds the rules and rationale; the frontmatter above and any literal values below are descriptive snapshots for tooling. On any conflict, `lib/tokens.ts` wins. Sanctioned deviations from the rules below (e.g. `T.xs = 10` for dense label tags) are recorded in `context/strategy.md`.
> Last updated: 2026-07-13

## 1. Overview

**Creative North Star: "The Live Terminal"**

theBanker is a financial terminal for bets. Not a sportsbook, not a social app — a trading desk for a squad watching one match together. The dark surface is the desk; the betslips are open positions; the live match is the market moving in real time. Numbers are the instrument the whole interface exists to surface, and lime is the only signal that ever fires. The discipline is Bauhaus — *form follows function* — executed as a financial product: geometric, systematic, and silent until something matters.

Density is deliberate and tabular. Type is one geometric sans (Space Grotesk) worked in weight and size, never decoration. Every surface is flat; depth comes from tonal layering (`bg → surface → surface-raised`, or `card` insets), never shadow. The screen should read like a Robinhood position list or a Cash App balance: confident, monochrome, and quiet — right up until a leg hits, a runner busts, or a CTA needs pressing, at which point lime does its single job.

This system explicitly rejects three things, carried verbatim from the product's anti-references: the soft pastel warmth and gradient avatars of **generic social apps**; the dense, orange-on-dark chaos of **traditional sportsbooks** (Bet365, DraftKings); and the sterile, over-charted emptiness of **fintech dashboards**. theBanker is none of these. It is a terminal.

**Key Characteristics:**
- Dark tonal layering, zero shadows — depth is built from surface steps, not elevation.
- One accent (lime `#c3f400`), used on ≤10% of any screen. Its rarity is its meaning.
- One geometric sans, nine type roles, snapped to the Terminal, Expanded ladder.
- Tabular, numbers-first density. The data is the hero; the UI is the stage.
- 4px geometry on a 2px spacing ladder — dense but rhythmic; consistency reads as financial trust.

## 2. Colors

A near-black tonal ramp carries every surface and every neutral; a single high-voltage lime is the only color that means anything.

### Primary
- **Signal Lime** (`#c3f400`): The one accent. It marks exactly what matters — a leg that hit, an active/live state, the leader, and the single primary CTA on a screen. Never decorative. Lime on a dark surface uses `lime-dark` (`#556d00`) or `lime-darker` (`#263500`) for text *on* a lime fill, never white.
- **Lime Outline** (`#8e9379`): Muted lime-gray for the stroke on secondary (outline) buttons — present, on-brand, but clearly subordinate to the solid-lime primary.

### Secondary Accent
- **Accent 2** (`#6a9df0`): The *one* sanctioned second hue, and only for **dual-series** data where two things must be told apart at a glance — the two team stat bars being the canonical case (home stays lime, opponent is accent2). It is never a second CTA, never decoration, and never competes with lime for "the signal". If a screen isn't distinguishing two co-equal series, accent2 doesn't appear.

### Neutral
- **Terminal Black** (`#131313`): The app background — the desk surface.
- **Surface** (`#1e1e1e`) / **Surface Raised** (`#2a2a2a`): Tonal steps up from the background for cards and raised controls.
- **Card Inset** (`#0e0e0e`): A step *down* from the background, for wells that hold data inside a card (leg lists, the session code).
- **Border** (`#2a2a2a`): Structural hairlines and dividers. **Border Accent** (`#444933`): a faintly lime-tinted hairline, used only inside lime-adjacent contexts (data wells, chips).
- **Text ramp**: `white #ffffff` (primary numbers/headings), `text #e5e2e1` (body), `muted #c8c6c5` and `muted-alt #d4c9ac` (captions, labels). Muted-alt carries a warm tint reserved for tabular stat labels. **Placeholder** (`#656464`): the one gray for input placeholders and empty-state text — dimmer than muted, never used for real content.

### Semantic
- **Miss Red** (`#ffb4ab` on `red-dark #2a1515`, hairline `red-border #7a2a2a`): A leg that missed, a busted slip, the destructive action, an inline send error. Always paired with an icon or text — never color alone.
- **Warning** (`#f4d17a` on `warning-dark #2b220e`, hairline `warning-border #8a6b1f`): "Parlays still live" cautions before an irreversible settle, and unresolved-leg flags.

Each semantic color is a three-part set — fill, deep fill, and tinted hairline — so error/warning surfaces never reach for an off-ramp hex.

### Named Rules
**The One Signal Rule.** Lime appears on ≤10% of any screen and carries exactly one primary job per view: the single most important action or live state. If a screen has two lime elements competing (e.g. a lime CTA *and* a lime info panel), the less important one drops to outline or neutral. When everything is lime, nothing is. **Sanctioned exception — the Fork screen:** a screen whose entire job is a binary either/or choice (Join *or* Create) may carry two equal lime CTAs separated by an `OR` divider. They are not competing hierarchy; they are one decision with two doors. This exception applies only when the two actions are genuinely co-equal entry points, never to a primary + secondary pair.

**The Color-Never-Alone Rule.** Lime (hit) and red (miss) are always accompanied by an icon or text label. Color is never the sole indicator of state. (WCAG, and it's in the product DNA.)

## 3. Typography

**Display / Body / Label Font:** Space Grotesk (with `sans-serif` fallback). One family throughout.

**Character:** Space Grotesk is a geometric sans with just enough quirk in its numerals to feel like an instrument rather than a system font. Worked across two weights (400 / 700) and a snapped size ladder, it does all hierarchy work alone — true to Bauhaus, the type *is* the design, never decorated.

### Hierarchy
The **Terminal, Expanded** scale — nine text steps, each with exactly one job. Every text element snaps to one of these; the 1px-apart values (9/11/13/15/17) are drift, not steps.
- **Display** (700, 40px, lh 1, -1.6px): Live score lines — the biggest moving number on the screen.
- **Data Hero** (700, 32px, lh 1, -0.96px): The number that *is* the screen — the session code, a settled payout. (The standalone session-code input renders larger, 44–48px, as a deliberate special case.)
- **Heading** (700, 24px, lh 1.2): Team codes, slip multipliers, score lines. The ranked numbers that matter most.
- **Stat** (700, 20px, lh 1.2): Payout rows and stat values — a number tier below Heading, above Title. Earns its place in the data-dense tables.
- **Title** (700, 18px, lh 1.2): Player names, room name, member-list names, section titles. The mid-tier labels that name a row without being its number.
- **Body** (400/700, 16px, lh 1.4): Leg text, inputs, descriptive lines. 700 for names inline, 400 for prose. The iOS-safe input floor (≥16px to avoid focus-zoom).
- **Caption** (400, 14px, lh 1.4): Secondary lines, odds, helper text, sportsbook tags.
- **Label** (700, 12px, +0.8px, UPPERCASE): The primary eyebrow — section labels, button text, status chips, stat headings.
- **Micro** (700, 10px, +0.8px, UPPERCASE): The dense-table eyebrow — tabular sublabels, timestamps, meta counts. One step below Label, never smaller.

Emoji glyphs (reaction/chat, 28–36px) size for touch, not text hierarchy, and sit outside this ladder.

### Named Rules
**The Type Scale Rule.** Font sizes come only from {40, 32, 24, 20, 18, 16, 14, 12, 10}. The session-code input (44–48px), emoji glyphs, and the code input's wide `letterSpacing` (~9.6px) are the sanctioned exceptions. Any other size — the 9/11/13/15/17/22/30 in-betweens — is drift to be corrected.

**The Two-Weight Rule.** Only 400 (regular) and 700 (bold). No 500/600/800. Names, codes, values and interactive labels take 700; body prose and muted secondary text take 400.

**The One Label Rule.** Uppercase eyebrows are 12px (Label) or 10px (Micro), both 700 / +0.8px. No 9px or 11px caps variants, and no per-label tracking — every uppercase run is +0.8px so they read as "clearly ranked", not "slightly different".

## 4. Elevation

theBanker is **flat by doctrine — there are no drop shadows anywhere.** Depth is built entirely from a tonal stack: `card (#0e0e0e)` insets sit below `bg (#131313)`, which sits below `surface (#1e1e1e)`, which sits below `surface-raised (#2a2a2a)`. A 1px `border` hairline separates planes where tone alone isn't enough. This is the terminal look: layered panels, not floating cards.

The only "glow" in the system is functional, not decorative: a lime focus ring (`outline: 2px solid rgba(195,244,0,0.4)`) on keyboard focus, and a faint lime box-shadow on *your own* slip card to locate you in the leaderboard. Both communicate state; neither is ambient styling.

### Named Rules
**The No-Shadow Rule.** Surfaces never use `box-shadow` for elevation — and this includes **floating overlays**: dropdowns, bottom sheets, the reaction popover, and toasts all separate from the content beneath them with a 1px hairline border (and a tonal step), never a drop shadow. If something needs to feel raised, step it up the tonal ramp or add a hairline. Glow is permitted only to signal focus or "this is you".

## 5. Components

### Buttons
- **Shape:** 4px radius (`rounded.base`), full-width in action bars, `inline-flex` centered, uppercase 12px/700/+0.8px label, `lineHeight: 1`.
- **Primary:** solid `lime` fill, `lime-dark` text, `1px lime` border. The one primary action per screen. Transition `background/color 150ms` on an ease-out (`cubic-bezier(0,0,0.3,1)`) curve.
- **Outline:** transparent fill, `1px lime-outline` border, white text. The secondary action — present but subordinate. This is the default for "the other button" whenever a primary lime already exists in view.
- **Ghost:** transparent fill, `1px border` hairline, muted text. Tertiary / low-stakes (e.g. CHAT, COPY).
- **Danger:** `red-dark` fill, `1px red` border, red text. Leave / destructive only.
- **Disabled:** `surface-raised` fill, `border` stroke, muted-alt text, 0.6 opacity.
- **Press:** global `:active { opacity: 0.78 }`. No transform bounce.

### Chips / Status Labels
- **Style:** 12px/700/+0.8px uppercase on a `surface-raised` or lime fill, 2–4px radius. `border-accent` hairline inside lime-adjacent contexts.
- **State:** lime fill + `lime-darker` text for a positive/active chip (LEADER, HOST); neutral `surface-raised` + muted text for passive (PLAYER, sportsbook tag).

### Cards / Containers
- **Corner Style:** 4px (`rounded.base`) everywhere. One radius, no exceptions.
- **Background:** `surface` (base), `surface-raised` (raised), `card` (inset data wells). Tonal layering only.
- **Shadow Strategy:** none — see Elevation. Lime glow only to mark "this is your slip".
- **Border:** 1px `border` for structure; `border-accent` only inside lime-adjacent data wells.
- **Internal Padding:** 14–16px on the ladder. Nested data wells: 8–10px.

### Inputs / Fields
- **Style:** `card` (`#0e0e0e`) fill, 1px `border` stroke, 4px radius, body 16px (the iOS-safe floor). The big session-code input is the one Data-Hero-scale field (lime, 32–48px, wide tracking).
- **Focus:** 2px lime ring at 40% opacity, 2px offset. No border-color swap.
- **Error:** border switches to `red`; a 12px red helper line appears below. Never color-only.

### Navigation / Tabs
- **Style:** segmented control in a `surface-raised` track with `border-accent` hairline, 3px inner padding. Active segment = solid lime fill + `lime-dark` text (the live-state signal). Inactive = transparent + muted-alt text.
- **Header:** fixed, 56–72px, centered room name (18px/700), `border` bottom hairline, LEAVE (danger-ghost) left, share/code right.
- **Bottom action bar:** fixed, blurred `rgba(19,19,19,0.96)` backdrop, `border` top, one full-width primary action per tab.

### Signature Component — The Leaderboard, Unobstructed
The live room leads with the **betslip leaderboard** the moment you enter — nothing sits between the score card and the slips. The squad pot is **deliberately absent**: a billboard pot inverts the hierarchy (a glanceable figure shouting over the actual positions), so it is removed entirely rather than demoted. Squad context that genuinely earns its place (e.g. how many runners are still live) appears only as a small caption-scale detail in the header chrome, never as a filled block. The slips are the terminal's open positions and the hero of the screen; the UI gets out of their way.

(Superseded 2026-07-13: the pot returned as a dedicated swipe-deck card — see context/strategy.md. The leaderboard still leads.)

## 6. Do's and Don'ts

### Do:
- **Do** keep lime to one primary job per view (`The One Signal Rule`). A second important-but-not-primary element drops to outline or neutral.
- **Do** snap every font size to {40, 32, 24, 20, 18, 16, 14, 12, 10}, every weight to 400/700, and every uppercase label (12 or 10px) to 700/+0.8px.
- **Do** reach for the tokens in `lib/tokens.ts` and the `components/ds/` primitives (`Text`, `Button`, `Card`, `Input`, `Badge`, `Stack`) before hand-rolling a style — they *are* this system in code.
- **Do** build depth with the tonal ramp (`card → bg → surface → surface-raised`) and 1px hairlines — never shadow, including on floating overlays.
- **Do** use 4px radius and the 2px spacing ladder {2,4,6,8,10,12,14,16,20,24,32,40,48} everywhere; consistency is the financial-confidence cue. The odd in-betweens (3,5,7,9,11,13,15,17) are drift — snap to the ladder.
- **Do** use `accent2` only to separate two co-equal data series (e.g. team stat bars); everywhere else, lime is the only accent.
- **Do** pair every lime/red state with an icon or text label.
- **Do** lead the live room with the betslip leaderboard — no pot or stat block between the score card and the slips. Runner count, if shown, is a caption-scale header detail only.

### Don't:
- **Don't** reintroduce a filled squad-pot block, or let info panels and multiple buttons all wear lime at once — that's the inverted-hierarchy failure the redesign fixes. (The Fork screen's two equal CTAs are the one sanctioned exception.)
- **Don't** use off-scale type — the 1px-apart in-betweens (9, 11, 13, 15, 17, 22, 30) are drift, not hierarchy. Snap to {40, 32, 24, 20, 18, 16, 14, 12, 10}. (10px is the Micro step, 700/caps — the one sanctioned use of a sub-12 size.)
- **Don't** add drop shadows, glassmorphism, or gradient text. Flat tonal layering only; the one glow is functional (focus / "this is you").
- **Don't** drift toward the anti-references: no pastel social-app warmth or gradient avatars, no Bet365 orange-on-dark density, no sterile over-charted fintech-dashboard emptiness.
- **Don't** use `border-left`/`border-right` colored stripes as accents. Use full hairlines, a tonal fill, or a leading chip.
- **Don't** introduce a second typeface. Space Grotesk does all hierarchy in weight and size.
- **Don't** hardcode an off-ramp hex (a stray green, blue, or gray). Every color is a token; a "positive" state is lime, not green — lime is the only signal. New series colors go through `accent2`, new grays through the neutral ramp or `placeholder`.
- **Don't** use font-weight 500/600/800. Two weights only: 400 and 700.
- **Don't** reach for an odd spacing value (3, 5, 7, 9, 11, 13, 15, 17px). Snap to the 2px ladder — 6/10/14 are legitimate steps, the odds are drift. 1px is allowed only as a hairline nudge.
