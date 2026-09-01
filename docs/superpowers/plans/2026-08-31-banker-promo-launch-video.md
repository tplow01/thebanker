# theBanker Launch/Promo Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 31-second, 1920×1080 Remotion promo video that walks theBanker's core flow (create room → share → squad joins → slips land → watch live → settle) with a push-through dolly camera, lime kinetic captions, and a music bed.

**Architecture:** Fresh Remotion 4 project in `banker-promo/` (gitignored; wipe the stray `node_modules/` first). One `<Composition id="BankerPromo">`. A single global frame counter feeds a pure camera rig (`lib/camera.ts`) that keyframes phone `scale/x/y/rotateY/blur` per beat, so the dolly flows through cuts. Seven `beats/BnX.tsx` components, each a `<Sequence>` that places a `<PhoneFrame>` around one prop-driven `screens/*` component, derives that screen's animated props from the local frame, and renders one `<Caption>`. Screens are re-implemented from `theme.ts` token values (copied from `lib/tokens.ts`), never imported from the app.

**Tech Stack:** Remotion 4.x, React 19, TypeScript 5.x, `@remotion/google-fonts` (Space Grotesk), `@remotion/media` (`<Audio>`). All motion via `useCurrentFrame()` + `interpolate()` + `spring()`. No CSS transitions/animations, no Tailwind.

**Spec:** `docs/superpowers/specs/2026-08-31-banker-promo-launch-video-design.md`

**Testing note (read before starting):** This is a video project with no runtime logic to unit-test. The per-task "test" cycle is: (1) `npx tsc --noEmit` passes, (2) `npx remotion still BankerPromo <out> --frame=<N>` (or a task-local `_dev/*` composition) renders without error, (3) the reviewer opens the PNG and confirms the described visual state. `lib/anim.ts` and `lib/camera.ts` are pure and DO get real assertions via a throwaway `npx tsx` script (no test framework added). Commit after every green task.

## Global Constraints

- **Composition:** `width: 1920`, `height: 1080`, `fps: 30`. `durationInFrames` is derived in `Root.tsx` from `DURATION` in `theme.ts` (= `930`); never hardcoded elsewhere.
- **Beat table** (`BEATS` in `theme.ts`), nominal frame ranges: B1Create `0–105`, B2Share `105–210`, B3Join `210–330`, B4Slips `330–450`, B5Live `450–720`, B6Settle `720–840`, B7End `840–930`.
- **Sequence overlap:** each beat `<Sequence>` mounts at `from = max(0, nominalStart − 10)` and runs `durationInFrames = min(930, nominalEnd + 10) − from`.
- **Colours (verbatim):** `bg #131313`, `surface #1e1e1e`, `surface2 #2a2a2a`, `card #0e0e0e`, `border #2a2a2a`, `borderAccent #444933`, `lime #c3f400`, `limeDark #556d00`, `limeDarker #263500`, `limeOutline #8e9379`, `white #ffffff`, `text #e5e2e1`, `muted #c8c6c5`, `mutedAlt #d4c9ac`, `placeholder #656464`, `red #ffb4ab`, `redDark #2a1515`, `successDark #0f1a00`.
- **Font:** Space Grotesk via `@remotion/google-fonts/SpaceGrotesk`; `fontFamily` exported as `SF` from `theme.ts`. Weights 400/500/700.
- **House ease:** `Easing.bezier(0.16, 1, 0.3, 1)`.
- **Screen design units:** every `screens/*` component renders at exactly `390 × 844` px (`SCREEN_W`/`SCREEN_H` from `components/PhoneFrame.tsx`).
- **No new dependencies** beyond `@remotion/google-fonts` and `@remotion/media`.
- **All commands run from `banker-promo/`.**
- **Caption `startF`/`outF` props are LOCAL frames** (frames since the beat's `<Sequence>` mounted). Camera and screen-internal timing use the GLOBAL frame (`useCurrentFrame() + seqFrom`).
- **Caption copy (verbatim):** B1 "One tap. One code." · B2 "Drop it in the chat." · B3 "Your squad piles in." · B4 "Photo in. Legs out." · B5 "Every leg. Live. Together." · B6 "Then you see who actually won." · B7 end card: wordmark "THE BANKER" + "Your bets. Live. Together." + CTA "Begin New Session".

---

## File structure

```
banker-promo/
  src/
    Root.tsx                     # registers <Composition id="BankerPromo"> + _dev compositions
    BankerPromo.tsx              # <Audio> + 7 beat <Sequence>s
    theme.ts                     # C, SF, EASE, BEATS, DURATION, FPS
    lib/
      anim.ts                    # eased, countUp, ticker, enterUp, pop, dashFlip, maskReveal
      camera.ts                  # rig(globalFrame) -> {scale,x,y,rotateY,blur}
      anim.check.ts              # throwaway assertion script (run with npx tsx)
    components/
      PhoneFrame.tsx             # device shell; exports SCREEN_W, SCREEN_H
      Caption.tsx                # per-beat lime kinetic caption
      EndCard.tsx
    screens/
      JoinCreate.tsx  Lobby.tsx  GroupChatCutaway.tsx
      SlipDetect.tsx  RoomHome.tsx  RoomSettled.tsx
    beats/
      B1Create.tsx  B2Share.tsx  B3Join.tsx  B4Slips.tsx  B5Live.tsx  B6Settle.tsx  B7End.tsx
  public/
    track.mp3                    # committed silence placeholder
    README.md
```

---

### Task 1: Scaffold project + theme + Root skeleton

**Files:**
- Delete: `banker-promo/node_modules/` (stray, pre-existing)
- Create (via scaffold): whole `banker-promo/` tree
- Create: `banker-promo/src/theme.ts`
- Replace: `banker-promo/src/Root.tsx`
- Replace: `banker-promo/src/BankerPromo.tsx` (temporary body)
- Create: `banker-promo/public/README.md`
- Create: `banker-promo/public/track.mp3` (silence)

**Interfaces:**
- Produces: `theme.ts` exports `C` (colour record), `SF` (string), `EASE` (`readonly [number,number,number,number]`), `BEATS` (`readonly {id: string; start: number; end: number}[]`), `DURATION` (`number` = 930), `FPS` (`number` = 30).
- Produces: `<Composition id="BankerPromo">` registered with the constraint config.

- [ ] **Step 1: Wipe and scaffold**

```bash
cd /Users/tplow/Documents/theBanker
rm -rf banker-promo
npx create-video@latest --yes --blank --no-tailwind banker-promo
cd banker-promo
npm i @remotion/google-fonts @remotion/media
```

- [ ] **Step 2: Write `src/theme.ts`**

```ts
import { loadFont } from "@remotion/google-fonts/SpaceGrotesk";

const { fontFamily } = loadFont();

export const SF = `${fontFamily}, system-ui, sans-serif`;

export const C = {
  bg: "#131313",
  surface: "#1e1e1e",
  surface2: "#2a2a2a",
  card: "#0e0e0e",
  border: "#2a2a2a",
  borderAccent: "#444933",
  lime: "#c3f400",
  limeDark: "#556d00",
  limeDarker: "#263500",
  limeOutline: "#8e9379",
  white: "#ffffff",
  text: "#e5e2e1",
  muted: "#c8c6c5",
  mutedAlt: "#d4c9ac",
  placeholder: "#656464",
  red: "#ffb4ab",
  redDark: "#2a1515",
  successDark: "#0f1a00",
} as const;

export const EASE = [0.16, 1, 0.3, 1] as const;

export const BEATS = [
  { id: "B1Create", start: 0, end: 105 },
  { id: "B2Share", start: 105, end: 210 },
  { id: "B3Join", start: 210, end: 330 },
  { id: "B4Slips", start: 330, end: 450 },
  { id: "B5Live", start: 450, end: 720 },
  { id: "B6Settle", start: 720, end: 840 },
  { id: "B7End", start: 840, end: 930 },
] as const;

export type Beat = (typeof BEATS)[number];

export const DURATION = BEATS[BEATS.length - 1].end; // 930
export const FPS = 30;
```

- [ ] **Step 3: Write `src/BankerPromo.tsx` (temporary)**

```tsx
import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "./theme";

export const BankerPromo: React.FC = () => {
  return <AbsoluteFill style={{ backgroundColor: C.bg }} />;
};
```

- [ ] **Step 4: Write `src/Root.tsx`**

```tsx
import React from "react";
import { Composition } from "remotion";
import { BankerPromo } from "./BankerPromo";
import { DURATION, FPS } from "./theme";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BankerPromo"
        component={BankerPromo}
        durationInFrames={DURATION}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
```

- [ ] **Step 5: Write `public/README.md`**

```md
# Promo assets

`track.mp3` is a committed **silence placeholder** so the composition renders.
Replace it with the real music cut before final export. No voiceover, no SFX.
```

- [ ] **Step 6: Create the silence placeholder**

```bash
# 32s of silence, mp3, mono, quiet — needs ffmpeg (already used elsewhere in this repo)
ffmpeg -f lavfi -i anullsrc=r=44100:cl=mono -t 32 -q:a 9 -y public/track.mp3
```

- [ ] **Step 7: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t1.png --frame=0
```
Expected: `tsc` clean; `out/t1.png` is a solid `#131313` 1920×1080 frame.

- [ ] **Step 8: Commit**

```bash
git add -A ../banker-promo 2>/dev/null || true
cd /Users/tplow/Documents/theBanker
git add banker-promo -f
git commit -m "feat(promo): scaffold banker-promo Remotion project + theme"
```
Note: `banker-promo/` is gitignored — `-f` is intentional; the promo project is now tracked.

---

### Task 2: Animation helpers (`lib/anim.ts`) + assertions

**Files:**
- Create: `banker-promo/src/lib/anim.ts`
- Create: `banker-promo/src/lib/anim.check.ts`

**Interfaces:**
- Produces:
  - `eased(f: number, inR: [number, number], outR: [number, number]): number`
  - `countUp(f: number, from: number, to: number, startF: number, durF: number): number`
  - `ticker(f: number, from: number, to: number, startF: number, durF: number): number` (rounded)
  - `enterUp(f: number, startF: number, fps: number, distance?: number): { opacity: number; transform: string }`
  - `pop(f: number, startF: number, fps: number): number` (scale 0.6→1)
  - `dashFlip(f: number, flipF: number, fps: number): { progress: number; scaleY: number }`
  - `maskReveal(f: number, startF: number, perWord: number, i: number): number` (clip-inset right %, 100→0)

- [ ] **Step 1: Write `src/lib/anim.ts`**

```ts
import { interpolate, Easing, spring } from "remotion";
import { EASE } from "../theme";

const bez = Easing.bezier(EASE[0], EASE[1], EASE[2], EASE[3]);

const clampOpts = {
  easing: bez,
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

export const eased = (
  f: number,
  inR: [number, number],
  outR: [number, number],
): number => interpolate(f, inR, outR, clampOpts);

export const countUp = (
  f: number,
  from: number,
  to: number,
  startF: number,
  durF: number,
): number => eased(f, [startF, startF + durF], [from, to]);

export const ticker = (
  f: number,
  from: number,
  to: number,
  startF: number,
  durF: number,
): number => Math.round(countUp(f, from, to, startF, durF));

export const enterUp = (
  f: number,
  startF: number,
  fps: number,
  distance = 40,
): { opacity: number; transform: string } => {
  const p = spring({ frame: f - startF, fps, config: { damping: 200 } });
  return { opacity: p, transform: `translateY(${(1 - p) * distance}px)` };
};

export const pop = (f: number, startF: number, fps: number): number => {
  const p = spring({
    frame: f - startF,
    fps,
    config: { damping: 12, stiffness: 200, mass: 0.6 },
  });
  return interpolate(p, [0, 1], [0.6, 1]);
};

export const dashFlip = (
  f: number,
  flipF: number,
  fps: number,
): { progress: number; scaleY: number } => {
  const p = spring({
    frame: f - flipF,
    fps,
    config: { damping: 14, stiffness: 220 },
  });
  return {
    progress: interpolate(f, [flipF - 1, flipF], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    scaleY: 0.2 + 0.8 * p,
  };
};

export const maskReveal = (
  f: number,
  startF: number,
  perWord: number,
  i: number,
): number =>
  eased(
    f,
    [startF + i * perWord, startF + i * perWord + perWord],
    [100, 0],
  );
```

- [ ] **Step 2: Write `src/lib/anim.check.ts`**

```ts
import assert from "node:assert";
import { countUp, ticker, maskReveal } from "./anim";

// countUp clamps and eases between endpoints
assert.strictEqual(countUp(0, 0, 40, 10, 30), 0, "before start = from");
assert.strictEqual(countUp(200, 0, 40, 10, 30), 40, "after end = to");
assert.ok(countUp(25, 0, 40, 10, 30) > 0 && countUp(25, 0, 40, 10, 30) < 40, "mid = between");

// ticker rounds
assert.strictEqual(ticker(200, 0, 40, 10, 30), 40, "ticker end");
assert.strictEqual(Number.isInteger(ticker(25, 0, 40, 10, 30)), true, "ticker integer");

// maskReveal: word 0 done before word 3 starts
assert.strictEqual(maskReveal(4, 0, 4, 0), 0, "word0 revealed by f=4");
assert.strictEqual(maskReveal(4, 0, 4, 3), 100, "word3 still hidden at f=4");

console.log("anim.check.ts OK");
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx tsx src/lib/anim.check.ts
```
Expected: `tsc` clean; prints `anim.check.ts OK`.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/lib/anim.ts banker-promo/src/lib/anim.check.ts
git commit -m "feat(promo): animation helpers + assertions"
```

---

### Task 3: Camera rig (`lib/camera.ts`)

**Files:**
- Create: `banker-promo/src/lib/camera.ts`
- Modify: `banker-promo/src/lib/anim.check.ts` (append camera assertions)

**Interfaces:**
- Consumes: `eased` from `lib/anim.ts`; `BEATS`, `DURATION` from `theme.ts`.
- Produces: `type Rig = { scale: number; x: number; y: number; rotateY: number; blur: number }` and `rig(globalFrame: number): Rig`.

- [ ] **Step 1: Write `src/lib/camera.ts`**

```ts
import { eased } from "./anim";
import { DURATION } from "../theme";

export type Rig = {
  scale: number;
  x: number;
  y: number;
  rotateY: number;
  blur: number;
};

// Keyframe frames: each beat start, plus a virtual endpoint at DURATION.
const KF = [0, 105, 210, 330, 450, 720, 840, DURATION]; // length 8
const SCALE = [0.78, 0.82, 0.9, 0.95, 1.18, 1.0, 0.95, 0.95];
const X = [0, -40, -80, 80, 0, 0, 0, 0];
const Y = [20, 20, 0, 0, -10, 0, 0, 1200]; // Y=1200 at DURATION = phone slid off screen
const ROTY = [0, 0, 6, -6, 1, 0, 0, 0];

const track = (f: number, arr: number[]): number => {
  for (let i = 0; i < KF.length - 1; i++) {
    if (f < KF[i + 1]) return eased(f, [KF[i], KF[i + 1]], [arr[i], arr[i + 1]]);
  }
  return arr[arr.length - 1];
};

export const rig = (f: number): Rig => {
  const scale = track(f, SCALE);
  const dScale = Math.abs(scale - track(f - 1, SCALE));
  return {
    scale,
    x: track(f, X),
    y: track(f, Y),
    rotateY: track(f, ROTY),
    blur: eased(dScale, [0.004, 0.02], [0, 6]),
  };
};
```

- [ ] **Step 2: Append to `src/lib/anim.check.ts`**

```ts
import { rig } from "./camera";

assert.ok(Math.abs(rig(0).scale - 0.78) < 1e-6, "rig start scale 0.78");
assert.ok(Math.abs(rig(450).scale - 1.18) < 1e-6, "rig live scale 1.18");
assert.ok(rig(929).y > 900, "phone sliding off by end");
assert.ok(rig(450).blur >= 0 && rig(450).blur <= 6, "blur in range");

console.log("camera assertions OK");
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx tsx src/lib/anim.check.ts
```
Expected: prints both `anim.check.ts OK` and `camera assertions OK`.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/lib/camera.ts banker-promo/src/lib/anim.check.ts
git commit -m "feat(promo): push-through dolly camera rig"
```

---

### Task 4: `PhoneFrame` component

**Files:**
- Create: `banker-promo/src/components/PhoneFrame.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev/PhoneFrame` composition)

