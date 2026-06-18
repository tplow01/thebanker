# Sprint 1 — Pregame Lobby Restructure

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the pregame lobby so the session code card appears first, SHARE and COPY are split buttons, START is locked until the host has a slip, and a one-time contextual tooltip appears on first join and first slip upload.

**Architecture:** All changes are self-contained to `Pregame.tsx`, `JoinCreate.tsx`, and a new `lib/tooltips.ts` helper. `RoomClient.tsx` gets one new prop (`slips`) passed to Pregame so it can derive whether the host has submitted a slip. No new API routes needed.

**Tech Stack:** Next.js 16 app router, React 19, TypeScript, Tailwind v4 (but this codebase uses inline styles via `C`/`SF` tokens — follow the same pattern, no Tailwind classes), Space Grotesk font, localStorage for tooltip state.

---

## File Map

| File | Change |
|---|---|
| `components/screens/Pregame.tsx` | Reorder sections, split SHARE/COPY, lock START on host slip, new prop |
| `components/RoomClient.tsx` | Pass `slips` + `myMemberId` props to `<Pregame>` |
| `lib/tooltips.ts` | Create — localStorage helpers for first-seen tooltip state |
| `components/screens/JoinCreate.tsx` | Add first-join contextual tooltip |
| `components/screens/UploadBet.tsx` | Add first-upload contextual tooltip |

---

## Task 1: Tooltip helper

**Files:**
- Create: `lib/tooltips.ts`

- [ ] **Step 1: Create the file**

```typescript
// lib/tooltips.ts
const KEYS = {
  joinTooltip: 'banker_tooltip_join',
  uploadTooltip: 'banker_tooltip_upload',
  liveTooltip: 'banker_tooltip_live',
} as const

export type TooltipKey = keyof typeof KEYS

export function hasSeenTooltip(key: TooltipKey): boolean {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(KEYS[key]) === '1'
}

export function markTooltipSeen(key: TooltipKey): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(KEYS[key], '1')
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/tooltips.ts
git commit -m "feat: add tooltip first-seen helper"
```

---

## Task 2: First-join tooltip in JoinCreate

**Files:**
- Modify: `components/screens/JoinCreate.tsx`

Context: `JoinCreate` already has `defaultName`, `initialCode`, `onJoin`, `onCreate` props. The tooltip should appear above the code input on the very first visit, and disappear once the user taps it or submits.

- [ ] **Step 1: Add tooltip state using the helper**

At the top of the component, after the existing `useState` calls, add:

```typescript
import { hasSeenTooltip, markTooltipSeen } from '@/lib/tooltips'

// inside the component, after existing useState calls:
const [showJoinTip, setShowJoinTip] = useState(() => !hasSeenTooltip('joinTooltip'))

const dismissJoinTip = () => {
  markTooltipSeen('joinTooltip')
  setShowJoinTip(false)
}
```

- [ ] **Step 2: Render the tooltip above the code input**

Find the `<Label>SESSION CODE</Label>` block (around line 97) and insert before it:

```tsx
{showJoinTip && (
  <button
    type="button"
    onClick={dismissJoinTip}
    style={{
      width: '100%',
      background: C.surface2,
      border: `1px solid ${C.borderAccent}`,
      borderRadius: 4,
      padding: '10px 14px',
      marginBottom: 12,
      textAlign: 'left',
      cursor: 'pointer',
    }}
  >
    <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, lineHeight: 1.5, display: 'block' }}>
      👋 <strong style={{ color: C.white }}>First time?</strong> Enter the 6-digit code your host shared in the group chat.
    </span>
    <span style={{ fontFamily: SF, fontSize: 10, color: C.limeOutline, marginTop: 4, display: 'block' }}>
      Tap to dismiss
    </span>
  </button>
)}
```

- [ ] **Step 3: Also dismiss when user starts typing the code**

In the existing `onChange` handler for the code input, add `dismissJoinTip()`:

```typescript
onChange={e => {
  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
  setError('')
  dismissJoinTip()
}}
```

- [ ] **Step 4: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add components/screens/JoinCreate.tsx lib/tooltips.ts
git commit -m "feat: first-join contextual tooltip"
```

---

## Task 3: First-upload tooltip in UploadBet

**Files:**
- Modify: `components/screens/UploadBet.tsx`

- [ ] **Step 1: Read the file to understand its structure**

```bash
head -60 /Users/tplow/Documents/theBanker/components/screens/UploadBet.tsx
```

- [ ] **Step 2: Add tooltip state**

At the top of the `UploadBet` component function, after existing state declarations:

```typescript
import { hasSeenTooltip, markTooltipSeen } from '@/lib/tooltips'

const [showUploadTip, setShowUploadTip] = useState(() => !hasSeenTooltip('uploadTooltip'))

