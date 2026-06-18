# Chat Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a sliding toast preview + pulsing count badge when new chat messages arrive while the drawer is closed.

**Architecture:** New `ChatToast` component (fixed-position, self-dismissing) rendered at the RoomClient root alongside Pregame/RoomHome. Toast is triggered inside the existing Supabase realtime INSERT handler using refs to avoid stale closures. Badge upgrades the existing red dot to a lime count circle with CSS pulse animation.

**Tech Stack:** React (useState, useEffect, useRef), CSS keyframes in globals.css, existing Supabase realtime subscription in RoomClient.

---

## File Map

| Action | File | What changes |
|--------|------|-------------|
| Create | `components/chat/ChatToast.tsx` | New toast component |
| Modify | `app/globals.css` | Add `toastIn`, `toastOut`, `chatBadgePulse` keyframes |
| Modify | `components/RoomClient.tsx` | Add `chatOpenRef`, `toastMessage` state, toast trigger in realtime handler, render ChatToast in pregame+live branches |
| Modify | `components/screens/RoomHome.tsx` | Upgrade badge: red 7px dot → lime count circle with pulse |
| Modify | `components/screens/Pregame.tsx` | Same badge upgrade |

---

## Task 1: Add CSS keyframes to globals.css

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Add keyframes after the existing `@keyframes spin` block**

Open `app/globals.css`. After the line `@keyframes spin { to { transform: rotate(360deg); } }`, add:

```css
/* Chat toast slide animations */
@keyframes toastIn {
  from { transform: translateY(20px); opacity: 0 }
  to   { transform: translateY(0);    opacity: 1 }
}
@keyframes toastOut {
  from { transform: translateY(0);    opacity: 1 }
  to   { transform: translateY(20px); opacity: 0 }
}

/* Chat button unread badge pulse */
@keyframes chatBadgePulse {
  0%,  100% { transform: scale(1);    box-shadow: 0 0 0 0   rgba(200, 255, 0, 0.45); }
  60%        { transform: scale(1.18); box-shadow: 0 0 0 6px rgba(200, 255, 0, 0);    }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/globals.css
git commit -m "style: add toastIn/toastOut/chatBadgePulse keyframes"
```

---

## Task 2: Create ChatToast component

**Files:**
- Create: `components/chat/ChatToast.tsx`

- [ ] **Step 1: Create the file**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { C, SF } from '@/lib/tokens'

interface ChatToastProps {
  id: string
  senderName: string
  content: string
  onTap: () => void
  onDismiss: () => void
}