**Interfaces:**
- Produces: `SCREEN_W = 390`, `SCREEN_H = 844` (exported consts); `PhoneFrame: React.FC<{ children: React.ReactNode }>`.

- [ ] **Step 1: Write `src/components/PhoneFrame.tsx`**

```tsx
import React from "react";
import { C } from "../theme";

export const SCREEN_W = 390;
export const SCREEN_H = 844;
const BEZEL = 14;

export const PhoneFrame: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <div
      style={{
        position: "relative",
        width: SCREEN_W + BEZEL * 2,
        height: SCREEN_H + BEZEL * 2,
        background: "#000",
        borderRadius: 52,
        padding: BEZEL,
        boxSizing: "border-box",
        boxShadow: "0 40px 120px rgba(0,0,0,0.55)",
      }}
    >
      <div
        style={{
          position: "relative",
          width: SCREEN_W,
          height: SCREEN_H,
          borderRadius: 40,
          overflow: "hidden",
          background: C.bg,
        }}
      >
        {children}
        <div
          style={{
            position: "absolute",
            top: 10,
            left: "50%",
            transform: "translateX(-50%)",
            width: 120,
            height: 26,
            background: "#000",
            borderRadius: 16,
            zIndex: 50,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 8,
            left: "50%",
            transform: "translateX(-50%)",
            width: 120,
            height: 5,
            background: "rgba(255,255,255,0.5)",
            borderRadius: 3,
            zIndex: 50,
          }}
        />
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add a dev composition in `src/Root.tsx`**

Add above the `BankerPromo` composition, and add the imports:

```tsx
import { AbsoluteFill } from "remotion";
import { PhoneFrame } from "./components/PhoneFrame";
import { C } from "./theme";

const DevPhoneFrame: React.FC = () => (
  <AbsoluteFill
    style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}
  >
    <PhoneFrame>
      <AbsoluteFill style={{ background: "#203040" }} />
    </PhoneFrame>
  </AbsoluteFill>
);
```

and inside `<>`:

```tsx
      <Composition
        id="_dev-PhoneFrame"
        component={DevPhoneFrame}
        durationInFrames={30}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-PhoneFrame out/t4.png --frame=0
```
Expected: `out/t4.png` — a centred iPhone-style black shell on `#131313`, rounded corners, top notch pill, bottom home indicator, a blue-grey screen fill inside.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/components/PhoneFrame.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): PhoneFrame device shell"
```

---

### Task 5: `Caption` component

**Files:**
- Create: `banker-promo/src/components/Caption.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-Caption` composition)

**Interfaces:**
- Consumes: `maskReveal`, `eased` from `lib/anim.ts`; `C`, `SF` from `theme.ts`.
- Produces: `Caption: React.FC<{ text: string; startF: number; outF: number; align?: "left" | "right"; x?: number; y?: number }>`. `startF`/`outF` are LOCAL frames.

- [ ] **Step 1: Write `src/components/Caption.tsx`**

```tsx
import React from "react";
import { useCurrentFrame } from "remotion";
import { C, SF } from "../theme";
import { eased, maskReveal } from "../lib/anim";