const dismissUploadTip = () => {
  markTooltipSeen('uploadTooltip')
  setShowUploadTip(false)
}
```

- [ ] **Step 3: Render tooltip above the upload zone**

Find the primary upload tap target (the dashed box / file input area) and insert immediately before it:

```tsx
{showUploadTip && (
  <button
    type="button"
    onClick={dismissUploadTip}
    style={{
      width: '100%',
      background: C.surface2,
      border: `1px solid ${C.borderAccent}`,
      borderRadius: 4,
      padding: '10px 14px',
      marginBottom: 12,
      textAlign: 'left',
      cursor: 'pointer',
    }}
  >
    <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, lineHeight: 1.5, display: 'block' }}>
      📸 <strong style={{ color: C.white }}>Screenshot your betslip</strong> from your sportsbook app, then upload it here. We'll read your legs automatically.
    </span>
    <span style={{ fontFamily: SF, fontSize: 10, color: C.limeOutline, marginTop: 4, display: 'block' }}>
      Tap to dismiss
    </span>
  </button>
)}
```

- [ ] **Step 4: Dismiss when any file is selected**

Find where a file is selected/changed and call `dismissUploadTip()` there.

- [ ] **Step 5: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add components/screens/UploadBet.tsx
git commit -m "feat: first-upload contextual tooltip"
```

---

## Task 4: Pass slips to Pregame via RoomClient

**Files:**
- Modify: `components/screens/Pregame.tsx` (add props)
- Modify: `components/RoomClient.tsx` (pass props)

The host's START button should be locked until the host has submitted a slip. `RoomClient` already tracks `slips` state (line 79). We need to derive `hostHasSlip` and pass it down.

- [ ] **Step 1: Add new props to Pregame's interface**

In `components/screens/Pregame.tsx`, update the `PregameProps` interface:

```typescript
interface PregameProps {
  room: Room
  members: Member[]
  myUserId: string
  onStartSession: () => Promise<void>
  onCancel: () => void
  onAddSlip: () => void
  starting: boolean
  chatProps: ChatDrawerProps
  chatUnreadCount: number
  onOpenChat: () => void
  hostHasSlip: boolean   // NEW
  myMemberId: string     // NEW
}
```

- [ ] **Step 2: Destructure the new props in Pregame**

```typescript
export default function Pregame({ room, members, myUserId, onStartSession, onCancel, onAddSlip, starting, chatProps, chatUnreadCount, onOpenChat, hostHasSlip, myMemberId }: PregameProps) {
```

- [ ] **Step 3: Pass the new props from RoomClient**

In `components/RoomClient.tsx`, find the `<Pregame` JSX block (around line 548) and add the two new props:

```tsx
<Pregame
  room={room}
  members={members}
  myUserId={myUserId}
  onStartSession={handleStartSession}
  onCancel={() => router.push('/')}
  onAddSlip={() => setView('upload')}
  starting={starting}
  chatProps={chatProps}
  chatUnreadCount={chatUnreadCount}
  onOpenChat={() => setChatOpen(true)}
  hostHasSlip={slips.some(s => s.member_id === myMember?.id)}
  myMemberId={myMember?.id ?? ''}
/>
```

Note: `myMember` is already derived in `RoomClient`. Verify the variable name by checking near the top of the render logic:

```bash
grep -n "myMember" /Users/tplow/Documents/theBanker/components/RoomClient.tsx | head -10
```

- [ ] **Step 4: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add components/screens/Pregame.tsx components/RoomClient.tsx
git commit -m "feat: pass hostHasSlip and myMemberId to Pregame"
```

---

## Task 5: Lock START until host has a slip

**Files:**
- Modify: `components/screens/Pregame.tsx`

Currently `canStart` is `members.length >= 2`. We change this so START is additionally locked if the viewing user is the host and hasn't submitted a slip yet.

- [ ] **Step 1: Update the canStart logic**

Replace the existing `canStart` line:

```typescript
// BEFORE:
const canStart = members.length >= 2

