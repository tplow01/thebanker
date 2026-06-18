# Sprint 5 — Polish & Live Room Improvements

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the settle page loader, remove the slip empty state box, and add YOUR SLIP / EDIT buttons to the live room bottom bar.

**Architecture:** Three isolated changes, all in existing components. No new routes or DB changes needed. The loader is a new component rendered by `RoomClient`. The other two are edits to `RoomHome`.

**Tech Stack:** Next.js, React, TypeScript, inline styles using `C` and `SF` tokens from `lib/tokens.ts`.

---

## Files

- Create: `components/screens/SettleLoader.tsx` — full-screen lime cycling-letter loader
- Modify: `components/RoomClient.tsx` — render `SettleLoader` for 1.5s when status transitions to `settled`
- Modify: `components/screens/RoomHome.tsx` — (1) remove dashed box from slip empty state; (2) add YOUR SLIP sheet + EDIT button to bottom bar when `hasMySlip`

---

## Task 1: SettleLoader component

**Files:**
- Create: `components/screens/SettleLoader.tsx`

- [ ] **Create `components/screens/SettleLoader.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { C, SF } from '@/lib/tokens'

const SEQ = ['B', '$', 'A', '$', 'N', '$', 'K', '$', 'E', '$', 'R', '$'] as const

export default function SettleLoader() {
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setIdx(i => (i + 1) % SEQ.length), 160)
    return () => clearInterval(t)
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: C.lime,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}
    >
      <span
        style={{
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 'min(52vw, 52vh)',
          color: C.limeDarker,
          lineHeight: 1,
          userSelect: 'none',
        }}
      >
        {SEQ[idx]}
      </span>
    </div>
  )
}
```

- [ ] **Commit**

```bash
git add components/screens/SettleLoader.tsx
git commit -m "feat: add SettleLoader component"
```

---

## Task 2: Wire SettleLoader into RoomClient

**Files:**
- Modify: `components/RoomClient.tsx`

The loader must show for at least 1.5s when `room.status` first becomes `'settled'`. Track this with a `settleReady` boolean that flips to `true` after the timer fires.

- [ ] **Add `settleReady` state and effect to `RoomClient.tsx`**

In the imports section, add `SettleLoader`:
```tsx
import SettleLoader from '@/components/screens/SettleLoader'
```

After the existing `useState` declarations (around line 84), add:
```tsx
const [settleReady, setSettleReady] = useState(false)
```

After the existing `useEffect` blocks, add:
```tsx
useEffect(() => {
  if (room.status !== 'settled') return
  const t = setTimeout(() => setSettleReady(true), 1500)
  return () => clearTimeout(t)
}, [room.status])
```

- [ ] **Replace the final `return` block in `RoomClient.tsx`**

Find the block at the bottom of the file (currently just `return <RoomSettle ... />`):

```tsx
  if (room.status === 'settled') {
    if (!settleReady) return <SettleLoader />
    return (
      <RoomSettle
        room={room}
        members={members}
        slips={slips}
        myUserId={myUserId}
        onGoHome={() => router.push('/')}
      />
    )
  }
```

- [ ] **Verify TypeScript compiles**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Commit**

```bash
git add components/RoomClient.tsx
git commit -m "feat: show SettleLoader for 1.5s on room settle"
```

---

## Task 3: Fix slip empty state — remove dashed box

**Files:**
- Modify: `components/screens/RoomHome.tsx` around line 500–507

- [ ] **Replace the dashed-box empty state with floating text**

Find this block (around line 500):
```tsx
<div style={{ background: C.surface2, border: `1px dashed ${C.borderAccent}`, borderRadius: 4, padding: '32px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
  <div style={{ fontFamily: SF, fontSize: 32 }}>👀</div>
  <div>
    <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white, marginBottom: 4 }}>You&apos;re watching empty-handed</div>
    <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Add your slip to get in the game.</div>
  </div>
</div>
```

Replace with:
```tsx
<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textAlign: 'center', padding: '48px 24px' }}>
  <div style={{ fontFamily: SF, fontSize: 32 }}>👀</div>
  <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>You&apos;re watching empty-handed</div>
  <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Add your slip to get in the game.</div>
</div>
```

