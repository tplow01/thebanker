# theBanker — Launch/Promo Video (Remotion) — Design Spec

**Date:** 2026-08-31
**Project:** theBanker / `banker-promo`
**Status:** Approved (design); pending implementation plan

---

## Overview

A ~31-second landscape promo video that walks theBanker's core flow:
create a room → share it → squad joins → slips land → watch it live →
settle. Built in Remotion. A single iPhone-style mockup sits roughly
centre while a "push-through dolly" camera pushes in, tilts, and
reframes per beat — biggest and near head-on for the live beat. Lime
kinetic captions on charcoal carry the story; music underneath, no
voiceover.

Intended for: portfolio site hero, YouTube, Product Hunt.

The previous `banker-promo` Remotion source is gone (only
`node_modules/` remains locally; `banker-promo/` is gitignored). This
is a from-scratch rebuild. The old `BankerPromo` / `BetOutcomes`
compositions and their May 2026 specs are not carried forward.

---

## Goals

- One landscape composition, 1920×1080, 30fps, ~930 frames (31s).
- Tell the six-beat core flow clearly enough to read muted.
- On-screen phone content is animatable at the element level (dashes
  flip, scores tick, counters count) — required by the live beat and
  the push-through dolly.
- Brand-accurate: `#131313` ground, `#c3f400` lime as the one signal,
  Space Grotesk, tokens matching `lib/tokens.ts`.

## Non-goals (YAGNI)

- Vertical (9:16) or square crops — landscape only for now.
- Voiceover; SRT/caption file; silence detection; transcription.
- Multiple compositions; reusing the old `BetOutcomes` scene.
- Sourcing/licensing the real music track (placeholder committed;
  user swaps `public/track.mp3` later).
- Importing or depending on the main app's React components. Screens
  are re-implemented from token values.

---

## Tech

- **Remotion 4.x**, React 19, TypeScript. Scaffold:
  `npx create-video@latest --yes --blank --no-tailwind banker-promo`
  (wipe the stray `node_modules/` first).
- **Dependencies added:** `@remotion/google-fonts` (Space Grotesk),
  `@remotion/media` (`<Audio>`). Nothing else.
- **No CSS transitions / animations, no Tailwind animation classes** —
  all motion via `useCurrentFrame()` + `interpolate()` + `spring()`
  with `Easing.bezier(0.16, 1, 0.3, 1)` as the house ease.
- Commands (run from `banker-promo/`): `npm run dev` (Studio),
  `npx tsc --noEmit`, `npx remotion render BankerPromo out/banker-promo.mp4`,
  `npx remotion still BankerPromo out/fNNN.png --frame=N`.

---

## Project structure

```
banker-promo/src/
  Root.tsx                     # <Composition id="BankerPromo">, duration from beat table
  BankerPromo.tsx              # <Audio> + the 7 beat <Sequence>s (10-frame overlaps)
  theme.ts                     # ported C / SF / S / R + easings from lib/tokens.ts
  lib/
    camera.ts                  # rig(globalFrame) -> {scale, x, y, rotateY, blur}
    anim.ts                    # enterUp, pop, countUp, dashFlip, ticker, maskReveal
  components/
    PhoneFrame.tsx             # device shell (bezel, notch, home indicator); children = screen
    Caption.tsx                # per-beat lime kinetic caption (word-by-word mask reveal)
    EndCard.tsx
  screens/
    JoinCreate.tsx  Lobby.tsx  SlipDetect.tsx  RoomHome.tsx  RoomSettled.tsx
    GroupChatCutaway.tsx
  beats/
    B1Create.tsx  B2Share.tsx  B3Join.tsx  B4Slips.tsx  B5Live.tsx  B6Settle.tsx  B7End.tsx
public/
  track.mp3                    # committed placeholder (short silence); user swaps
  README.md                    # note: replace track.mp3 with the real cut
```

Each `beats/BnX.tsx` owns one `<Sequence>`: places `<PhoneFrame>` with
the correct `<screen>`, derives that screen's props from its local
frame, positions the phone wrapper via `camera.ts` (fed the **global**
frame), and renders its `<Caption>`.

`theme.ts` mirrors `lib/tokens.ts` values (copied, not imported):
`C.bg #131313`, `C.surface2 #2a2a2a`, `C.card #0e0e0e`,
`C.borderAccent #444933`, `C.lime #c3f400`, `C.limeDark #556d00`,
`C.limeDarker #263500`, `C.limeOutline #8e9379`, `C.white`,
`C.text #e5e2e1`, `C.mutedAlt #d4c9ac`, `C.red #ffb4ab`,
`C.redDark #2a1515`; `SF = "'Space Grotesk', system-ui"`.