export const Caption: React.FC<{
  text: string;
  startF: number;
  outF: number;
  align?: "left" | "right";
  x?: number;
  y?: number;
}> = ({ text, startF, outF, align = "left", x = 120, y = 812 }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const outOpacity = eased(f, [outF, outF + 12], [1, 0]);
  return (
    <div
      style={{
        position: "absolute",
        left: align === "left" ? x : undefined,
        right: align === "right" ? x : undefined,
        top: y,
        maxWidth: 780,
        opacity: outOpacity,
        fontFamily: SF,
        fontWeight: 700,
        fontSize: 64,
        lineHeight: 1.05,
        letterSpacing: "-1px",
        color: C.lime,
        textAlign: align,
      }}
    >
      {words.map((w, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            marginRight: 16,
            clipPath: `inset(0 ${maskReveal(f, startF, 4, i)}% 0 0)`,
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-Caption` to `src/Root.tsx`**

```tsx
import { Caption } from "./components/Caption";

const DevCaption: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg }}>
    <Caption text="Every leg. Live. Together." startF={4} outF={999} />
  </AbsoluteFill>
);
```

```tsx
      <Composition
        id="_dev-Caption"
        component={DevCaption}
        durationInFrames={60}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-Caption out/t5a.png --frame=2
npx remotion still _dev-Caption out/t5b.png --frame=30
```
Expected: `t5a` — first word or two partly wiped in, rest hidden. `t5b` — full line "Every leg. Live. Together." in lime, bottom-left.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/components/Caption.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): kinetic Caption component"
```

---

### Task 6: `screens/JoinCreate`

**Files:**
- Create: `banker-promo/src/screens/JoinCreate.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-JoinCreate`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`; `SCREEN_W`, `SCREEN_H` from `components/PhoneFrame.tsx`.
- Produces: `JoinCreate: React.FC<{ tapPhase: number }>` — `tapPhase` 0→1 drives the tap-ripple on the primary button.

- [ ] **Step 1: Write `src/screens/JoinCreate.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

const L: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      fontFamily: SF,
      fontWeight: 700,
      fontSize: 10,
      letterSpacing: 0.8,
      color: C.mutedAlt,
    }}
  >
    {children}
  </div>
);

export const JoinCreate: React.FC<{ tapPhase: number }> = ({ tapPhase }) => {
  const rippleScale = 0.3 + tapPhase * 2.4;
  const rippleOpacity = Math.max(0, 0.5 - tapPhase * 0.5);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.bg,
        padding: "48px 24px 32px",
        display: "flex",
        flexDirection: "column",
        gap: 24,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.lime, letterSpacing: 1 }}
      >
        THE BANKER
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <L>YOUR NAME</L>
        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: "12px 16px",
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 18,
            color: C.placeholder,
          }}
        >
          Tom
        </div>
      </div>

      <div
        style={{
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 4,
          padding: 24,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          alignItems: "center",
        }}
      >
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white }}>
          JOIN ROOM
        </div>
        <div
          style={{
            width: "100%",
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: "12px 14px",
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 44,
            color: C.lime,
            letterSpacing: 9,
            textAlign: "center",
          }}
        >
          123456
        </div>
        <div
          style={{
            width: "100%",
            background: C.surface2,
            borderRadius: 4,
            padding: "16px 0",
            textAlign: "center",
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: 0.8,
            color: C.mutedAlt,
          }}
        >
          ENTER LOBBY →
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ flex: 1, height: 1, background: C.border }} />
        <L>OR</L>
        <div style={{ flex: 1, height: 1, background: C.border }} />
      </div>

      {/* Primary CTA with tap-ripple */}
      <div style={{ position: "relative", overflow: "hidden" }}>
        <div
          style={{
            background: C.lime,
            border: `1px solid ${C.lime}`,
            borderRadius: 4,
            padding: "20px 18px",
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 14,
            letterSpacing: 0.8,
            color: C.limeDark,
          }}
        >
          BEGIN NEW SESSION
        </div>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 120,
            height: 120,
            marginLeft: -60,
            marginTop: -60,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.6)",
            transform: `scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-JoinCreate` to `src/Root.tsx`**

```tsx
import { JoinCreate } from "./screens/JoinCreate";
import { useCurrentFrame } from "remotion";

const DevJoinCreate: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}>
      <PhoneFrame>
        <JoinCreate tapPhase={Math.min(1, Math.max(0, (f - 8) / 12))} />
      </PhoneFrame>
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-JoinCreate"
        component={DevJoinCreate}
        durationInFrames={40}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-JoinCreate out/t6a.png --frame=0
npx remotion still _dev-JoinCreate out/t6b.png --frame=16
```
Expected: `t6a` — Join/Create screen, no ripple. `t6b` — a fading white ripple expanding over the lime "BEGIN NEW SESSION" button.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/JoinCreate.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): JoinCreate screen"
```

---

### Task 7: `screens/Lobby`

**Files:**
- Create: `banker-promo/src/screens/Lobby.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-Lobby`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`.
- Produces: `Lobby: React.FC<LobbyProps>` where
  ```ts
  type LobbyMember = { name: string; host: boolean; enter: number }; // enter 0→1
  type LobbyProps = {
    codeRevealChars: number; // 0..6
    members: LobbyMember[];
    pot: number;
    slipsIn: number;
    totalSeats: number;
    ready: boolean;
    codePulse: number;   // 0..1, one-shot glow on the code box
    sharePress: number;  // 0..1, press-state on the share button
  };
  ```

- [ ] **Step 1: Write `src/screens/Lobby.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

export type LobbyMember = { name: string; host: boolean; enter: number };
export type LobbyProps = {
  codeRevealChars: number;
  members: LobbyMember[];
  pot: number;
  slipsIn: number;
  totalSeats: number;
  ready: boolean;
  codePulse: number;
  sharePress: number;
};

const CODE = "483920";

const Cap: React.FC<{ children: React.ReactNode; center?: boolean }> = ({
  children,
  center,
}) => (
  <div
    style={{
      fontFamily: SF,
      fontWeight: 700,
      fontSize: 10,
      letterSpacing: 0.8,
      color: C.mutedAlt,
      textAlign: center ? "center" : "left",
    }}
  >
    {children}
  </div>
);

export const Lobby: React.FC<LobbyProps> = ({
  codeRevealChars,
  members,
  pot,
  slipsIn,
  totalSeats,
  ready,
  codePulse,
  sharePress,
}) => {
  const shownCode = CODE.slice(0, Math.round(codeRevealChars)).padEnd(6, "·");
  const ghostSeats = Math.max(0, Math.min(4, 5 - members.length));
  return (
    <div style={{ position: "absolute", inset: 0, background: C.bg, boxSizing: "border-box" }}>
      {/* header */}
      <div
        style={{
          height: 56,
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 18,
          color: C.white,
        }}
      >
        Friday Night Bank
      </div>

      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 12 }}>
        {/* session code card */}
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: "14px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <Cap center>SESSION CODE</Cap>
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              padding: "10px 12px",
              textAlign: "center",
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 44,
              letterSpacing: 8,
              color: C.lime,
              boxShadow: `0 0 ${codePulse * 36}px ${codePulse * 4}px rgba(195,244,0,0.45)`,
            }}
          >
            {shownCode}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <div
              style={{
                flex: 3,
                padding: "12px 0",
                border: `1px solid ${C.limeOutline}`,
                borderRadius: 4,
                textAlign: "center",
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: 0.8,
                color: C.white,
                background: `rgba(195,244,0,${sharePress * 0.12})`,
              }}
            >
              SHARE WITH SQUAD →
            </div>
            <div
              style={{
                flex: 1,
                padding: "12px 0",
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                textAlign: "center",
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: 0.8,
                color: C.mutedAlt,
              }}
            >
              COPY
            </div>
          </div>
        </div>

        {/* pot row */}
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: "14px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
          }}
        >
          <div>
            <Cap>POT</Cap>
            <div
              style={{
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 32,
                color: pot > 0 ? C.white : C.mutedAlt,
                letterSpacing: "-0.96px",
              }}
            >
              ${Math.round(pot)}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <Cap>SLIPS IN</Cap>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white }}>
              {Math.round(slipsIn)} / {totalSeats}
            </div>
          </div>
        </div>

        {/* members */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>
            LOBBY ({members.length}/12)
          </div>
          <div
            style={{
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 10,
              letterSpacing: 0.8,
              color: ready ? C.lime : C.mutedAlt,
            }}
          >
            {ready ? "READY" : "WAITING"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {members.map((m) => (
            <div
              key={m.name}
              style={{
                opacity: m.enter,
                transform: `scale(${0.9 + m.enter * 0.1})`,
                background: C.surface,
                border: `1px solid ${m.host ? C.borderAccent : C.border}`,
                borderRadius: 4,
                padding: "14px",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  background: C.surface2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 16,
                  color: C.mutedAlt,
                }}
              >
                {m.name[0].toUpperCase()}
              </div>
              <div
                style={{
                  flex: 1,
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 16,
                  color: C.white,
                }}
              >
                {m.name}
                {m.host ? " (YOU)" : ""}
              </div>
              <div
                style={{
                  background: m.host ? C.lime : C.surface2,
                  border: m.host ? "none" : `1px solid ${C.borderAccent}`,
                  borderRadius: 4,
                  padding: "4px 8px",
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: 0.8,
                  color: m.host ? C.limeDark : C.mutedAlt,
                }}
              >
                {m.host ? "HOST" : "PLAYER"}
              </div>
            </div>
          ))}

          {Array.from({ length: ghostSeats }).map((_, i) => (
            <div
              key={`ghost-${i}`}
              style={{
                border: `1px dashed ${C.borderAccent}`,
                borderRadius: 4,
                padding: "14px 14px 14px 20px",
                display: "flex",
                alignItems: "center",
                gap: 12,
                fontFamily: SF,
                fontSize: 14,
                color: C.mutedAlt,
                opacity: 0.8,
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  border: `1px dashed ${C.borderAccent}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                +
              </div>
              Open seat — waiting to join
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-Lobby` to `src/Root.tsx`**

```tsx
import { Lobby } from "./screens/Lobby";
import { spring } from "remotion";

const DevLobby: React.FC = () => {
  const f = useCurrentFrame();
  const enterAt = (start: number) =>
    spring({ frame: f - start, fps: FPS, config: { damping: 200 } });
  const members = [
    { name: "Tom", host: true, enter: 1 },
    { name: "Jordan", host: false, enter: enterAt(10) },
    { name: "Sam", host: false, enter: enterAt(24) },
    { name: "Alex", host: false, enter: enterAt(38) },
  ].filter((m) => m.enter > 0.01);
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}>
      <PhoneFrame>
        <Lobby
          codeRevealChars={6}
          members={members}
          pot={Math.min(40, (f / 60) * 40)}
          slipsIn={Math.min(4, 1 + f / 20)}
          totalSeats={4}
          ready={members.length >= 4}
          codePulse={0}
          sharePress={0}
        />
      </PhoneFrame>
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-Lobby"
        component={DevLobby}
        durationInFrames={70}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-Lobby out/t7a.png --frame=0
