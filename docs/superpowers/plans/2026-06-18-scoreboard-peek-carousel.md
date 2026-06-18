# Scoreboard Peek Carousel + Status Dots Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strengthen the multi-game scoreboard carousel in `RoomHome.tsx` with a peek affordance and game-status-aware dots, so users can discover the swipe and see which games are LIVE/FINAL/UPCOMING at a glance.

**Architecture:** Add one pure helper `getGameStatus(match)` to `lib/helpers.ts` (single source of truth for game state, mirroring `getLiveText`'s `time` logic). Then modify the existing sticky score block in `RoomHome.tsx`: widen-with-peek the carousel items, fix snap math to use a measured stride, and replace the uniform dots with status-encoding dots. Single-game rooms and the STATS tab are untouched.

**Tech Stack:** Next.js (app router, the project's vendored version), React, TypeScript, node's built-in test runner via `tsx --test`.

## Global Constraints

- This is NOT standard Next.js — read `node_modules/next/dist/docs/` before writing framework-level code. This change is component-internal (no routing/server changes), so no framework APIs are introduced.
- Never use default `ease`/`ease-in-out`; use the project easing tokens from `lib/tokens` (`E.spring`, `E.pop`) or the local cubic-beziers already in `LiveGameCard.tsx`.
- Respect `prefers-reduced-motion`: no pulse animation and instant (non-smooth) scroll when reduced.
- Colors come from the `C` token object (`C.lime`, `C.borderAccent`, `C.mutedAlt`, etc.) — no raw hex except where the file already does so.
- Status logic must not duplicate `getLiveText`'s thresholds: `time < 0` ⇒ final, `time <= 0` ⇒ upcoming, else live.

---

### Task 1: `getGameStatus` helper

**Files:**
- Modify: `lib/helpers.ts` (add export near `roomGames`/`allGamesFinal`)
- Test: `lib/helpers.test.ts` (create)

**Interfaces:**
- Consumes: `Match` from `@/types` (uses `match.time: number`).
- Produces: `export function getGameStatus(match: Pick<Match, 'time'>): 'live' | 'final' | 'upcoming'`

- [ ] **Step 1: Write the failing test**

Create `lib/helpers.test.ts`:

```ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getGameStatus } from './helpers'

test('getGameStatus: final when time < 0', () => {
  assert.equal(getGameStatus({ time: -1 }), 'final')
})

test('getGameStatus: upcoming when time is 0', () => {
  assert.equal(getGameStatus({ time: 0 }), 'upcoming')
})

test('getGameStatus: live when time > 0', () => {
  assert.equal(getGameStatus({ time: 1 }), 'live')
  assert.equal(getGameStatus({ time: 67 }), 'live')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test lib/helpers.test.ts`
Expected: FAIL — `getGameStatus` is not exported / not a function.

- [ ] **Step 3: Write minimal implementation**

In `lib/helpers.ts`, add after `roomGames` (keep `Match` in the existing type import):

```ts
/** Game state derived from `time`, mirroring getLiveText's thresholds. */
export function getGameStatus(match: Pick<Match, 'time'>): 'live' | 'final' | 'upcoming' {
  if (match.time < 0) return 'final'
  if (match.time <= 0) return 'upcoming'
  return 'live'
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test lib/helpers.test.ts`
Expected: PASS — 4 assertions across 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/helpers.ts lib/helpers.test.ts
git commit -m "feat: getGameStatus helper for scoreboard dots

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Peek carousel — widen items + fix snap math

**Files:**
- Modify: `components/screens/RoomHome.tsx` — `scrollToGame`/`handleRailScroll` (~485-498) and the rail JSX (~544-556)

**Interfaces:**
- Consumes: `railRef` (existing `useRef<HTMLDivElement>`), `focusedGameIndex`/`setFocusedGameIndex` (existing state), `games` array.
- Produces: no new exports; carousel items render at `calc(100% - 28px)` with a measured `stride` used for snap math.

- [ ] **Step 1: Add a stride helper inside the component**

In `RoomHome.tsx`, just above `scrollToGame` (line ~485), add a helper that reads the real per-item stride from the DOM so snap math survives viewport changes:

```tsx
  // Distance to scroll per game = first item's outer width + the flex gap.
  const railStride = (rail: HTMLDivElement): number => {
    const first = rail.firstElementChild as HTMLElement | null
    if (!first) return rail.clientWidth
    const gap = parseFloat(getComputedStyle(rail).columnGap || '0') || 0
    return first.offsetWidth + gap
  }
```

- [ ] **Step 2: Update `scrollToGame` to use the stride**

Replace the body of `scrollToGame` (line ~485-491) with:

```tsx
  const scrollToGame = (i: number) => {
    setFocusedGameIndex(i)
    const rail = railRef.current
    if (!rail) return
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    rail.scrollTo({ left: i * railStride(rail), behavior: reduce ? 'auto' : 'smooth' })
  }
```

- [ ] **Step 3: Update `handleRailScroll` to use the stride**

Replace the body of `handleRailScroll` (line ~493-498) with:

```tsx
  const handleRailScroll = () => {
    const rail = railRef.current
    if (!rail || rail.clientWidth === 0) return
    const i = Math.round(rail.scrollLeft / railStride(rail))
    if (i !== focusedGameIndex) setFocusedGameIndex(i)
  }
```

- [ ] **Step 4: Widen carousel items to leave a peek + add gap/padding**

In the rail JSX, change the rail container style (line ~549) to add a gap and trailing scroll padding so the active card stays centered and the last card can still snap:

```tsx
              style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', scrollPaddingInline: 24 }}
```

Change each item wrapper (line ~552) from `flex: '0 0 100%'` to leave a 28px peek and align snap to the start:

```tsx
                <div key={i} style={{ flex: '0 0 calc(100% - 28px)', scrollSnapAlign: 'start' }}>
```

- [ ] **Step 5: Verify build + manual check**

Run: `npm run build`
Expected: build succeeds (no TS errors).
Manual: `npm run dev`, open a room with ≥2 games — a sliver of the next card shows; swiping snaps cleanly and the "Game X of Y" caption tracks the focused card.

- [ ] **Step 6: Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "feat: peek affordance + measured-stride snapping for game carousel

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Status-aware dots

**Files:**
- Modify: `components/screens/RoomHome.tsx` — dot row JSX (~557-573) and helpers import (line 9)

**Interfaces:**
- Consumes: `getGameStatus` (Task 1), `games`, `focusedGameIndex`, `scrollToGame`, `C`/`E` tokens.
- Produces: no new exports; dots encode `live` (lime + pulse ring), `final` (solid grey), `upcoming` (hollow), with the active dot as a lime pill overriding status styling.

- [ ] **Step 1: Import the helper**

Update line 9's import to include `getGameStatus`:

```tsx
import { calcMultiplier, calcStatus, formatMult, roomGames, hasPendingLegs, getGameStatus } from '@/lib/helpers'
```

- [ ] **Step 2: Add the pulse keyframes (once, near the existing rail scrollbar style)**

In the rail block, extend the existing `<style>` tag (line ~544) to add a reduced-motion-aware pulse:

```tsx
            <style>{`.game-rail::-webkit-scrollbar{display:none}
@keyframes dotPulse{0%,100%{box-shadow:0 0 0 0 ${C.lime}66}50%{box-shadow:0 0 0 4px ${C.lime}00}}
@media (prefers-reduced-motion: reduce){.dot-live{animation:none!important}}`}</style>
```

- [ ] **Step 3: Replace the dot `<span>` styling with status encoding**

In the dots `.map` (line ~558-572), replace the inner `<span>` (line ~569) so non-active dots reflect status and the active dot stays a lime pill:

```tsx
                const status = getGameStatus(g)
                const isPill = active
                const dotStyle: React.CSSProperties = isPill
                  ? { width: 18, height: 7, borderRadius: 4, background: C.lime }
                  : status === 'live'
                    ? { width: 7, height: 7, borderRadius: 4, background: C.lime }
                    : status === 'final'
                      ? { width: 7, height: 7, borderRadius: 4, background: C.borderAccent }
                      : { width: 7, height: 7, borderRadius: 4, background: 'transparent', border: `1px solid ${C.borderAccent}` }
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => scrollToGame(i)}
                    aria-label={`View game ${i + 1} of ${games.length}: ${g.homeCode} versus ${g.awayCode}`}
                    aria-current={active}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 24, height: 24, border: 'none', padding: 0, background: 'transparent', cursor: 'pointer' }}
                  >
                    <span className={!isPill && status === 'live' ? 'dot-live' : undefined} style={{ ...dotStyle, animation: !isPill && status === 'live' ? 'dotPulse 1.6s ease-in-out infinite' : undefined, transition: `width 220ms ${E.spring}, background 220ms ${E.spring}` }} />
                  </button>
                )
```

Note: this replaces the existing `const active = i === focusedGameIndex` block's body. Keep the surrounding `{games.map((g, i) => { ... })}` and the leading `const active = i === focusedGameIndex` line.

- [ ] **Step 4: Append status word to the caption**

Update the caption (line ~574-578) to reuse the live text. `getLiveText` lives in `LiveGameCard.tsx` and is not exported, so build the suffix inline from status to avoid coupling:

```tsx
            <div style={{ textAlign: 'center', paddingTop: 6 }}>
              <Label style={{ color: C.mutedAlt }}>
                Game {focusedGameIndex + 1} of {games.length} · {focusedGame.homeCode} v {focusedGame.awayCode} · {getGameStatus(focusedGame) === 'final' ? 'FINAL' : getGameStatus(focusedGame) === 'upcoming' ? 'UPCOMING' : `LIVE ${focusedGame.time > 1 ? `${focusedGame.time}'` : ''}`.trim()}
              </Label>
            </div>
```

- [ ] **Step 5: Verify build + manual check**

Run: `npm run build`
Expected: build succeeds.
Manual: in a room with games in different states, confirm a LIVE game's dot pulses lime, a FINAL game's dot is solid grey, an upcoming game's dot is hollow, the active game's dot is a lime pill, tapping a dot scrolls to that game, and the STATS tab game chips still track the same focused game.

- [ ] **Step 6: Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "feat: game-status-aware scoreboard dots + status caption

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

- **Spec coverage:** Peek carousel → Task 2. Status dots (live/final/upcoming + active pill) → Task 1 (helper) + Task 3. Caption status word → Task 3 Step 4. `getGameStatus` helper + unit test → Task 1. STATS tab unchanged (shares `focusedGameIndex`) → verified in Task 3 Step 5 manual check. All spec sections covered.
- **Placeholder scan:** No TBD/TODO; every code step shows full code.
- **Type consistency:** `getGameStatus` signature/return union (`'live' | 'final' | 'upcoming'`) is identical in Task 1 definition and Tasks 3 consumers. `railStride` defined and used within Task 2. Token names (`C.lime`, `C.borderAccent`, `C.mutedAlt`, `E.spring`) match the existing file.
