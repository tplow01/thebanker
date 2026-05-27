# Social Chat — Design Spec

**Date:** 2026-05-26
**Project:** theBanker
**Status:** Approved

---

## Overview

Add in-room social features: a group chat, private DMs between room members, and emoji tapback reactions on messages. The chat lives in a bottom sheet drawer accessible from Pregame and RoomHome. It does not appear on RoomSettle.

---

## Data Model

### `messages` table

```sql
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  sender_member_id uuid not null references members(id) on delete cascade,
  recipient_member_id uuid references members(id) on delete cascade,
  content text not null check (char_length(content) <= 500),
  created_at timestamptz not null default now()
);
```

- `recipient_member_id = NULL` → group message (visible to all room members)
- `recipient_member_id = <uuid>` → private DM (visible only to sender + recipient)

Indexes:
```sql
create index on messages (room_id, created_at);
create index on messages (room_id, sender_member_id, recipient_member_id);
```

Enable realtime:
```sql
alter publication supabase_realtime add table messages;
```

### `message_reactions` table

```sql
create table if not exists message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, member_id, emoji)
);
```

The unique constraint makes toggling simple: INSERT on first tap, DELETE on second tap of the same emoji.

Enable realtime:
```sql
alter publication supabase_realtime add table message_reactions;
```

### RLS Policies

**messages:**
```sql
alter table messages enable row level security;

-- Read: room members can see group messages and their own DMs
create policy "room members read messages" on messages for select
  using (
    is_room_member(room_id) and (
      recipient_member_id is null
      or sender_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
      or recipient_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
    )
  );

-- Insert: room members can send messages from their own member record
create policy "room members send messages" on messages for insert
  with check (
    is_room_member(room_id) and
    sender_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
  );
```

**message_reactions:**
```sql
alter table message_reactions enable row level security;

-- Read: any room member can see reactions on messages they can read
create policy "room members read reactions" on message_reactions for select
  using (
    exists (
      select 1 from messages m
      join members me on me.user_id = auth.uid() and me.room_id = m.room_id
      where m.id = message_reactions.message_id
      and (m.recipient_member_id is null or m.sender_member_id = me.id or m.recipient_member_id = me.id)
    )
  );

-- Insert/delete: members manage their own reactions
create policy "members manage own reactions" on message_reactions for all
  using (
    member_id = (select id from members where user_id = auth.uid() limit 1)
  )
  with check (
    member_id = (select id from members where user_id = auth.uid() limit 1)
  );
```

---

## Realtime Subscriptions

Added to the existing `supabase.channel(`room:${room.id}`)` in `RoomClient.tsx`:

```ts
.on('postgres_changes', {
  event: 'INSERT',
  schema: 'public',
  table: 'messages',
  filter: `room_id=eq.${room.id}`,
}, payload => {
  const msg = payload.new as Message
  // Only surface if: group message, or involves myMemberId
  if (!msg.recipient_member_id || msg.sender_member_id === myMemberId || msg.recipient_member_id === myMemberId) {
    setMessages(prev => [...prev, msg])
    incrementUnread(msg)
  }
})
.on('postgres_changes', {
  event: '*',
  schema: 'public',
  table: 'message_reactions',
  // No filter — reactions are small; filter client-side by message_id in state
}, payload => {
  handleReactionChange(payload)
})
```

Initial load: fetch messages for the room on mount (group + own DMs) via a single query sorted by `created_at asc`.

---

## TypeScript Types

```ts
// types/index.ts additions

export interface Message {
  id: string
  room_id: string
  sender_member_id: string
  recipient_member_id: string | null
  content: string
  created_at: string
}

export interface MessageReaction {
  id: string
  message_id: string
  member_id: string
  emoji: string
  created_at: string
}
```

---

## Component Architecture

### New files

| File | Purpose |
|------|---------|
| `components/chat/ChatDrawer.tsx` | Bottom sheet container — open/half/closed state, drag handle, backdrop |
| `components/chat/GroupChat.tsx` | Group message list + input |
| `components/chat/DMInbox.tsx` | List of all room members with last DM preview + unread badge |
| `components/chat/DMThread.tsx` | Private thread between two members, back arrow → DMInbox |
| `components/chat/MessageBubble.tsx` | Single message: content, sender label, tapback pills, long-press handler |
| `components/chat/ReactionPicker.tsx` | 6-emoji floating picker shown on long-press |
| `components/chat/ChatIcon.tsx` | Nav icon with animated unread badge |

### ChatDrawer states

Three snap points driven by a single `drawerState` value:
- `'closed'` — 0px height, off screen
- `'half'` — ~55% of viewport height (leaderboard still visible above)
- `'full'` — ~92% of viewport height

Drag handle touch/swipe transitions between states. Backdrop tap collapses to `'closed'`.

### Tab routing inside drawer

```
ChatDrawer
├─ tab === 'group'    → GroupChat
└─ tab === 'dms'
     ├─ dmThread === null  → DMInbox
     └─ dmThread !== null  → DMThread (with back → DMInbox)
```

`tab` and `dmThread` state live in ChatDrawer. DMInbox sets `dmThread` when a member is tapped.

### Unread tracking

Client-side only — no DB column. `lastReadAt` stored in a `useRef` per `(roomId, tab)` pair. Resets when the relevant tab is visible and the drawer is open. Unread count = messages with `created_at > lastReadAt` where I'm the recipient (group or DM).

---

## UX Details

### Emoji set (fixed, 6)

🔥 💀 🎉 😭 👀 🤣

Long-press any message → `ReactionPicker` floats above it. Tap an emoji to add. Tap the same emoji again (on the pill) to remove. Max one reaction per emoji per person per message (enforced by unique constraint).

Reaction pills sit below the message bubble: `🔥 2`, `😭 1`. Your own reaction is highlighted (`border: 1px solid #c3f400`).

### Message input

Single-line input, max 500 chars. Send on Enter or tap ↑ button. Trims whitespace. No empty sends. Keyboard pushes drawer content up (standard mobile scroll behaviour).

### Visual language

- Your messages: lime (`#c3f400`) background, dark text, right-aligned, `border-radius: 12px 12px 2px 12px`
- Others' messages: `#1e1e1e` background, white text, left-aligned, `border-radius: 12px 12px 12px 2px`
- Sender label: first name in member colour (same colour cycle as leaderboard avatars), shown above bubble for others
- DM thread header: "← C Chloe · private" — always labelled so it's clear you're not in group

### Nav integration

`ChatIcon` replaces any empty space on the left side of the existing bottom nav bar in `Pregame.tsx` and `RoomHome.tsx`. Red badge shows total unread (group + DM combined). Badge disappears when count hits 0.

---

## Screens in scope

| Screen | Chat available |
|--------|---------------|
| Pregame | Yes — group + DMs |
| RoomHome | Yes — group + DMs |
| RoomSettle | No |

---

## Out of scope

- Typing indicators
- Read receipts
- Message editing or deletion
- Push notifications
- Media / image messages
- Message search
- Chat history after room settles (messages persist in DB but are not surfaced post-settle)