npx remotion still _dev-Lobby out/t7b.png --frame=60
```
Expected: `t7a` — lobby with just Tom (HOST), 4 ghost seats, POT $0, WAITING. `t7b` — Tom + Jordan + Sam + Alex, no ghost seats, POT near $40, SLIPS 4/4, READY in lime.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/Lobby.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): Lobby screen"
```

---

### Task 8: `screens/GroupChatCutaway`

**Files:**
- Create: `banker-promo/src/screens/GroupChatCutaway.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-GroupChat`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`.
- Produces: `GroupChatCutaway: React.FC<{ phase: number }>` — `phase` 0→1: 0–0.5 typing dots, 0.5–1 message bubble reveal. Renders full-frame (fills 1920×1080), NOT inside a `PhoneFrame`.

- [ ] **Step 1: Write `src/screens/GroupChatCutaway.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

export const GroupChatCutaway: React.FC<{ phase: number }> = ({ phase }) => {
  const typing = phase < 0.5;
  const reveal = Math.max(0, Math.min(1, (phase - 0.5) / 0.5));
  const dotAlpha = (i: number) =>
    typing ? 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(phase * 30 + i * 1.4)) : 0;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: SF,
      }}
    >
      <div style={{ width: 900 }}>
        <div
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: C.mutedAlt,
            letterSpacing: 0.8,
            marginBottom: 20,
          }}
        >
          THE LADS 💬
        </div>

        {typing ? (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: C.surface2,
                border: `1px solid ${C.borderAccent}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 22,
                color: C.mutedAlt,
              }}
            >
              T
            </div>
            <div
              style={{
                background: C.surface2,
                borderRadius: "20px 20px 20px 4px",
                padding: "20px 26px",
                display: "flex",
                gap: 10,
              }}
            >
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    background: C.mutedAlt,
                    opacity: dotAlpha(i),
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
              opacity: reveal,
              transform: `translateY(${(1 - reveal) * 20}px)`,
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: C.surface2,
                border: `1px solid ${C.borderAccent}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 22,
                color: C.mutedAlt,
              }}
            >
              T
            </div>
            <div
              style={{
                background: C.lime,
                borderRadius: "20px 20px 20px 4px",
                padding: "22px 28px",
                maxWidth: 620,
              }}
            >
              <div style={{ fontSize: 26, fontWeight: 700, color: C.limeDark }}>
                tom shared a room
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 44,
                  fontWeight: 700,
                  letterSpacing: 6,
                  color: C.limeDarker,
                }}
              >
                483920
              </div>
              <div style={{ marginTop: 8, fontSize: 22, color: C.limeDark }}>
                Tap to join →
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-GroupChat` to `src/Root.tsx`**

```tsx
import { GroupChatCutaway } from "./screens/GroupChatCutaway";

const DevGroupChat: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <GroupChatCutaway phase={Math.min(1, f / 60)} />
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-GroupChat"
        component={DevGroupChat}
        durationInFrames={70}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-GroupChat out/t8a.png --frame=10
npx remotion still _dev-GroupChat out/t8b.png --frame=60
```
Expected: `t8a` — "THE LADS" header, avatar + grey bubble with 3 typing dots. `t8b` — lime message bubble "tom shared a room / 483920 / Tap to join →".

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/GroupChatCutaway.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): GroupChatCutaway"
```

---

### Task 9: `screens/SlipDetect`

**Files:**
- Create: `banker-promo/src/screens/SlipDetect.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-SlipDetect`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`.
- Produces: `SlipDetect: React.FC<SlipDetectProps>` where
  ```ts
  type SlipDetectProps = {
    slipIn: number;        // 0→1 screenshot fly-in progress
    rowsResolved: number;  // 0..3
    gamesFound: number;    // 0..2 (rounded for display)
    matchedPills: number[]; // per-board pop progress 0..1, length 2
  };
  ```

- [ ] **Step 1: Write `src/screens/SlipDetect.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

export type SlipDetectProps = {
  slipIn: number;
  rowsResolved: number;
  gamesFound: number;
  matchedPills: number[];
};

const LEGS = ["Arsenal to win", "Over 2.5 goals", "Saka anytime scorer"];
const BOARDS = [
  { h: "ARS", a: "LIV", sub: "Premier League · Today 7:45 · 2 legs" },
  { h: "BAR", a: "RAY", sub: "La Liga · Today 8:00 · 1 leg" },
];