export default function ChatToast({ id, senderName, content, onTap, onDismiss }: ChatToastProps) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 4000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      onClick={() => { onTap(); onDismiss() }}
      onAnimationEnd={() => { if (leaving) onDismiss() }}
      style={{
        position: 'fixed',
        bottom: 72,
        left: 12,
        right: 12,
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: '10px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        boxShadow: '0 4px 20px rgba(0,0,0,0.7)',
        cursor: 'pointer',
        zIndex: 300,
        animation: leaving
          ? 'toastOut 0.25s ease-in both'
          : 'toastIn 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both',
      }}
    >
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: C.lime,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: SF,
          fontSize: 11,
          fontWeight: 800,
          color: C.limeDark,
          flexShrink: 0,
        }}
      >
        {senderName[0].toUpperCase()}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: SF, fontSize: 12, fontWeight: 700, color: C.white, marginBottom: 1 }}>
          {senderName}
        </div>
        <div
          style={{
            fontFamily: SF,
            fontSize: 11,
            color: C.mutedAlt,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {content}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add components/chat/ChatToast.tsx
git commit -m "feat: add ChatToast component"
```

---

## Task 3: Wire toast state and trigger in RoomClient

**Files:**
- Modify: `components/RoomClient.tsx`

The realtime subscription runs in a `useEffect` with `[room.id]` only, so `chatOpen` and `myMemberId` are stale inside the handler. The fix is a `chatOpenRef` that mirrors `chatOpen` (same pattern as the existing `membersRef` / `myUserIdRef`).

- [ ] **Step 1: Add import for ChatToast**

At the top of `components/RoomClient.tsx`, add this import after the other component imports:

```tsx
import ChatToast from '@/components/chat/ChatToast'
```

- [ ] **Step 2: Add toastMessage state and chatOpenRef**

In `RoomClient`, after the existing `const [lastReadAt, setLastReadAt] = useState<Date>(new Date(0))` line (around line 87), add:

```tsx
const [toastMessage, setToastMessage] = useState<{ id: string; senderName: string; content: string } | null>(null)
const chatOpenRef = useRef(chatOpen)
useEffect(() => { chatOpenRef.current = chatOpen }, [chatOpen])
```

- [ ] **Step 3: Update the messages INSERT handler**

Find the realtime subscription's messages INSERT block (around line 198–206). It currently looks like:

```tsx
.on(
  'postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
  payload => {
    setMessages(prev => {
      if (prev.find(m => m.id === (payload.new as Message).id)) return prev
      return [...prev, payload.new as Message]
    })
  }
)
```

Replace it with:

```tsx
.on(
  'postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
  payload => {
    const msg = payload.new as Message
    setMessages(prev => {
      if (prev.find(m => m.id === msg.id)) return prev
      return [...prev, msg]
    })
    if (!chatOpenRef.current) {
      const myMemberEntry = membersRef.current.find(m => m.user_id === myUserIdRef.current)
      if (myMemberEntry?.id !== msg.sender_member_id) {
        const sender = membersRef.current.find(m => m.id === msg.sender_member_id)
        if (sender) {
          setToastMessage({ id: msg.id, senderName: sender.name, content: msg.content })
        }
      }
    }
  }
)
```

- [ ] **Step 4: Render ChatToast in the pregame branch**

Find the `if (room.status === 'pregame')` return. Wrap it in a fragment and add the toast:

```tsx
if (room.status === 'pregame') {
  return (
    <>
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
      />
      {toastMessage && (
        <ChatToast
          key={toastMessage.id}
          {...toastMessage}
          onTap={() => setChatOpen(true)}
          onDismiss={() => setToastMessage(null)}
        />
      )}
    </>
  )
}
```

- [ ] **Step 5: Render ChatToast in the live branch**

Find the `if (room.status === 'live')` return. Wrap it in a fragment and add the toast:

```tsx
if (room.status === 'live') {
  return (
    <>
      <RoomHome
        room={room}
        members={members}
        slips={slips}
        myUserId={myUserId}
        onAddSlip={() => setView('upload')}
        onSettle={handleSettle}
        onLegToggle={handleLegToggle}
        onLeave={() => router.push('/')}
        settling={settling}
        chatProps={chatProps}
        chatUnreadCount={chatUnreadCount}
        onOpenChat={() => setChatOpen(true)}
        slipReactions={slipReactions}
        onToggleSlipReaction={handleToggleSlipReaction}
      />
      {toastMessage && (
        <ChatToast
          key={toastMessage.id}
          {...toastMessage}
          onTap={() => setChatOpen(true)}
          onDismiss={() => setToastMessage(null)}
        />
      )}
    </>
  )
}
```

- [ ] **Step 6: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add components/RoomClient.tsx
git commit -m "feat: wire ChatToast into RoomClient with realtime trigger"
```

---

## Task 4: Upgrade badge in RoomHome

**Files:**
- Modify: `components/screens/RoomHome.tsx`

The current badge is at line 573–575:
```tsx
{chatUnreadCount > 0 && (
  <span style={{ position: 'absolute', top: 8, right: 10, background: C.red, borderRadius: '50%', width: 7, height: 7, display: 'block' }} />
)}
```

- [ ] **Step 1: Replace the red dot with a lime count badge**

Replace those three lines with:

```tsx
{chatUnreadCount > 0 && (
  <span
    style={{
      position: 'absolute',
      top: -6,
      right: -6,
      background: C.lime,
      color: C.limeDark,
      borderRadius: '50%',
      width: 18,
      height: 18,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: SF,
      fontSize: 9,
      fontWeight: 800,
      animation: 'chatBadgePulse 1.4s ease-in-out infinite',
      pointerEvents: 'none',
    }}
  >
    {chatUnreadCount}
  </span>
)}
```

- [ ] **Step 2: Commit**

```bash
git add components/screens/RoomHome.tsx
git commit -m "feat: upgrade chat badge to lime count with pulse in RoomHome"
```

---

## Task 5: Upgrade badge in Pregame

**Files:**
- Modify: `components/screens/Pregame.tsx`

The current badge is at line 313–315, identical structure to RoomHome.

- [ ] **Step 1: Replace the red dot with a lime count badge**

Replace lines 313–315 with the exact same markup as Task 4 Step 1:

```tsx
{chatUnreadCount > 0 && (
  <span
    style={{
      position: 'absolute',
      top: -6,
      right: -6,
      background: C.lime,
      color: C.limeDark,
      borderRadius: '50%',
      width: 18,
      height: 18,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: SF,
      fontSize: 9,
      fontWeight: 800,
      animation: 'chatBadgePulse 1.4s ease-in-out infinite',
      pointerEvents: 'none',
    }}
  >
    {chatUnreadCount}
  </span>
)}
```

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/screens/Pregame.tsx
git commit -m "feat: upgrade chat badge to lime count with pulse in Pregame"
```

---

## Task 6: Push and verify on Vercel

- [ ] **Step 1: Push to origin**

```bash
git push origin main
```

- [ ] **Step 2: Manual verification**

Open the app in two browser tabs logged in as two different users in the same room.

1. In Tab A — close the chat drawer if open.
2. In Tab B — send a chat message.
3. **Expected in Tab A:** Toast slides up from above the nav bar showing the sender's initial, name, and message text. After 4 seconds it slides back down.
4. **Expected in Tab A:** The CHAT button shows a lime `1` badge pulsing.
5. Send 3 more messages from Tab B quickly.
6. **Expected in Tab A:** Each new message replaces the toast (you see the latest). Badge shows `4`.
7. Open chat in Tab A.
8. **Expected:** Badge disappears. No more toasts fire while chat is open.
9. Close chat, send another message from Tab B.
10. **Expected:** Toast reappears, badge shows `1`.
