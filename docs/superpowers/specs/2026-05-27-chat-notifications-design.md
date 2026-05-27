# Chat Notifications Design

**Date:** 2026-05-27

## Context

The chat drawer is passive — a small red dot on the CHAT button is the only signal that messages exist. While tracking a live match, users focus on slip cards and miss messages entirely. The fix is an active notification layer: a toast that fires when a message arrives and a persistent count badge so you never lose track of how many you missed.

## What We're Building

**Toast + badge combined.** When a new message arrives while chat is closed:

1. A toast pill slides up above the nav bar — sender name + message preview, auto-dismisses after 4s. Tapping it opens chat.
2. A lime pulsing count badge appears on the CHAT button and stays until chat is opened.

Opening chat clears both. No toast fires when chat is already open. Multiple messages replace each other in the toast (latest wins); the badge count keeps climbing.

## Components

### `ChatToast` (new — `components/chat/ChatToast.tsx`)

Self-contained component. Props:
- `senderName: string`
- `content: string`
- `onTap: () => void` — opens chat
- `onDismiss: () => void` — clears toast state after animation out

Behaviour: mounts → plays slide-up spring → after 4s plays slide-down → calls `onDismiss`. Each new toast replaces the previous (key on message id to force remount). Positioned fixed, above the nav bar (`bottom: 72px`), 12px inset each side.

### Badge upgrade — `RoomHome.tsx` + `Pregame.tsx`

The existing 7×7px red dot becomes a 16×16px lime circle showing `chatUnreadCount`. Adds a CSS pulse animation (`@keyframes` in `globals.css` or inline keyframes). The `chatUnreadCount` prop already flows in from `RoomClient` — no new state needed.

## State & Logic (`RoomClient.tsx`)

Add `toastMessage: { id: string; senderName: string; content: string } | null` state (default `null`).

In the existing realtime `INSERT` handler for `messages` (around line 200):
- If `!chatOpen` and `payload.new.sender_member_id !== myMemberId`
- Look up sender name from `members`
- Set `toastMessage({ id: payload.new.id, senderName, content: payload.new.content })`

Add `onDismissToast: () => setToastMessage(null)` handler. Pass `toastMessage` and `onDismissToast` into both `RoomHome` and `Pregame` via their existing `chatProps`-style prop bundle, or as separate props — whichever is cleaner.

Render `<ChatToast>` inside `RoomClient`'s JSX at the root level (fixed positioning means it overlays either screen).

## Data Flow

```
Supabase INSERT → realtime handler in RoomClient
  → if chat closed + not mine → setToastMessage(...)
  → ChatToast renders with slide-up
  → 4s later: slide-down → onDismiss → setToastMessage(null)
  → tapping toast: onOpenChat() + onDismiss

chatUnreadCount (existing) → badge number on CHAT button
```

## What Doesn't Change

- `chatUnreadCount` computation — unchanged
- `lastReadAt` logic — unchanged
- ChatDrawer open/close — unchanged
- Message sending — unchanged

## Verification

1. Open the app in two browser windows (two different users in the same room)
2. In window A, close chat. In window B, send a message.
3. Window A: toast slides up showing window B's name + message. After 4s it slides down.
4. CHAT button in window A shows a lime `1` badge pulsing.
5. Send 3 more messages from window B — badge shows `4`, each message replaces the previous toast.
6. Open chat in window A — badge disappears, no more toasts.