export const SlipDetect: React.FC<SlipDetectProps> = ({
  slipIn,
  rowsResolved,
  gamesFound,
  matchedPills,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.bg,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          height: 56,
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 16px",
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 18,
          color: C.white,
        }}
      >
        ← YOUR GAMES
      </div>

      <div style={{ padding: "22px 20px", display: "flex", flexDirection: "column", gap: 0 }}>
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, letterSpacing: "-0.7px", marginBottom: 16 }}>
          <span style={{ color: C.lime }}>{Math.round(gamesFound)} games</span>
          <span style={{ color: C.white }}> found</span>
        </div>

        {/* slip artifact — flies in from right */}
        <div
          style={{
            transform: `translateX(${(1 - slipIn) * 340}px)`,
            opacity: Math.min(1, slipIn * 1.4),
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            overflow: "hidden",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "12px 14px",
              borderBottom: `1px solid ${C.border}`,
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 13,
              color: C.white,
            }}
          >
            <span>3-leg parlay</span>
            <span style={{ fontSize: 18 }}>×2.4</span>
          </div>
          <div style={{ background: C.card, padding: "10px 14px" }}>
            {LEGS.map((leg, i) => {
              const resolved = i < rowsResolved;
              return (
                <div
                  key={leg}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "6px 0",
                    borderTop: i > 0 ? `1px solid ${C.border}` : "none",
                    fontFamily: SF,
                    fontSize: 12,
                  }}
                >
                  {resolved ? (
                    <>
                      <span style={{ color: C.text }}>○ {leg}</span>
                      <span style={{ color: C.mutedAlt }}>
                        {["1.85", "2.10", "2.75"][i]}
                      </span>
                    </>
                  ) : (
                    <span
                      style={{
                        display: "block",
                        width: "100%",
                        height: 12,
                        borderRadius: 2,
                        background: C.borderAccent,
                        opacity: 0.5,
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: 0.8, color: C.mutedAlt }}>
            GAMES
          </span>
          <div style={{ flex: 1, height: 1, background: C.border }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {BOARDS.map((b, i) => (
            <div
              key={b.h}
              style={{
                background: C.surface2,
                border: `1px solid ${C.borderAccent}`,
                borderRadius: 4,
                padding: "13px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 5,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white }}>
                  {b.h}
                </span>
                <span style={{ flex: 1, textAlign: "center", fontFamily: SF, fontWeight: 700, fontSize: 11, color: C.mutedAlt }}>
                  @
                </span>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white }}>
                  {b.a}
                </span>
                <span
                  style={{
                    transform: `scale(${0.6 + (matchedPills[i] ?? 0) * 0.4})`,
                    opacity: matchedPills[i] ?? 0,
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 9,
                    letterSpacing: 0.6,
                    color: C.lime,
                    background: C.limeDarker,
                    border: `1px solid ${C.limeDark}`,
                    borderRadius: 3,
                    padding: "3px 7px",
                  }}
                >
                  MATCHED
                </span>
              </div>
              <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>{b.sub}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-SlipDetect` to `src/Root.tsx`**

```tsx
import { SlipDetect } from "./screens/SlipDetect";

const DevSlipDetect: React.FC = () => {
  const f = useCurrentFrame();
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}>
      <PhoneFrame>
        <SlipDetect
          slipIn={clamp01((f - 6) / 24)}
          rowsResolved={clamp01((f - 30) / 42) * 3}
          gamesFound={clamp01((f - 30) / 42) * 2}
          matchedPills={[clamp01((f - 74) / 10), clamp01((f - 84) / 10)]}
        />
      </PhoneFrame>
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-SlipDetect"
        component={DevSlipDetect}
        durationInFrames={110}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-SlipDetect out/t9a.png --frame=6
npx remotion still _dev-SlipDetect out/t9b.png --frame=100
```
Expected: `t9a` — slip card mostly off the right edge, "0 games found", shimmer rows. `t9b` — slip card in place with 3 parsed legs, "2 games found", both boards showing green MATCHED pills.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/SlipDetect.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): SlipDetect screen"
```

---

### Task 10: `screens/RoomHome`

**Files:**
- Create: `banker-promo/src/screens/RoomHome.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-RoomHome`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`.
- Produces: `RoomHome: React.FC<RoomHomeProps>` where
  ```ts
  type DashState = "on" | "off" | "miss";
  type SlipRow = {
    name: string;
    dashes: DashState[];
    mult: string;
    busted: boolean;
    leader: boolean;
    dim: number;    // 0→1 opacity fade toward 0.6
    strike: number; // 0→1 strike-through draw across the name
  };
  type RoomHomeProps = {
    homeScore: number;
    awayScore: number;
    clock: string;
    borderFlash: number; // 0..1
    potPip: number;      // 0..1 pulse
    slips: SlipRow[];
  };
  ```

- [ ] **Step 1: Write `src/screens/RoomHome.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

type DashState = "on" | "off" | "miss";
export type SlipRow = {
  name: string;
  dashes: DashState[];
  mult: string;
  busted: boolean;
  leader: boolean;
  dim: number;
  strike: number;
};
export type RoomHomeProps = {
  homeScore: number;
  awayScore: number;
  clock: string;
  borderFlash: number;
  potPip: number;
  slips: SlipRow[];
};

const Dash: React.FC<{ s: DashState }> = ({ s }) => (
  <div
    style={{
      width: 20,
      height: s === "miss" ? 4 : 7,
      borderRadius: 2,
      background: s === "on" ? C.lime : s === "miss" ? C.red : "transparent",
      border: s === "off" ? `1px solid ${C.border}` : "none",
    }}
  />
);

const Pill: React.FC<{ text: string; bg: string; fg: string }> = ({ text, bg, fg }) => (
  <div
    style={{
      background: bg,
      borderRadius: 2,
      padding: "2px 6px",
      fontFamily: SF,
      fontWeight: 700,
      fontSize: 12,
      letterSpacing: 0.8,
      color: fg,
    }}
  >
    {text}
  </div>
);

export const RoomHome: React.FC<RoomHomeProps> = ({
  homeScore,
  awayScore,
  clock,
  borderFlash,
  potPip,
  slips,
}) => {
  return (
    <div style={{ position: "absolute", inset: 0, background: C.bg, boxSizing: "border-box" }}>
      {/* header */}
      <div
        style={{
          height: 60,
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          fontFamily: SF,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 10, letterSpacing: 0.8, color: C.red, border: `1px solid ${C.border}`, borderRadius: 4, padding: "8px 10px" }}>
          LEAVE
        </div>
        <div style={{ fontWeight: 700, fontSize: 18, color: C.white }}>ARS·LIV Bank</div>
        <div style={{ fontWeight: 700, fontSize: 10, letterSpacing: 0.8, color: C.mutedAlt, background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 4, padding: "8px 10px" }}>
          ↑ 483920
        </div>
      </div>

      {/* game card */}
      <div style={{ padding: "8px 24px 0" }}>
        <div
          style={{
            background: C.surface2,
            border: `1px solid ${borderFlash > 0.5 ? C.lime : C.borderAccent}`,
            borderRadius: 4,
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 4, alignItems: "center", background: C.card, border: `1px solid ${C.borderAccent}`, padding: "6px 8px" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.red }} />
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: 0.8, color: C.text }}>{clock}</span>
            </div>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: 0.8, color: C.mutedAlt }}>PREMIER LEAGUE</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white }}>ARS</div>
              <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Arsenal</div>
            </div>
            <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: "5px 16px", display: "flex", gap: 6 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>{Math.round(homeScore)}</span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.mutedAlt }}>-</span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>{Math.round(awayScore)}</span>
            </div>
            <div style={{ flex: 1, textAlign: "right" }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white }}>LIV</div>
              <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Liverpool</div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>2 legs riding · 1 hit</span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.lime }}>STATS →</span>
          </div>
        </div>
      </div>

      {/* dot pager */}
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 4, padding: "6px 0" }}>
        <div style={{ width: 18, height: 7, borderRadius: 4, background: C.lime }} />
        <div style={{ width: 7, height: 7, borderRadius: 4, background: C.borderAccent }} />
        <div
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            background: C.limeOutline,
            boxShadow: `0 0 ${potPip * 12}px ${potPip * 3}px rgba(195,244,0,0.5)`,
          }}
        />
      </div>

      {/* tab bar */}
      <div style={{ borderBottom: `1px solid ${C.border}`, padding: "12px 24px 8px" }}>
        <div style={{ display: "flex", background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: 4, gap: 4 }}>
          {["SLIPS", "STATS", "CHAT"].map((t, i) => (
            <div
              key={t}
              style={{
                flex: 1,
                textAlign: "center",
                padding: "8px 0",
                borderRadius: 4,
                background: i === 0 ? C.lime : "transparent",
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: 0.8,
                color: i === 0 ? C.limeDark : C.mutedAlt,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>

      {/* slips */}
      <div style={{ padding: "16px 24px", display: "flex", flexDirection: "column", gap: 8 }}>
        {slips.map((s) => (
          <div
            key={s.name}
            style={{
              opacity: 1 - s.dim * 0.4,
              background: C.surface2,
              border: `1px solid ${s.leader && !s.busted ? C.lime : C.borderAccent}`,
              borderRadius: 4,
              padding: 14,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ position: "relative", fontFamily: SF, fontWeight: 700, fontSize: 18, color: s.busted ? C.mutedAlt : C.white }}>
                {s.name}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: "50%",
                    height: 2,
                    width: `${s.strike * 100}%`,
                    background: C.mutedAlt,
                  }}
                />
              </div>
              {s.leader && !s.busted && <Pill text="LEADER" bg={C.lime} fg={C.limeDarker} />}
              {s.busted && <Pill text="BUSTED" bg={C.card} fg={C.red} />}
              <div style={{ flex: 1, display: "flex", gap: 4 }}>
                {s.dashes.map((d, i) => (
                  <Dash key={i} s={d} />
                ))}
              </div>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: s.busted ? C.red : s.leader ? C.lime : C.white }}>
                {s.mult}
              </div>
            </div>
            <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, padding: 8, display: "flex", flexDirection: "column", gap: 4 }}>
              {["Arsenal to win", "Over 2.5 goals", "Saka anytime scorer"].slice(0, s.dashes.length).map((leg, i) => (
                <div key={leg} style={{ display: "flex", justifyContent: "space-between", fontFamily: SF, fontSize: 12, color: C.text }}>
                  <span>○ {leg}</span>
                  <span style={{ fontWeight: 700, fontSize: 10, letterSpacing: 0.8, color: s.dashes[i] === "on" ? C.lime : s.dashes[i] === "miss" ? C.red : C.mutedAlt }}>
                    {s.dashes[i] === "on" ? "HIT" : s.dashes[i] === "miss" ? "MISS" : "OPEN"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-RoomHome` to `src/Root.tsx`**

```tsx
import { RoomHome } from "./screens/RoomHome";

const DevRoomHome: React.FC = () => {
  const f = useCurrentFrame();
  const c01 = (n: number) => Math.max(0, Math.min(1, n));
  const dash = (flipAt: number): "on" | "off" =>
    f >= flipAt ? "on" : "off";
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}>
      <PhoneFrame>
        <RoomHome
          homeScore={f > 40 ? 2 : 1}
          awayScore={1}
          clock={f > 40 ? "71'" : "67'"}
          borderFlash={c01(1 - (f - 40) / 8)}
          potPip={0.5 + 0.5 * Math.sin(f / 6)}
          slips={[
            {
              name: "Tom",
              dashes: [dash(20), dash(50), "off"],
              mult: "×2.4",
              busted: false,
              leader: f > 60,
              dim: 0,
              strike: 0,
            },
            {
              name: "Jordan",
              dashes: ["on", f > 80 ? "miss" : "off", "off"],
              mult: f > 80 ? "×0.00" : "×5.1",
              busted: f > 80,
              leader: false,
              dim: c01((f - 80) / 12),
              strike: c01((f - 82) / 14),
            },
          ]}
        />
      </PhoneFrame>
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-RoomHome"
        component={DevRoomHome}
        durationInFrames={120}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-RoomHome out/t10a.png --frame=10
npx remotion still _dev-RoomHome out/t10b.png --frame=110
```
Expected: `t10a` — RoomHome, score 1-1, both slips with outlined dashes, no pills. `t10b` — score 2-1, Tom has 2 lime dashes + LEADER pill, Jordan dimmed with a red dash, strike-through name, red BUSTED pill and ×0.00.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/RoomHome.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): RoomHome screen"
```

---

### Task 11: `screens/RoomSettled`

**Files:**
- Create: `banker-promo/src/screens/RoomSettled.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-RoomSettled`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`.
- Produces: `RoomSettled: React.FC<RoomSettledProps>` where
  ```ts
  type PayoutRow = { rank: number; name: string; amount: string; enter: number }; // enter 0→1
  type RoomSettledProps = {
    heroWipe: number;     // 0→1 clip-path wipe of the lime hero panel
    squadReturn: number;  // dollars, count-up value
    glow: number;         // 0..1 one-shot glow pulse on the hero
    roiShown: number;     // 0→1 fade of the ROI line
    mvpIn: number;        // 0→1 MVP card slide-in + burst
    rows: PayoutRow[];
  };
  ```

- [ ] **Step 1: Write `src/screens/RoomSettled.tsx`**

```tsx
import React from "react";
import { C, SF } from "../theme";

export type PayoutRow = { rank: number; name: string; amount: string; enter: number };
export type RoomSettledProps = {
  heroWipe: number;
  squadReturn: number;
  glow: number;
  roiShown: number;
  mvpIn: number;
  rows: PayoutRow[];
};

export const RoomSettled: React.FC<RoomSettledProps> = ({
  heroWipe,
  squadReturn,
  glow,
  roiShown,
  mvpIn,
  rows,
}) => {
  return (
    <div style={{ position: "absolute", inset: 0, background: C.bg, boxSizing: "border-box" }}>
      <div
        style={{
          height: 56,
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 18,
          color: C.white,
        }}
      >
        ARS·LIV Bank
      </div>

      <div style={{ padding: "16px 0", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.text }}>ROOM SETTLED</div>
        <div style={{ fontFamily: SF, fontSize: 16, color: C.mutedAlt, marginTop: 4 }}>
          Premier League · Arsenal vs Liverpool
        </div>
      </div>

      {/* hero panel — wipes up */}
      <div style={{ margin: "16px 24px 0" }}>
        <div
          style={{
            background: C.lime,
            borderRadius: 4,
            minHeight: 144,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 0",
            clipPath: `inset(${(1 - heroWipe) * 100}% 0 0 0)`,
            boxShadow: `0 0 ${glow * 40}px ${glow * 6}px rgba(195,244,0,0.5)`,
          }}
        >
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: 0.8, color: C.limeDark }}>
            TOTAL SQUAD RETURN
          </div>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 48, color: C.limeDark }}>
            +${squadReturn.toFixed(2)}
          </div>
          <div style={{ fontFamily: SF, fontSize: 14, color: C.limeDark, opacity: roiShown }}>
            ↗ +214% ROI
          </div>
        </div>
      </div>

      {/* MVP card — slides in */}
      <div style={{ margin: "16px 24px 0" }}>
        <div
          style={{
            opacity: mvpIn,
            transform: `translateY(${(1 - mvpIn) * 20}px)`,
            background: C.limeDarker,
            border: `1px solid ${C.limeDark}`,
            borderRadius: 4,
            padding: 16,
            display: "flex",
            gap: 16,
            alignItems: "center",
          }}
        >
          <div style={{ background: C.card, border: `1px solid ${C.lime}`, borderRadius: 4, padding: 8, fontSize: 24 }}>
            🏆
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: 0.8, color: C.lime }}>
              SESSION MVP
            </div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.text }}>Tom</div>
            <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>×2.4 · 3-leg parlay</div>
          </div>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.lime }}>+$54.00</div>
        </div>
      </div>

      {/* payout rows */}
      <div style={{ margin: "24px 24px 0", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white }}>PAYOUT</div>
        {rows.map((r) => (
          <div
            key={r.name}
            style={{
              opacity: r.enter,
              transform: `translateY(${(1 - r.enter) * 16}px)`,
              background: C.surface2,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 4,
              padding: 16,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 40, height: 40, background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>
                {r.rank}
              </div>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white }}>{r.name}</div>
            </div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: r.amount.startsWith("+") ? C.lime : C.red }}>
              {r.amount}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add `_dev-RoomSettled` to `src/Root.tsx`**

```tsx
import { RoomSettled } from "./screens/RoomSettled";

const DevRoomSettled: React.FC = () => {
  const f = useCurrentFrame();
  const c01 = (n: number) => Math.max(0, Math.min(1, n));
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center" }}>
      <PhoneFrame>
        <RoomSettled
          heroWipe={c01(f / 20)}
          squadReturn={c01((f - 10) / 40) * 128.5}
          glow={c01(1 - (f - 45) / 15)}
          roiShown={c01((f - 40) / 15)}
          mvpIn={c01((f - 55) / 18)}
          rows={[
            { rank: 1, name: "Tom", amount: "+$54.00", enter: c01((f - 70) / 12) },
            { rank: 2, name: "Jordan", amount: "−$15.00", enter: c01((f - 82) / 12) },
          ]}
        />
      </PhoneFrame>
    </AbsoluteFill>
  );
};
```

```tsx
      <Composition
        id="_dev-RoomSettled"
        component={DevRoomSettled}
        durationInFrames={110}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-RoomSettled out/t11a.png --frame=4
npx remotion still _dev-RoomSettled out/t11b.png --frame=100
```
Expected: `t11a` — hero panel partly wiped, low return value, no MVP/rows. `t11b` — full lime hero "+$128.50" + ROI, MVP card in, two payout rows.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/screens/RoomSettled.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): RoomSettled screen"
```

---

### Task 12: `EndCard` component

**Files:**
- Create: `banker-promo/src/components/EndCard.tsx`
- Modify: `banker-promo/src/Root.tsx` (add `_dev-EndCard`)

**Interfaces:**
- Consumes: `C`, `SF` from `theme.ts`; `maskReveal`, `eased` from `lib/anim.ts`.
- Produces: `EndCard: React.FC` — reads `useCurrentFrame()` directly (local frame within the B7 sequence).

- [ ] **Step 1: Write `src/components/EndCard.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, SF } from "../theme";
import { eased, maskReveal } from "../lib/anim";