---

## Composition config

- `width: 1920`, `height: 1080`, `fps: 30`.
- `durationInFrames` computed in `Root.tsx` from the beat table below
  (last beat end = 930).
- `defaultProps: {}` — the composition takes no external input.

---

## Timeline (beats)

One global frame counter. `camera.ts` is a continuous function of it,
so the dolly flows through cuts.

The **Frames** column below is each beat's *nominal* range — when its
caption and screen swap read. Each `<Sequence>` actually mounts
`from = nominalStart − 10` and runs `durationInFrames = nominalLength + 20`
(first and last clamped to 0 / 930), so adjacent beats overlap ~10
frames on each side and the outgoing screen can fade under the
incoming one rather than hard-cutting.

| # | Beat | Frames | Secs | Screen |
|---|------|--------|------|--------|
| 1 | Create room | 0–105 | 3.5 | `JoinCreate` → `Lobby` |
| 2 | Share + chat cutaway | 105–210 | 3.5 | `Lobby` → `GroupChatCutaway` |
| 3 | Squad joins | 210–330 | 4.0 | `Lobby` |
| 4 | Slips land | 330–450 | 4.0 | `SlipDetect` |
| 5 | Watch it LIVE (hero) | 450–720 | 9.0 | `RoomHome` |
| 6 | Settle | 720–840 | 4.0 | `RoomSettled` |
| 7 | End card | 840–930 | 3.0 | `EndCard` |

---

## Camera rig (`lib/camera.ts`)

Pure function `rig(f) → { scale, x, y, rotateY, blur }`, keyframed per
beat with `interpolate(f, [beatStarts], [values], { easing: house, extrapolateLeft:'clamp', extrapolateRight:'clamp' })`.

Applied once to the phone wrapper:
`transform: perspective(1200px) translate3d(x, y, 0) scale(scale) rotateY(rotateYdeg)`.
`blur` (px) ramps in only while `|Δscale/Δf|` is above a threshold,
so fast reframes read filmic and settles stay crisp.

| Beat | scale | x / y | rotateY | Feel |
|------|-------|-------|---------|------|
| 1 Create | 0.78 | centre, y +20 | 0° | whole device in view, tap lands |
| 2 Share | 0.82 → nudge x −40 | — | 0° | chip flies; then full-frame chat cutaway (no phone) ~2s |
| 3 Join | 0.90 | x −80, centre-left | +6° | pushing in, three-quarter, rows pop |
| 4 Slips | 0.95 | x +80, centre-right | −6° | screenshot flies in from right edge |
| 5 Live | 1.18 | centre, very slow y drift −10 | ~+1° (near head-on) | closest; dashes/scores/pot read big |
| 6 Settle | 1.02 | re-centre | 0° | easing back out as payout resolves |
| 7 End | phone y → +1200 (slides off ↓) | — | — | full-bleed `#131313`, wordmark draws in |

---

## Per-beat internal choreography

Local frame `lf` = frame within the beat's `<Sequence>`. Helpers from
`lib/anim.ts`.

### 1 · Create room
- `JoinCreate` visible; tap-ripple on *Begin New Session* (`lf` 8–20).
- Hard cut to `Lobby` at `lf` 24 (empty but for host row).
- `code` "483920" types digit-by-digit: `codeRevealChars` 0→6 over
  `lf` 30–66 (one per 6f), lime.
- Single lime pulse on the code box at `lf` 70.

### 2 · Share
- `Lobby` still up; *Share with Squad* press-state at `lf` 6.
- Link chip springs off the button and flies up out of frame
  (`lf` 10–28, slight overshoot).
- Cut to `GroupChatCutaway` (`phase` driven by `lf` 34–95):
  typing-dots → message bubble "tom shared a room · 483920 · Tap to
  join" reveals; full-frame, no phone.

### 3 · Squad joins
- `Lobby`. `members` array grows: Jordan → Sam → Alex, each row
  `spring`-popped bottom-up, staggered 14f.
- Ghost seats fade as each real row lands.
- `pot` counts `$0 → $40`, `slipsIn` `1/4 → 4/4` (`countUp`).
- `ready` flips `false → true` on the last join: status pill
  colour-swap + pop.

### 4 · Slips land
- `SlipDetect`. Betslip card flies in from the right edge with slight
  overshoot (`lf` 6–30).
- `rowsResolved` 0→3: shimmer rows resolve to parsed legs, top-down,
  `lf` 30–72.
- `gamesFound` ticks 0→2. `matchedPills` scale-pop in green.

### 5 · Watch it live (hero)
- `RoomHome`. Score-card border flash-lime; `home/awayScore`
  `1–1 → 2–1` (digit roll); `clock` `67' → 71'`.