- [ ] **Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "fix: remove dashed box from slip empty state"
```

---

## Task 4: YOUR SLIP sheet + EDIT button

**Files:**
- Modify: `components/screens/RoomHome.tsx`

This task adds two things: (1) state to control the YOUR SLIP sheet, (2) the sheet UI itself, (3) the two buttons in the bottom bar when `hasMySlip && activeTab === 'slips'`.

- [ ] **Add `slipSheetOpen` state**

Near the top of `RoomHome` where other `useState` calls live, add:
```tsx
const [slipSheetOpen, setSlipSheetOpen] = useState(false)
```

- [ ] **Add the YOUR SLIP sheet just before the bottom bar `<div>`**

Find the comment `{/* Per-tab bottom actions */}` (around line 558). Directly before that outer `<div>`, insert the sheet:

```tsx
{/* YOUR SLIP sheet */}
{slipSheetOpen && (() => {
  const myEntry = leaderboard.find(e => e.isMe)
  if (!myEntry) return null
  const { slip, mult } = myEntry
  const potentialPayout = slip.wager * mult
  return (
    <>
      {/* Backdrop */}
      <div
        onClick={() => setSlipSheetOpen(false)}
        style={{ position: 'fixed', inset: 0, zIndex: 98 }}
      />
      {/* Sheet */}
      <div
        style={{
          position: 'fixed',
          bottom: 84,
          left: 0,
          right: 0,
          zIndex: 99,
          padding: '0 16px',
        }}
      >
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: '4px 4px 0 0',
            padding: '16px',
          }}
        >
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.96px', textTransform: 'uppercase', color: C.lime, marginBottom: 12 }}>
            YOUR SLIP
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {slip.legs.map((leg, i) => {
              const statusLabel =
                leg.status === 'hit' ? 'HIT ✓' :
                leg.status === 'miss' ? 'MISS' : 'LIVE'
              const statusColor =
                leg.status === 'hit' ? C.lime :
                leg.status === 'miss' ? C.red : C.mutedAlt
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: i < slip.legs.length - 1 ? `1px solid ${C.border}` : 'none',
                  }}
                >
                  <span style={{ fontFamily: SF, fontSize: 13, color: C.text }}>{leg.text}</span>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.96px', color: statusColor }}>{statusLabel}</span>
                </div>
              )
            })}
          </div>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: C.lime, marginTop: 12 }}>
            x{mult.toFixed(2)} · ${slip.wager.toFixed(2)} → +${potentialPayout.toFixed(2)} if hits
          </div>
        </div>
      </div>
    </>
  )
})()}
```

- [ ] **Add YOUR SLIP + EDIT buttons to the bottom bar**

Find this block in the bottom bar (around line 560):
```tsx
{activeTab === 'slips' && !hasMySlip && (
  <button type="button" className="action-btn" onClick={onAddSlip}
    style={{ width: '100%', height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.limeDark, textTransform: 'uppercase', transition: `transform 120ms ${EASE_OUT_SPRING}` }}>
    {isFinal ? '+ ADD SLIP' : '+ ADD SLIP NOW'}
  </button>
)}
```

Replace with:
```tsx
{activeTab === 'slips' && !hasMySlip && (
  <button type="button" className="action-btn" onClick={onAddSlip}
    style={{ width: '100%', height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.limeDark, textTransform: 'uppercase', transition: `transform 120ms ${EASE_OUT_SPRING}` }}>
    {isFinal ? '+ ADD SLIP' : '+ ADD SLIP NOW'}
  </button>
)}
{activeTab === 'slips' && hasMySlip && (
  <div style={{ display: 'flex', gap: 8 }}>
    <button
      type="button"
      onClick={() => setSlipSheetOpen(o => !o)}
      style={{ flex: 3, height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.limeDark, textTransform: 'uppercase' }}
    >
      YOUR SLIP
    </button>
    <button
      type="button"
      onClick={onAddSlip}
      style={{ flex: 1, height: 48, background: 'transparent', border: `1px solid ${C.borderAccent}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.text, textTransform: 'uppercase' }}
    >
      EDIT
    </button>
  </div>
)}
```

- [ ] **Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "feat: add YOUR SLIP sheet and EDIT button to live room bottom bar"
```