export const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const wordmark = "THE BANKER".split(" ");
  const taglineOpacity = eased(f, [20, 34], [0, 1]);
  const ctaP = eased(f, [34, 48], [0, 1]);
  return (
    <AbsoluteFill
      style={{
        background: C.bg,
        alignItems: "center",
        justifyContent: "center",
        fontFamily: SF,
        flexDirection: "column",
        gap: 28,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 140, letterSpacing: "-4px", color: C.lime }}>
        {wordmark.map((w, i) => (
          <span
            key={i}
            style={{
              display: "inline-block",
              marginRight: 40,
              clipPath: `inset(0 ${maskReveal(f, 0, 8, i)}% 0 0)`,
            }}
          >
            {w}
          </span>
        ))}
      </div>
      <div style={{ fontWeight: 700, fontSize: 42, color: C.text, opacity: taglineOpacity }}>
        Your bets. Live. Together.
      </div>
      <div
        style={{
          opacity: ctaP,
          transform: `translateY(${(1 - ctaP) * 16}px)`,
          background: C.lime,
          borderRadius: 6,
          padding: "22px 48px",
          fontWeight: 700,
          fontSize: 28,
          letterSpacing: 0.8,
          color: C.limeDark,
        }}
      >
        Begin New Session
      </div>
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Add `_dev-EndCard` to `src/Root.tsx`**

```tsx
import { EndCard } from "./components/EndCard";
```

```tsx
      <Composition
        id="_dev-EndCard"
        component={EndCard}
        durationInFrames={90}
        fps={FPS}
        width={1920}
        height={1080}
      />
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit
npx remotion still _dev-EndCard out/t12a.png --frame=6
npx remotion still _dev-EndCard out/t12b.png --frame=60
```
Expected: `t12a` — "THE" wiping in, rest hidden, no tagline/CTA. `t12b` — full "THE BANKER" lime wordmark, "Your bets. Live. Together." beneath, lime "Begin New Session" pill.

- [ ] **Step 4: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/components/EndCard.tsx banker-promo/src/Root.tsx
git commit -m "feat(promo): EndCard"
```

---

### Task 13: `BankerPromo` shell + beat wiring contract

**Files:**
- Replace: `banker-promo/src/BankerPromo.tsx`
- Create: `banker-promo/src/beats/B1Create.tsx` (only B1 for this task; B2–B7 are stubs that render their screen statically so the composition compiles and renders end-to-end)
- Create stub files: `banker-promo/src/beats/B2Share.tsx` … `B7End.tsx`

**Interfaces:**
- Consumes: `BEATS`, `DURATION`, `C`, `SF` from `theme.ts`; `rig` from `lib/camera.ts`; `PhoneFrame` from `components/PhoneFrame.tsx`; `Caption` from `components/Caption.tsx`; all `screens/*` and `EndCard`.
- Produces: `type BeatProps = { beat: Beat; seqFrom: number }` (from `theme.ts` `Beat`). Every `beats/BnX.tsx` default-exports nothing; each exports a named `React.FC<BeatProps>` matching its filename (`B1Create`, `B2Share`, …). Each computes `const gf = useCurrentFrame() + seqFrom` and `const lf = gf - beat.start`.
- Produces: a `Stage` helper (in `BankerPromo.tsx`, exported) that wraps a screen in the camera-transformed phone:
  ```ts
  const Stage: React.FC<{ gf: number; children: React.ReactNode }>
  ```

- [ ] **Step 1: Write `src/BankerPromo.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { BEATS, DURATION, C, type Beat } from "./theme";
import { rig } from "./lib/camera";
import { PhoneFrame } from "./components/PhoneFrame";

import { B1Create } from "./beats/B1Create";
import { B2Share } from "./beats/B2Share";
import { B3Join } from "./beats/B3Join";
import { B4Slips } from "./beats/B4Slips";
import { B5Live } from "./beats/B5Live";
import { B6Settle } from "./beats/B6Settle";
import { B7End } from "./beats/B7End";

export type BeatProps = { beat: Beat; seqFrom: number };

const MAP: Record<string, React.FC<BeatProps>> = {
  B1Create,
  B2Share,
  B3Join,
  B4Slips,
  B5Live,
  B6Settle,
  B7End,
};

export const Stage: React.FC<{ gf: number; children: React.ReactNode }> = ({
  gf,
  children,
}) => {
  const cam = rig(gf);
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) perspective(1200px) translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale}) rotateY(${cam.rotateY}deg)`,
        filter: cam.blur > 0.15 ? `blur(${cam.blur}px)` : undefined,
      }}
    >
      <PhoneFrame>{children}</PhoneFrame>
    </div>
  );
};

export const BankerPromo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Audio
        src={staticFile("track.mp3")}
        volume={(f) => (f > DURATION - 20 ? Math.max(0, (DURATION - f) / 20) : 1)}
      />
      {BEATS.map((b) => {
        const seqFrom = Math.max(0, b.start - 10);
        const seqEnd = Math.min(DURATION, b.end + 10);
        const Comp = MAP[b.id];
        return (
          <Sequence
            key={b.id}
            from={seqFrom}
            durationInFrames={seqEnd - seqFrom}
          >
            <Comp beat={b} seqFrom={seqFrom} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Write `src/beats/B1Create.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { Caption } from "../components/Caption";
import { JoinCreate } from "../screens/JoinCreate";
import { Lobby } from "../screens/Lobby";
import { spring } from "remotion";
import { FPS } from "../theme";

export const B1Create: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start; // nominal-local frame
  const c01 = (n: number) => Math.max(0, Math.min(1, n));

  const showLobby = lf >= 24;
  const codeChars = c01((lf - 30) / 36) * 6;
  const codePulse = c01(1 - Math.abs(lf - 70) / 8);

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        {showLobby ? (
          <Lobby
            codeRevealChars={codeChars}
            members={[{ name: "Tom", host: true, enter: 1 }]}
            pot={0}
            slipsIn={1}
            totalSeats={4}
            ready={false}
            codePulse={codePulse}
            sharePress={0}
          />
        ) : (
          <JoinCreate tapPhase={c01((lf - 8) / 12)} />
        )}
      </Stage>
      <Caption text="One tap. One code." startF={6} outF={92} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 3: Write B2–B7 stubs**

Each stub renders its primary screen statically so the full composition compiles and renders. Replace with real choreography in Tasks 14–19.

`src/beats/B2Share.tsx`:

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { Lobby } from "../screens/Lobby";
import { Caption } from "../components/Caption";

export const B2Share: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <Lobby
          codeRevealChars={6}
          members={[{ name: "Tom", host: true, enter: 1 }]}
          pot={0}
          slipsIn={1}
          totalSeats={4}
          ready={false}
          codePulse={0}
          sharePress={0}
        />
      </Stage>
      <Caption text="Drop it in the chat." startF={6} outF={92} />
    </AbsoluteFill>
  );
};
```

`src/beats/B3Join.tsx`:

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { Lobby } from "../screens/Lobby";
import { Caption } from "../components/Caption";

export const B3Join: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <Lobby
          codeRevealChars={6}
          members={[
            { name: "Tom", host: true, enter: 1 },
            { name: "Jordan", host: false, enter: 1 },
            { name: "Sam", host: false, enter: 1 },
            { name: "Alex", host: false, enter: 1 },
          ]}
          pot={40}
          slipsIn={4}
          totalSeats={4}
          ready
          codePulse={0}
          sharePress={0}
        />
      </Stage>
      <Caption text="Your squad piles in." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

`src/beats/B4Slips.tsx`:

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { SlipDetect } from "../screens/SlipDetect";
import { Caption } from "../components/Caption";

export const B4Slips: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <SlipDetect slipIn={1} rowsResolved={3} gamesFound={2} matchedPills={[1, 1]} />
      </Stage>
      <Caption text="Photo in. Legs out." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

`src/beats/B5Live.tsx`:

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { RoomHome } from "../screens/RoomHome";
import { Caption } from "../components/Caption";

export const B5Live: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <RoomHome
          homeScore={2}
          awayScore={1}
          clock="71'"
          borderFlash={0}
          potPip={0}
          slips={[
            { name: "Tom", dashes: ["on", "on", "off"], mult: "×2.4", busted: false, leader: true, dim: 0, strike: 0 },
            { name: "Jordan", dashes: ["on", "miss", "off"], mult: "×0.00", busted: true, leader: false, dim: 1, strike: 1 },
          ]}
        />
      </Stage>
      <Caption text="Every leg. Live. Together." startF={10} outF={250} />
    </AbsoluteFill>
  );
};
```

`src/beats/B6Settle.tsx`:

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { RoomSettled } from "../screens/RoomSettled";
import { Caption } from "../components/Caption";

export const B6Settle: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <RoomSettled
          heroWipe={1}
          squadReturn={128.5}
          glow={0}
          roiShown={1}
          mvpIn={1}
          rows={[
            { rank: 1, name: "Tom", amount: "+$54.00", enter: 1 },
            { rank: 2, name: "Jordan", amount: "−$15.00", enter: 1 },
          ]}
        />
      </Stage>
      <Caption text="Then you see who actually won." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

`src/beats/B7End.tsx`:

```tsx
import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../theme";
import { type BeatProps } from "../BankerPromo";
import { EndCard } from "../components/EndCard";

export const B7End: React.FC<BeatProps> = () => {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <EndCard />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 4: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t13a.png --frame=50
npx remotion still BankerPromo out/t13b.png --frame=500
npx remotion still BankerPromo out/t13c.png --frame=900
npx remotion render BankerPromo out/t13.mp4
```
Expected: `tsc` clean. `t13a` — lobby in a small phone, code partly typed, caption "One tap. One code." `t13b` — RoomHome in a large near-head-on phone, caption "Every leg. Live. Together." `t13c` — end card. `t13.mp4` renders start to finish with no errors.

- [ ] **Step 5: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/BankerPromo.tsx banker-promo/src/beats
git commit -m "feat(promo): BankerPromo shell + Stage + beat stubs (end-to-end render)"
```

---

### Task 14: B1Create + B2Share choreography

**Files:**
- Modify: `banker-promo/src/beats/B1Create.tsx` (already real from Task 13 — verify only, tweak if the render revealed timing issues)
- Replace: `banker-promo/src/beats/B2Share.tsx`

**Interfaces:**
- Consumes: `Stage`, `BeatProps` from `BankerPromo.tsx`; `Lobby` from `screens/Lobby.tsx`; `GroupChatCutaway` from `screens/GroupChatCutaway.tsx`; `Caption`; `eased`, `pop` from `lib/anim.ts`; `FPS` from `theme.ts`.

- [ ] **Step 1: Replace `src/beats/B2Share.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { Lobby } from "../screens/Lobby";
import { GroupChatCutaway } from "../screens/GroupChatCutaway";
import { Caption } from "../components/Caption";
import { eased } from "../lib/anim";

// B2 nominal 105–210. lf 0..105.
// lf 0–30: lobby, share press + chip fly-off.
// lf 30–105: full-frame group-chat cutaway.
export const B2Share: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start;
  const c01 = (n: number) => Math.max(0, Math.min(1, n));

  const sharePress = c01(1 - Math.abs(lf - 8) / 6);
  const chipT = c01((lf - 10) / 18); // 0→1 fly-off
  const inCutaway = lf >= 30;
  const cutPhase = c01((lf - 34) / 61);

  if (inCutaway) {
    return (
      <AbsoluteFill style={{ background: C.bg }}>
        <GroupChatCutaway phase={cutPhase} />
        <Caption text="Drop it in the chat." startF={6} outF={92} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <Lobby
          codeRevealChars={6}
          members={[{ name: "Tom", host: true, enter: 1 }]}
          pot={0}
          slipsIn={1}
          totalSeats={4}
          ready={false}
          codePulse={0}
          sharePress={sharePress}
        />
      </Stage>
      {/* link chip flying up out of frame */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: `${52 - chipT * 60}%`,
          transform: "translateX(-50%)",
          opacity: eased(chipT, [0.6, 1], [1, 0]),
          background: C.lime,
          color: C.limeDark,
          borderRadius: 8,
          padding: "14px 22px",
          fontFamily: "inherit",
          fontWeight: 700,
          fontSize: 28,
          letterSpacing: 4,
        }}
      >
        483920
      </div>
      <Caption text="Drop it in the chat." startF={6} outF={92} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t14a.png --frame=60   # B1: code typing