- Slip 0 (Tom, `leader`): `dashes` flip `off → on` one at a time
  (`dashFlip`: scaleY pop + colour swap), `mult` tickers up, LEADER
  pill snaps on.
- Slip 1 (Jordan): one dash `off → miss` (red); whole row opacity
  lerps 1 → 0.6; name strike-through draws L→R; red BUSTED pill drops.
- `potPip` on the dot-pager pulses.

### 6 · Settle
- `RoomSettled`. `heroWipe` 0→1: lime hero panel wipe-up (clip-path).
- `squadReturn` count-up `+$0.00 → +$128.50` with one glow pulse
  (box-shadow opacity flash).
- `roiShown` fades in "+214% ROI".
- `mvpIn`: MVP card slides in + small radial "burst" sprite.
- `rows` stagger in bottom-up.

### 7 · End card
- Phone `y` slides off ↓.
- Wordmark **THE BANKER** letter-mask reveal in lime.
- Tagline **"Your bets. Live. Together."** fades under it.
- CTA pill **Begin New Session** springs in.

---

## Screen component contracts (`src/screens/*`)

Pure, props-driven. No internal `useCurrentFrame`. Rebuilt from
`theme.ts`. Layout mirrors the Figma frames already produced for these
screens.

| Component | Props |
|-----------|-------|
| `JoinCreate` | `tapPhase: number` (0–1) |
| `Lobby` | `code: string`, `codeRevealChars: number`, `members: {name:string; host:boolean; enterProgress:number}[]`, `pot: number`, `slipsIn: number`, `totalSeats: number`, `ready: boolean` |
| `GroupChatCutaway` | `phase: number` (0–1: dots → bubble) |
| `SlipDetect` | `slipIn: number` (0–1), `rowsResolved: number` (0–3), `gamesFound: number`, `matchedPills: boolean[]` |
| `RoomHome` | `homeScore: number`, `awayScore: number`, `clock: string`, `borderFlash: number`, `slips: {name:string; dashes:('on'|'off'|'miss')[]; mult:string; busted:boolean; leader:boolean; dimProgress:number; strikeProgress:number}[]`, `potPipPulse: number` |
| `RoomSettled` | `heroWipe: number` (0–1), `squadReturn: number`, `roiShown: number` (0–1), `mvpIn: number` (0–1), `rows: {rank:number; name:string; amount:string; enterProgress:number}[]` |

`PhoneFrame` — fixed device shell (~480px body at scale 1: bezel,
notch, home indicator), `children` render into the screen area with
`overflow: hidden` and the screen's own 20px inset.

---

## Captions

`Caption.tsx`: lime `#c3f400`, Space Grotesk ~64px/700, positioned
opposite the phone per `camera.ts` (bottom-left for most beats). Enter
= per-word mask reveal (`maskReveal`), exit = quick fade.

| Beat | Copy |
|------|------|
| 1 | One tap. One code. |
| 2 | Drop it in the chat. |
| 3 | Your squad piles in. |
| 4 | Photo in. Legs out. |
| 5 | Every leg. Live. Together. |
| 6 | Then you see who actually won. |
| 7 | (end card: wordmark + "Your bets. Live. Together." + *Begin New Session*) |

---

## Audio

- `<Audio src={staticFile("track.mp3")}>` at the composition root.
- Volume eased to 0 over the final 20 frames (`interpolate`).
- `public/track.mp3` is a committed short **silence placeholder** so
  the composition renders; `public/README.md` notes it must be
  replaced with the real cut. No VO, no SFX.

---

## Fonts

`@remotion/google-fonts/SpaceGrotesk` — `loadFont()` at module top of
`theme.ts`; weights 400 / 500 / 700 exposed via `fontFamily`.

---

## Error handling

- Composition takes no external input, so no prop-validation surface.
- Missing `track.mp3` would fail render — mitigated by committing the
  placeholder.
- `Root.tsx` derives `durationInFrames` from the single beat table
  constant so timeline edits can't desync composition length from the
  sequences.

---

## Testing / verification

1. `npx tsc --noEmit` — clean.
2. `npx remotion render BankerPromo out/banker-promo.mp4` — completes,
   no runtime errors, file written.
3. `npx remotion still` at ~12 keyframes — one mid-beat per beat plus
   one on each transition boundary. Inspect each PNG for: correct
   screen, caption legible and un-clipped, phone fully in frame, no
   overlapping elements, brand colours correct, dashes/counters at the
   expected state for that frame.
4. Manual scrub of the full timeline in Remotion Studio (`npm run dev`).

---

## Open items

- **`public/track.mp3`** — user supplies the real track; placeholder
  committed meanwhile.