// AFTER:
const canStart = members.length >= 2 && (!isHost || hostHasSlip)
```

- [ ] **Step 2: Update the START button label to be informative when locked**

Find the START button text (currently `NEED ${2 - members.length} MORE TO START`) and expand:

```tsx
{starting
  ? 'STARTING...'
  : !hostHasSlip && isHost
    ? 'ADD YOUR SLIP TO START'
    : members.length < 2
      ? `NEED ${2 - members.length} MORE TO START`
      : 'START SESSION →'
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/screens/Pregame.tsx
git commit -m "feat: lock START until host has submitted a slip"
```

---

## Task 6: Split SHARE / COPY buttons on the code card

**Files:**
- Modify: `components/screens/Pregame.tsx`

Currently there is one full-width SHARE CODE → button. Replace it with two side-by-side buttons: SHARE (¾ width, solid lime) on the left and ⎘ COPY (¼ width, outline) on the right. COPY flips to ✓ COPIED for 2 seconds then reverts.

- [ ] **Step 1: Add copied state**

At the top of the component, after other `useState` calls:

```typescript
const [copied, setCopied] = useState(false)

const handleCopy = () => {
  void navigator.clipboard?.writeText(room.code).then(() => {
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  })
}
```

- [ ] **Step 2: Replace the single SHARE button with the split pair**

Find the existing `<button onClick={handleShare}` block (the full-width SHARE CODE → button, around line 168) and replace it entirely with:

```tsx
<div style={{ display: 'flex', gap: 8 }}>
  <button
    onClick={handleShare}
    style={{
      flex: 3,
      padding: '13px 0',
      background: C.lime,
      border: 'none',
      borderRadius: 4,
      cursor: 'pointer',
      fontFamily: SF,
      fontWeight: 700,
      fontSize: 12,
      letterSpacing: '0.96px',
      color: C.limeDark,
      textTransform: 'uppercase',
    }}
  >
    SHARE WITH SQUAD →
  </button>
  <button
    onClick={handleCopy}
    style={{
      flex: 1,
      padding: '13px 0',
      background: copied ? C.surface2 : 'transparent',
      border: `1px solid ${copied ? C.lime : C.border}`,
      borderRadius: 4,
      cursor: 'pointer',
      fontFamily: SF,
      fontWeight: 700,
      fontSize: 12,
      letterSpacing: '0.6px',
      color: copied ? C.lime : C.mutedAlt,
      textTransform: 'uppercase',
      transition: 'all 150ms ease',
    }}
  >
    {copied ? '✓' : '⎘'}
  </button>
</div>
```

- [ ] **Step 3: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/screens/Pregame.tsx
git commit -m "feat: split SHARE/COPY buttons on code card, copy flashes confirmation"
```

---

## Task 7: Reorder pregame sections — code card first

**Files:**
- Modify: `components/screens/Pregame.tsx`

Currently the order in the scrollable content is: (1) Fixture card, (2) Session code, (3) Members. Decision: Code card first → Match → Who's in.

- [ ] **Step 1: Reorder the three sections**

In the scrollable `<div>` (the one with `flex: 1, overflowY: 'auto'`), move the Session code block to be first, before the Fixture card. The result should be:

1. Session code card (with split SHARE/COPY buttons from Task 6)
2. Fixture card
3. Members list

Cut the entire session code JSX block (from `{/* Session code */}` to its closing `</div>`) and paste it above the `{/* Fixture card */}` comment.

- [ ] **Step 2: Verify TypeScript and no JSX nesting errors**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/screens/Pregame.tsx
git commit -m "feat: reorder pregame — code card first, then match, then members"
```

---

## Task 8: Bottom bar — three-button layout for host in pregame

**Files:**
- Modify: `components/screens/Pregame.tsx`

Currently the bottom bar has: `[CHAT] [+ ADD SLIP]` on one row, then the full-width START button below. For the host, the + ADD SLIP button should appear as an outline (secondary) since SHARE is now the dominant action in the code card above. The layout stays the same but ADD SLIP gets outline styling when the host already has a slip (they may still want to re-upload).

- [ ] **Step 1: Style ADD SLIP as outline when host already has a slip**

Find the `+ ADD SLIP` button (around line 339) and update its `background`, `border`, and `color` to be conditional:

```tsx
<button
  onClick={onAddSlip}
  style={{
    flex: 1,
    padding: '13px 0',
    background: hostHasSlip ? 'transparent' : C.lime,
    border: hostHasSlip ? `1px solid ${C.border}` : 'none',
    borderRadius: 4,
    cursor: 'pointer',
    fontFamily: SF,
    fontWeight: 700,
    fontSize: 12,
    letterSpacing: '0.8px',
    color: hostHasSlip ? C.mutedAlt : C.limeDark,
    textTransform: 'uppercase',
  }}
>
  {hostHasSlip ? '✓ SLIP IN' : '+ ADD SLIP'}
</button>
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /Users/tplow/Documents/theBanker && npx tsc --noEmit 2>&1 | grep -v "^npm"
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/screens/Pregame.tsx
git commit -m "feat: ADD SLIP shows ✓ SLIP IN and becomes outline after host submits"
```

---

## Self-review

**Spec coverage:**
- ✅ Code card first in scroll order (Task 7)
- ✅ SHARE ¾ · COPY ¼ · copy flashes (Task 6)
- ✅ START locked until host has slip (Task 5)
- ✅ Name prompt fires on first action — already in `JoinCreate` (no change needed, name field is always visible)
- ✅ First-join tooltip (Task 2)
- ✅ First-upload tooltip (Task 3)
- ✅ ADD SLIP shows confirmation when slip already in (Task 8)

**Gaps:** None. The "Pot" section mentioned in the design decisions doesn't exist yet in the data model (no pot/wager aggregate on the Room type) — this is out of scope for Sprint 1 and should be a separate ticket.

**Placeholder scan:** No TBDs. All code blocks are complete.

**Type consistency:** `hostHasSlip: boolean` and `myMemberId: string` introduced in Task 4 are used in Tasks 5 and 8. `PregameProps` is the only interface touched.