npx remotion still BankerPromo out/t14b.png --frame=120  # B2: chip fly-off
npx remotion still BankerPromo out/t14c.png --frame=170  # B2: chat cutaway bubble
```
Expected: `t14a` — lobby, code `4839··` mid-type. `t14b` — lobby with a lime `483920` chip rising toward the top edge, share button pressed. `t14c` — full-frame group-chat lime bubble "tom shared a room / 483920".

- [ ] **Step 3: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/beats/B1Create.tsx banker-promo/src/beats/B2Share.tsx
git commit -m "feat(promo): B1 + B2 choreography (create, share, chat cutaway)"
```

---

### Task 15: B3Join choreography

**Files:**
- Replace: `banker-promo/src/beats/B3Join.tsx`

**Interfaces:**
- Consumes: `Stage`, `BeatProps`; `Lobby`, `LobbyMember` type from `screens/Lobby.tsx`; `Caption`; `spring` from remotion; `FPS`, `countUp` helpers.

- [ ] **Step 1: Replace `src/beats/B3Join.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame, spring } from "remotion";
import { C, FPS } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { Lobby, type LobbyMember } from "../screens/Lobby";
import { Caption } from "../components/Caption";
import { countUp } from "../lib/anim";

// B3 nominal 210–330. lf 0..120. Jordan @14, Sam @28, Alex @42.
export const B3Join: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start;

  const enterAt = (start: number) =>
    lf < start
      ? 0
      : spring({ frame: lf - start, fps: FPS, config: { damping: 200 } });

  const all: LobbyMember[] = [
    { name: "Tom", host: true, enter: 1 },
    { name: "Jordan", host: false, enter: enterAt(14) },
    { name: "Sam", host: false, enter: enterAt(28) },
    { name: "Alex", host: false, enter: enterAt(42) },
  ];
  const members = all.filter((m) => m.enter > 0.01);
  const joined = members.length;

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <Lobby
          codeRevealChars={6}
          members={members}
          pot={countUp(lf, 0, 40, 14, 44)}
          slipsIn={countUp(lf, 1, 4, 14, 44)}
          totalSeats={4}
          ready={joined >= 4}
          codePulse={0}
          sharePress={0}
        />
      </Stage>
      <Caption text="Your squad piles in." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t15a.png --frame=215
npx remotion still BankerPromo out/t15b.png --frame=320
```
Expected: `t15a` — lobby, just Tom + ghost seats, POT ~$0, WAITING. `t15b` — Tom+Jordan+Sam+Alex, POT ~$40, SLIPS 4/4, READY.

- [ ] **Step 3: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/beats/B3Join.tsx
git commit -m "feat(promo): B3 squad-joins choreography"
```

---

### Task 16: B4Slips choreography

**Files:**
- Replace: `banker-promo/src/beats/B4Slips.tsx`

**Interfaces:**
- Consumes: `Stage`, `BeatProps`; `SlipDetect` from `screens/SlipDetect.tsx`; `Caption`; `eased` from `lib/anim.ts`.

- [ ] **Step 1: Replace `src/beats/B4Slips.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { SlipDetect } from "../screens/SlipDetect";
import { Caption } from "../components/Caption";
import { eased } from "../lib/anim";

// B4 nominal 330–450. lf 0..120.
export const B4Slips: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start;
  const c01 = (n: number) => Math.max(0, Math.min(1, n));

  const slipIn = eased(lf, [6, 30], [0, 1]);
  const resolveP = c01((lf - 30) / 42);

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <SlipDetect
          slipIn={slipIn}
          rowsResolved={resolveP * 3}
          gamesFound={resolveP * 2}
          matchedPills={[c01((lf - 74) / 10), c01((lf - 84) / 10)]}
        />
      </Stage>
      <Caption text="Photo in. Legs out." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t16a.png --frame=338
npx remotion still BankerPromo out/t16b.png --frame=440
```
Expected: `t16a` — slip card entering from the right, "0 games found", shimmer rows. `t16b` — slip parsed (3 legs), "2 games found", both MATCHED pills popped.

- [ ] **Step 3: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/beats/B4Slips.tsx
git commit -m "feat(promo): B4 slips-land choreography"
```

---

### Task 17: B5Live choreography (hero)

**Files:**
- Replace: `banker-promo/src/beats/B5Live.tsx`

**Interfaces:**
- Consumes: `Stage`, `BeatProps`; `RoomHome`, `SlipRow` type from `screens/RoomHome.tsx`; `Caption`; `eased` from `lib/anim.ts`.

- [ ] **Step 1: Replace `src/beats/B5Live.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { RoomHome, type SlipRow } from "../screens/RoomHome";
import { Caption } from "../components/Caption";
import { eased } from "../lib/anim";

// B5 nominal 450–720. lf 0..270.
// lf 20   : score 1-1 -> 2-1 + border flash
// lf 30/55/-: Tom dashes flip lime (2 of 3), LEADER pill @70
// lf 120  : Jordan dash 2 -> miss, row dims, strike, BUSTED
export const B5Live: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start;
  const c01 = (n: number) => Math.max(0, Math.min(1, n));

  const scored = lf >= 20;
  const borderFlash = c01(1 - (lf - 20) / 8);

  const tomDash: SlipRow["dashes"] = [
    lf >= 30 ? "on" : "off",
    lf >= 58 ? "on" : "off",
    "off",
  ];
  const jordanBusted = lf >= 120;
  const jordanDash: SlipRow["dashes"] = [
    "on",
    jordanBusted ? "miss" : "off",
    "off",
  ];

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <RoomHome
          homeScore={scored ? 2 : 1}
          awayScore={1}
          clock={scored ? "71'" : "67'"}
          borderFlash={borderFlash}
          potPip={0.5 + 0.5 * Math.sin(lf / 6)}
          slips={[
            {
              name: "Tom",
              dashes: tomDash,
              mult: "×2.4",
              busted: false,
              leader: lf >= 70,
              dim: 0,
              strike: 0,
            },
            {
              name: "Jordan",
              dashes: jordanDash,
              mult: jordanBusted ? "×0.00" : "×5.1",
              busted: jordanBusted,
              leader: false,
              dim: c01((lf - 120) / 12),
              strike: c01((lf - 122) / 16),
            },
          ]}
        />
      </Stage>
      <Caption text="Every leg. Live. Together." startF={10} outF={252} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t17a.png --frame=455  # pre-goal
npx remotion still BankerPromo out/t17b.png --frame=530  # Tom leading, dashes lime
npx remotion still BankerPromo out/t17c.png --frame=600  # Jordan busted
```
Expected: `t17a` — near-head-on large phone, score 1-1, outlined dashes. `t17b` — score 2-1, Tom two lime dashes + LEADER pill. `t17c` — Jordan slip dimmed, red dash, strike-through, BUSTED pill, ×0.00.

- [ ] **Step 3: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/beats/B5Live.tsx
git commit -m "feat(promo): B5 live hero choreography"
```

---

### Task 18: B6Settle + B7End choreography

**Files:**
- Replace: `banker-promo/src/beats/B6Settle.tsx`
- Modify: `banker-promo/src/beats/B7End.tsx` (drop the Stage; EndCard is already frame-driven — verify only)

**Interfaces:**
- Consumes: `Stage`, `BeatProps`; `RoomSettled`, `PayoutRow` type from `screens/RoomSettled.tsx`; `Caption`; `eased` from `lib/anim.ts`.

- [ ] **Step 1: Replace `src/beats/B6Settle.tsx`**

```tsx
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Stage, type BeatProps } from "../BankerPromo";
import { RoomSettled } from "../screens/RoomSettled";
import { Caption } from "../components/Caption";
import { eased } from "../lib/anim";

// B6 nominal 720–840. lf 0..120.
export const B6Settle: React.FC<BeatProps> = ({ beat, seqFrom }) => {
  const gf = useCurrentFrame() + seqFrom;
  const lf = gf - beat.start;
  const c01 = (n: number) => Math.max(0, Math.min(1, n));

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Stage gf={gf}>
        <RoomSettled
          heroWipe={eased(lf, [0, 18], [0, 1])}
          squadReturn={eased(lf, [10, 52], [0, 128.5])}
          glow={c01(1 - Math.abs(lf - 52) / 14)}
          roiShown={c01((lf - 46) / 14)}
          mvpIn={c01((lf - 58) / 18)}
          rows={[
            { rank: 1, name: "Tom", amount: "+$54.00", enter: c01((lf - 74) / 12) },
            { rank: 2, name: "Jordan", amount: "−$15.00", enter: c01((lf - 86) / 12) },
          ]}
        />
      </Stage>
      <Caption text="Then you see who actually won." startF={6} outF={108} />
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit
npx remotion still BankerPromo out/t18a.png --frame=740
npx remotion still BankerPromo out/t18b.png --frame=830
npx remotion still BankerPromo out/t18c.png --frame=870  # B7 wordmark
npx remotion still BankerPromo out/t18d.png --frame=920  # B7 full end card
```
Expected: `t18a` — hero panel wiping up, low return, phone pulling back. `t18b` — full "+$128.50", ROI, MVP card, 2 payout rows. `t18c` — "THE BANKER" wiping in on full-bleed charcoal (no phone). `t18d` — full wordmark + "Your bets. Live. Together." + "Begin New Session" pill.

- [ ] **Step 3: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/beats/B6Settle.tsx banker-promo/src/beats/B7End.tsx
git commit -m "feat(promo): B6 settle + B7 end card choreography"
```

---

### Task 19: Full render pass, dev-composition cleanup, final commit

**Files:**
- Modify: `banker-promo/src/Root.tsx` (remove all `_dev-*` compositions + their component defs + now-unused imports)
- Create: `banker-promo/out/.gitignore` (ignore renders)

**Interfaces:**
- Produces: `Root.tsx` registering exactly one `<Composition id="BankerPromo">`.

- [ ] **Step 1: Full-timeline still sweep**

```bash
cd /Users/tplow/Documents/theBanker/banker-promo
for F in 20 60 100 130 170 200 250 300 380 430 470 540 610 690 760 830 870 915; do
  npx remotion still BankerPromo "out/sweep-$F.png" --frame=$F
done
```
Reviewer opens each PNG. Check per frame: correct screen for that beat, caption legible and not clipped by the frame edge, phone fully inside 1920×1080 (not cropped) except B7 where it has slid off, no overlapping elements, brand colours correct, dashes/counters/scores at the state the beat's comments specify. Note any timing that reads wrong; fix in the relevant beat file and re-sweep before proceeding.

- [ ] **Step 2: Full video render**

```bash
npx remotion render BankerPromo out/banker-promo.mp4
```
Expected: completes with no errors; `out/banker-promo.mp4` is ~31s, 1920×1080, 30fps.

- [ ] **Step 3: Manual scrub**

```bash
npm run dev
```
Scrub the whole `BankerPromo` timeline in Studio. Confirm the dolly flows through cuts without snapping, captions enter/exit cleanly, no black flashes at beat boundaries.

- [ ] **Step 4: Remove dev compositions**

Edit `src/Root.tsx` down to:

```tsx
import React from "react";
import { Composition } from "remotion";
import { BankerPromo } from "./BankerPromo";
import { DURATION, FPS } from "./theme";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="BankerPromo"
      component={BankerPromo}
      durationInFrames={DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};
```

Delete `src/lib/anim.check.ts` (throwaway).

- [ ] **Step 5: Ignore render outputs**

Create `banker-promo/out/.gitignore`:

```
*
!.gitignore
```

- [ ] **Step 6: Verify**

```bash
npx tsc --noEmit
npx remotion compositions   # lists exactly: BankerPromo
npx remotion render BankerPromo out/banker-promo.mp4
```
Expected: `tsc` clean; only `BankerPromo` listed; render succeeds.

- [ ] **Step 7: Commit**

```bash
cd /Users/tplow/Documents/theBanker
git add banker-promo/src/Root.tsx banker-promo/out/.gitignore
git rm banker-promo/src/lib/anim.check.ts
git commit -m "chore(promo): remove dev scaffolding; final BankerPromo composition"
```

---

## Self-Review

**1. Spec coverage**

| Spec section | Task(s) |
|---|---|
| Scaffold, deps, no-CSS-transitions | 1 |
| `theme.ts` tokens / font / BEATS / DURATION | 1 |
| `lib/anim.ts` helpers | 2 |
| `lib/camera.ts` rig + keyframe table | 3 |
| `PhoneFrame` (480-ish body, notch, home indicator, 390×844 screen) | 4 |
| `Caption` (lime, Space Grotesk 64, word mask reveal, per-beat copy) | 5, 13–18 (copy wired per beat) |
| Screens: JoinCreate / Lobby / GroupChatCutaway / SlipDetect / RoomHome / RoomSettled | 6, 7, 8, 9, 10, 11 |
| `EndCard` | 12 |
| Composition config 1920×1080 @30, duration from beat table | 1, 13, 19 |
| Timeline beats + ~10f Sequence overlaps | 13 |
| Camera keyframes per beat | 3, applied in 13 (`Stage`) |
| Per-beat internal choreography (B1–B7) | 14, 15, 16, 17, 18 |
| Screen component prop contracts | 6–11 (defined), 13–18 (consumed) |
| Audio `<Audio>` + fade last 20f + silence placeholder | 1 (placeholder), 13 (`<Audio>` + volume) |
| Fonts via `@remotion/google-fonts` | 1 |
| Error handling (duration derived; placeholder track) | 1, 13 |
| Testing: tsc, render, still sweep, Studio scrub | every task + 19 |
| Non-goals (no vertical, no VO, no SRT, one composition) | honoured throughout; 19 removes dev extras |

No spec requirement is left without a task.

**2. Placeholder scan**

No "TBD/TODO/implement later". Every code step contains complete, runnable code. Beat stubs in Task 13 are explicitly labelled as stubs replaced in named later tasks (13's own deliverable is a full end-to-end render, so the stubs are a real, testable state — not a placeholder).

**3. Type consistency**

- `BeatProps = { beat: Beat; seqFrom: number }` — defined in Task 13 `BankerPromo.tsx`, consumed by every beat file with that exact shape.
- `Beat` — exported from `theme.ts` (Task 1), used in `BankerPromo.tsx`.
- `Stage: React.FC<{ gf: number; children: React.ReactNode }>` — defined Task 13, used in Tasks 14–18.
- Screen prop type names match between definition and use: `LobbyProps`/`LobbyMember` (Task 7 ↔ 13/15), `SlipDetectProps` (9 ↔ 16), `RoomHomeProps`/`SlipRow`/`DashState` (10 ↔ 17), `RoomSettledProps`/`PayoutRow` (11 ↔ 18).
- `rig(f)` returns `Rig` with `scale/x/y/rotateY/blur` — produced Task 3, consumed in `Stage` (Task 13). All five fields used.
- Helper signatures (`eased`, `countUp`, `ticker`, `enterUp`, `pop`, `dashFlip`, `maskReveal`) — defined Task 2, consumed with matching arity in Tasks 3, 5, 12, 14–18. `enterUp`/`pop`/`dashFlip`/`ticker` are defined for reuse; beats currently use `eased`/`countUp`/`spring` inline — acceptable (no dangling references; unused exports are not errors and are cheap to keep for future edits).
- `SCREEN_W`/`SCREEN_H` — exported Task 4, referenced by the design constraint; screens hardcode `390×844` layouts to match.
- `DURATION` (930) is imported, never re-literal-ed outside `theme.ts`.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-08-31-banker-promo-launch-video.md`. Two execution options:

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
