# Social Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add in-room group chat, private DMs between members, and emoji tapback reactions — all in a bottom sheet drawer on Pregame and RoomHome.

**Architecture:** Two new Supabase tables (`messages`, `message_reactions`) extend the existing `supabase.channel()` realtime subscription in `RoomClient.tsx`. Seven new files in `components/chat/` handle the UI. `RoomClient` owns all message/reaction state and passes a `chatProps` object down to Pregame and RoomHome, matching the existing pattern for rooms/members/slips.

**Tech Stack:** Next.js, Supabase (postgres_changes realtime + RLS), TypeScript, React inline styles using `C`/`SF` tokens from `lib/tokens.ts`.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `supabase/migrations/20260526_social_chat.sql` | Create | Tables, indexes, RLS, realtime publications |
| `types/index.ts` | Modify | Add `Message`, `MessageReaction` types |
| `lib/tokens.ts` | Modify | Add `memberColor()` + `CHAT_EMOJIS` |
| `components/chat/ReactionPicker.tsx` | Create | Floating 6-emoji picker on long-press |
| `components/chat/MessageBubble.tsx` | Create | Message bubble + reaction pills + long-press handler |
| `components/chat/GroupChat.tsx` | Create | Scrollable group list + send input |
| `components/chat/DMInbox.tsx` | Create | Room member list with last-message preview |
| `components/chat/DMThread.tsx` | Create | Private two-person thread with back nav |
| `components/chat/ChatDrawer.tsx` | Create | Bottom sheet shell, snap states, icon+badge, tab routing |
| `components/RoomClient.tsx` | Modify | Message/reaction state, initial load, realtime, handlers |
| `components/screens/Pregame.tsx` | Modify | Accept + render `chatProps` |
| `components/screens/RoomHome.tsx` | Modify | Accept + render `chatProps` |

---

## Task 1: DB Migration

**Files:**
- Create: `supabase/migrations/20260526_social_chat.sql`

- [ ] **Step 1: Create the migration file**

```sql
-- messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  sender_member_id uuid not null references members(id) on delete cascade,
  recipient_member_id uuid references members(id) on delete cascade,
  content text not null check (char_length(content) <= 500),
  created_at timestamptz not null default now()
);
create index on messages (room_id, created_at);
create index on messages (room_id, sender_member_id, recipient_member_id);

-- message_reactions
create table if not exists message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, member_id, emoji)
);

-- Realtime
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table message_reactions;

-- RLS: messages
alter table messages enable row level security;

create policy "room members read messages" on messages for select
  using (
    is_room_member(room_id) and (
      recipient_member_id is null
      or sender_member_id   = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
      or recipient_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
    )
  );

create policy "room members send messages" on messages for insert
  with check (
    is_room_member(room_id) and
    sender_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
  );

-- RLS: message_reactions
alter table message_reactions enable row level security;

create policy "room members read reactions" on message_reactions for select
  using (
    exists (
      select 1 from messages m
      join members me on me.user_id = auth.uid() and me.room_id = m.room_id
      where m.id = message_reactions.message_id
        and (m.recipient_member_id is null or m.sender_member_id = me.id or m.recipient_member_id = me.id)
    )
  );

create policy "members manage own reactions" on message_reactions for all
  using (member_id = (select id from members where user_id = auth.uid() limit 1))
  with check (member_id = (select id from members where user_id = auth.uid() limit 1));
```

- [ ] **Step 2: Run migration**

Open Supabase project → SQL Editor → paste the file contents → Run.

Verify in Table Editor: `messages` and `message_reactions` exist with correct columns and foreign keys.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260526_social_chat.sql
git commit -m "feat: add messages and message_reactions tables with RLS"
```

---

## Task 2: Types + Color Helper

**Files:**
- Modify: `types/index.ts`
- Modify: `lib/tokens.ts`

- [ ] **Step 1: Append to types/index.ts**

```ts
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

- [ ] **Step 2: Append to lib/tokens.ts**

```ts
const CHAT_MEMBER_COLORS = [
  '#c3f400', '#ff8c00', '#6a9df0', '#e85d9a', '#50fa7b', '#f4d17a', '#bd93f9',
]

export function memberColor(memberId: string): string {
  const hash = memberId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return CHAT_MEMBER_COLORS[hash % CHAT_MEMBER_COLORS.length]
}

export const CHAT_EMOJIS = ['🔥', '💀', '🎉', '😭', '👀', '🤣'] as const
```

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add types/index.ts lib/tokens.ts
git commit -m "feat: add Message/MessageReaction types and memberColor helper"
```

---

## Task 3: ReactionPicker + MessageBubble

**Files:**
- Create: `components/chat/ReactionPicker.tsx`
- Create: `components/chat/MessageBubble.tsx`

- [ ] **Step 1: Create ReactionPicker.tsx**

```tsx
'use client'

import { C, CHAT_EMOJIS } from '@/lib/tokens'

interface ReactionPickerProps {
  onPick: (emoji: string) => void
  onDismiss: () => void
}

export default function ReactionPicker({ onPick, onDismiss }: ReactionPickerProps) {
  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 399 }}
        onPointerDown={onDismiss}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '100%',
          left: 0,
          marginBottom: 6,
          background: C.surface2,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: '8px 12px',
          display: 'flex',
          gap: 12,
          zIndex: 400,
          boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        }}
      >
        {CHAT_EMOJIS.map(emoji => (
          <button
            key={emoji}
            type="button"
            onPointerDown={e => { e.stopPropagation(); onPick(emoji) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, padding: 2, lineHeight: 1 }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </>
  )
}
```

- [ ] **Step 2: Create MessageBubble.tsx**

```tsx
'use client'

import { useRef, useState } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import ReactionPicker from './ReactionPicker'
import type { Message, MessageReaction, Member } from '@/types'

interface MessageBubbleProps {
  message: Message
  sender: Member | undefined
  isMe: boolean
  reactions: MessageReaction[]
  myMemberId: string
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function MessageBubble({ message, sender, isMe, reactions, myMemberId, onToggleReaction }: MessageBubbleProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleTouchStart = () => { pressTimer.current = setTimeout(() => setPickerOpen(true), 420) }
  const handleTouchEnd = () => { if (pressTimer.current) clearTimeout(pressTimer.current) }

  // Group reactions by emoji: emoji → list of member IDs who reacted
  const groups: Record<string, string[]> = {}
  for (const r of reactions) {
    if (!groups[r.emoji]) groups[r.emoji] = []
    groups[r.emoji].push(r.member_id)
  }

  const color = sender ? memberColor(sender.id) : C.muted

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: 2 }}>
      {!isMe && sender && (
        <span style={{ fontFamily: SF, fontSize: 10, color, letterSpacing: '0.4px', paddingLeft: 4 }}>
          {sender.name}
        </span>
      )}
      <div style={{ position: 'relative' }}>
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onContextMenu={e => { e.preventDefault(); setPickerOpen(true) }}
          style={{
            background: isMe ? C.lime : C.surface,
            color: isMe ? C.limeDark : C.text,
            fontFamily: SF,
            fontSize: 13,
            lineHeight: 1.4,
            padding: '8px 12px',
            borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
            maxWidth: 240,
            wordBreak: 'break-word',
            userSelect: 'none',
            cursor: 'default',
          }}
        >
          {message.content}
        </div>
        {pickerOpen && (
          <ReactionPicker
            onPick={async emoji => { setPickerOpen(false); await onToggleReaction(message.id, emoji) }}
            onDismiss={() => setPickerOpen(false)}
          />
        )}
      </div>
      {Object.keys(groups).length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', paddingLeft: isMe ? 0 : 4, paddingRight: isMe ? 4 : 0 }}>
          {Object.entries(groups).map(([emoji, memberIds]) => {
            const mine = memberIds.includes(myMemberId)
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onToggleReaction(message.id, emoji)}
                style={{
                  background: mine ? C.limeDarker : C.surface2,
                  border: `1px solid ${mine ? C.lime : C.border}`,
                  borderRadius: 8,
                  padding: '2px 6px',
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontSize: 11,
                  color: C.text,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  transition: 'border-color 120ms',
                }}
              >
                {emoji} <span style={{ color: mine ? C.lime : C.muted }}>{memberIds.length}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/chat/ReactionPicker.tsx components/chat/MessageBubble.tsx
git commit -m "feat: add ReactionPicker and MessageBubble"
```

---

## Task 4: GroupChat

**Files:**
- Create: `components/chat/GroupChat.tsx`

- [ ] **Step 1: Create GroupChat.tsx**

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { C, SF } from '@/lib/tokens'
import MessageBubble from './MessageBubble'
import type { Message, MessageReaction, Member } from '@/types'

interface GroupChatProps {
  messages: Message[]
  reactions: MessageReaction[]
  members: Member[]
  myMemberId: string
  onSendMessage: (content: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function GroupChat({ messages, reactions, members, myMemberId, onSendMessage, onToggleReaction }: GroupChatProps) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const groupMessages = messages.filter(m => m.recipient_member_id === null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [groupMessages.length])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return
    setInput('')
    setSending(true)
    try { await onSendMessage(text) } finally { setSending(false) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {groupMessages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>No messages yet. Say something.</span>
          </div>
        )}
        {groupMessages.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            sender={members.find(m => m.id === msg.sender_member_id)}
            isMe={msg.sender_member_id === myMemberId}
            reactions={reactions.filter(r => r.message_id === msg.id)}
            myMemberId={myMemberId}
            onToggleReaction={onToggleReaction}
          />
        ))}
        <div ref={bottomRef} />
      </div>
      <div style={{ padding: '8px 16px 12px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder="Message group…"
          maxLength={500}
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '9px 12px', fontFamily: SF, fontSize: 13, color: C.text, outline: 'none' }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim() || sending}
          style={{ width: 36, height: 36, background: input.trim() ? C.lime : C.surface, border: 'none', borderRadius: 8, cursor: input.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, transition: 'background 120ms' }}
        >
          ↑
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/chat/GroupChat.tsx
git commit -m "feat: add GroupChat component"
```

---

## Task 5: DMInbox + DMThread

**Files:**
- Create: `components/chat/DMInbox.tsx`
- Create: `components/chat/DMThread.tsx`

- [ ] **Step 1: Create DMInbox.tsx**

```tsx
'use client'

import { C, SF, memberColor } from '@/lib/tokens'
import type { Message, Member } from '@/types'

interface DMInboxProps {
  members: Member[]
  myMemberId: string
  messages: Message[]
  onOpenThread: (memberId: string) => void
}

export default function DMInbox({ members, myMemberId, messages, onOpenThread }: DMInboxProps) {
  const others = members.filter(m => m.id !== myMemberId)

  return (
    <div style={{ overflowY: 'auto', flex: 1 }}>
      {others.map(member => {
        const thread = messages.filter(m =>
          m.recipient_member_id !== null && (
            (m.sender_member_id === myMemberId && m.recipient_member_id === member.id) ||
            (m.sender_member_id === member.id && m.recipient_member_id === myMemberId)
          )
        )
        const last = thread[thread.length - 1]
        const hasUnread = thread.some(m => m.sender_member_id === member.id)
        const color = memberColor(member.id)

        return (
          <button
            key={member.id}
            type="button"
            onClick={() => onOpenThread(member.id)}
            style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: `1px solid ${C.border}` }}
          >
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.bg, flexShrink: 0 }}>
              {member.name[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontFamily: SF, fontSize: 13, fontWeight: 600, color: C.text }}>{member.name}</div>
              <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2, opacity: last ? 1 : 0.5 }}>
                {last ? last.content : 'No messages yet'}
              </div>
            </div>
            {hasUnread && (
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.lime, flexShrink: 0 }} />
            )}
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 2: Create DMThread.tsx**

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import MessageBubble from './MessageBubble'
import type { Message, MessageReaction, Member } from '@/types'

interface DMThreadProps {
  partner: Member
  messages: Message[]
  reactions: MessageReaction[]
  myMemberId: string
  onSendMessage: (content: string, recipientMemberId: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
  onBack: () => void
}

export default function DMThread({ partner, messages, reactions, myMemberId, onSendMessage, onToggleReaction, onBack }: DMThreadProps) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const thread = messages.filter(m =>
    m.recipient_member_id !== null && (
      (m.sender_member_id === myMemberId && m.recipient_member_id === partner.id) ||
      (m.sender_member_id === partner.id && m.recipient_member_id === myMemberId)
    )
  )

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [thread.length])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return
    setInput('')
    setSending(true)
    try { await onSendMessage(text, partner.id) } finally { setSending(false) }
  }

  const color = memberColor(partner.id)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: '8px 16px 10px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <button type="button" onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontSize: 18, color: C.mutedAlt, padding: 0, lineHeight: 1 }}>←</button>
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.bg }}>
          {partner.name[0].toUpperCase()}
        </div>
        <span style={{ fontFamily: SF, fontSize: 13, fontWeight: 600, color: C.text }}>{partner.name}</span>
        <span style={{ marginLeft: 'auto', fontFamily: SF, fontSize: 10, color: C.mutedAlt, letterSpacing: '0.6px', textTransform: 'uppercase' }}>private</span>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {thread.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Start a private conversation with {partner.name}.</span>
          </div>
        )}
        {thread.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            sender={msg.sender_member_id !== myMemberId ? partner : undefined}
            isMe={msg.sender_member_id === myMemberId}
            reactions={reactions.filter(r => r.message_id === msg.id)}
            myMemberId={myMemberId}
            onToggleReaction={onToggleReaction}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '8px 16px 12px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder={`Reply to ${partner.name}…`}
          maxLength={500}
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '9px 12px', fontFamily: SF, fontSize: 13, color: C.text, outline: 'none' }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim() || sending}
          style={{ width: 36, height: 36, background: input.trim() ? C.lime : C.surface, border: 'none', borderRadius: 8, cursor: input.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, transition: 'background 120ms' }}
        >
          ↑
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/chat/DMInbox.tsx components/chat/DMThread.tsx
git commit -m "feat: add DMInbox and DMThread components"
```

---

## Task 6: ChatDrawer

**Files:**
- Create: `components/chat/ChatDrawer.tsx`

Renders three things: a fixed 💬 icon with unread badge, a backdrop (when open), and the drawer panel with snap states + tab routing.

- [ ] **Step 1: Create ChatDrawer.tsx**

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { C, SF } from '@/lib/tokens'
import GroupChat from './GroupChat'
import DMInbox from './DMInbox'
import DMThread from './DMThread'
import type { Message, MessageReaction, Member } from '@/types'

type DrawerState = 'closed' | 'half' | 'full'
type Tab = 'group' | 'dms'

export interface ChatDrawerProps {
  members: Member[]
  myMemberId: string
  messages: Message[]
  reactions: MessageReaction[]
  onSendMessage: (content: string, recipientMemberId?: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function ChatDrawer({ members, myMemberId, messages, reactions, onSendMessage, onToggleReaction }: ChatDrawerProps) {
  const [drawerState, setDrawerState] = useState<DrawerState>('closed')
  const [tab, setTab] = useState<Tab>('group')
  const [dmPartnerId, setDmPartnerId] = useState<string | null>(null)
  const lastReadAtRef = useRef<Date>(new Date(0))

  const isOpen = drawerState !== 'closed'

  useEffect(() => { if (isOpen) lastReadAtRef.current = new Date() }, [isOpen])

  const relevantMessages = messages.filter(m =>
    m.sender_member_id !== myMemberId && (
      m.recipient_member_id === null || m.recipient_member_id === myMemberId
    )
  )
  const unreadCount = isOpen
    ? 0
    : relevantMessages.filter(m => new Date(m.created_at) > lastReadAtRef.current).length

  const dmUnread = messages.filter(
    m => m.sender_member_id !== myMemberId && m.recipient_member_id === myMemberId
  ).length

  const handleIconClick = () => setDrawerState(prev => prev === 'closed' ? 'half' : prev === 'half' ? 'full' : 'closed')
  const handleHandleClick = () => setDrawerState(prev => prev === 'half' ? 'full' : prev === 'full' ? 'half' : 'half')

  const drawerHeight = drawerState === 'full' ? '92vh' : drawerState === 'half' ? '55vh' : '0px'
  const partner = dmPartnerId ? members.find(m => m.id === dmPartnerId) : null

  // Don't render chat content until drawer is at least half open (avoids layout work)
  if (!myMemberId) return null

  return (
    <>
      {/* Icon */}
      <button
        type="button"
        onClick={handleIconClick}
        style={{ position: 'fixed', bottom: 20, left: 24, background: 'none', border: 'none', cursor: 'pointer', padding: 0, zIndex: 101, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <span style={{ fontSize: 22, lineHeight: 1 }}>💬</span>
        {unreadCount > 0 && (
          <div style={{ position: 'absolute', top: -4, right: -4, background: '#ff4444', borderRadius: '50%', minWidth: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontSize: 9, fontWeight: 700, color: '#fff', padding: '0 3px' }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </div>
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200 }}
          onClick={() => setDrawerState('closed')}
        />
      )}

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: drawerHeight,
          background: C.surface,
          borderRadius: '16px 16px 0 0',
          borderTop: `1px solid ${C.border}`,
          zIndex: 201,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          transition: 'height 280ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Handle */}
        <div
          onClick={handleHandleClick}
          style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '10px 0 6px', cursor: 'pointer', flexShrink: 0 }}
        >
          <div style={{ width: 36, height: 4, background: C.surface2, borderRadius: 2 }} />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${C.border}`, padding: '0 16px', flexShrink: 0 }}>
          {(['group', 'dms'] as Tab[]).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => { setTab(t); setDmPartnerId(null) }}
              style={{ background: 'none', border: 'none', borderBottom: `2px solid ${tab === t ? C.lime : 'transparent'}`, padding: '8px 16px 8px 0', marginRight: 8, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 11, letterSpacing: '0.8px', color: tab === t ? C.white : C.mutedAlt, textTransform: 'uppercase', position: 'relative' }}
            >
              {t === 'group' ? 'GROUP' : 'DMS'}
              {t === 'dms' && dmUnread > 0 && (
                <span style={{ position: 'absolute', top: 6, right: -2, background: '#ff4444', borderRadius: '50%', width: 7, height: 7, display: 'block' }} />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {tab === 'group' && (
            <GroupChat
              messages={messages}
              reactions={reactions}
              members={members}
              myMemberId={myMemberId}
              onSendMessage={content => onSendMessage(content)}
              onToggleReaction={onToggleReaction}
            />
          )}
          {tab === 'dms' && !partner && (
            <DMInbox members={members} myMemberId={myMemberId} messages={messages} onOpenThread={setDmPartnerId} />
          )}
          {tab === 'dms' && partner && (
            <DMThread
              partner={partner}
              messages={messages}
              reactions={reactions}
              myMemberId={myMemberId}
              onSendMessage={onSendMessage}
              onToggleReaction={onToggleReaction}
              onBack={() => setDmPartnerId(null)}
            />
          )}
        </div>
      </div>
    </>
  )
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/chat/ChatDrawer.tsx
git commit -m "feat: add ChatDrawer bottom sheet with snap states and tab routing"
```

---

## Task 7: RoomClient Wiring

**Files:**
- Modify: `components/RoomClient.tsx`

- [ ] **Step 1: Add imports**

After the existing import block, add:

```ts
import type { Message, MessageReaction } from '@/types'
```

- [ ] **Step 2: Add state — after the existing `useState` declarations (~line 83)**

```ts
const [messages, setMessages] = useState<Message[]>([])
const [reactions, setReactions] = useState<MessageReaction[]>([])
const [myMemberId, setMyMemberId] = useState('')
```

- [ ] **Step 3: Derive myMemberId — after the `myUserIdRef` effect**

```ts
useEffect(() => {
  const m = members.find(m => m.user_id === myUserId)
  setMyMemberId(m?.id ?? '')
}, [myUserId, members])
```

- [ ] **Step 4: Initial load — after the myMemberId effect**

```ts
useEffect(() => {
  if (!myMemberId) return
  const supabase = createClient()

  supabase
    .from('messages')
    .select('*')
    .eq('room_id', room.id)
    .order('created_at', { ascending: true })
    .then(({ data }) => { if (data) setMessages(data as Message[]) })

  supabase
    .from('messages')
    .select('id')
    .eq('room_id', room.id)
    .then(({ data }) => {
      if (!data || data.length === 0) return
      const ids = data.map(m => m.id)
      supabase
        .from('message_reactions')
        .select('*')
        .in('message_id', ids)
        .then(({ data: rData }) => { if (rData) setReactions(rData as MessageReaction[]) })
    })
}, [myMemberId, room.id])
```

- [ ] **Step 5: Extend the realtime channel**

Inside the existing `supabase.channel(`room:${room.id}`)` chain — add these three `.on()` blocks after the existing slips handler and before `.subscribe()`:

```ts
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
.on(
  'postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'message_reactions' },
  payload => {
    setReactions(prev => {
      if (prev.find(r => r.id === (payload.new as MessageReaction).id)) return prev
      return [...prev, payload.new as MessageReaction]
    })
  }
)
.on(
  'postgres_changes',
  { event: 'DELETE', schema: 'public', table: 'message_reactions' },
  payload => {
    setReactions(prev => prev.filter(r => r.id !== (payload.old as { id: string }).id))
  }
)
```

- [ ] **Step 6: Add send and toggle-reaction handlers — after the existing handler functions**

```ts
async function handleSendMessage(content: string, recipientMemberId?: string) {
  if (!myMemberId) return
  const supabase = createClient()
  await supabase.from('messages').insert({
    room_id: room.id,
    sender_member_id: myMemberId,
    recipient_member_id: recipientMemberId ?? null,
    content,
  })
}

async function handleToggleReaction(messageId: string, emoji: string) {
  if (!myMemberId) return
  const supabase = createClient()
  const existing = reactions.find(r => r.message_id === messageId && r.member_id === myMemberId && r.emoji === emoji)
  if (existing) {
    await supabase.from('message_reactions').delete().eq('id', existing.id)
  } else {
    await supabase.from('message_reactions').insert({ message_id: messageId, member_id: myMemberId, emoji })
  }
}
```

- [ ] **Step 7: Build chatProps and pass to screens**

After the handler functions, add:

```ts
const chatProps = {
  members,
  myMemberId,
  messages,
  reactions,
  onSendMessage: handleSendMessage,
  onToggleReaction: handleToggleReaction,
}
```

In the JSX, on `<Pregame ... />` add `chatProps={chatProps}`. On `<RoomHome ... />` add `chatProps={chatProps}`.

- [ ] **Step 8: Type-check (will error on Pregame/RoomHome — expected, fixed next task)**

```bash
npx tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add components/RoomClient.tsx
git commit -m "feat: wire chat state, load, realtime, and handlers in RoomClient"
```

---

## Task 8: Screen Integration

**Files:**
- Modify: `components/screens/Pregame.tsx`
- Modify: `components/screens/RoomHome.tsx`

- [ ] **Step 1: Update Pregame.tsx**

Add imports at the top of `Pregame.tsx`:

```ts
import ChatDrawer from '@/components/chat/ChatDrawer'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'
```

Add `chatProps: ChatDrawerProps` to the `PregameProps` interface.

Add `chatProps` to the function destructure parameters.

Add `<ChatDrawer {...chatProps} />` as the last child inside the component's root `<div>`, just before the leave confirmation modal `{leaveOpen && ...}`.

- [ ] **Step 2: Update RoomHome.tsx**

Add imports at the top of `RoomHome.tsx`:

```ts
import ChatDrawer from '@/components/chat/ChatDrawer'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'
```

Add `chatProps: ChatDrawerProps` to the `RoomHomeProps` interface.

Add `chatProps` to the function destructure parameters.

Add `<ChatDrawer {...chatProps} />` just before the `<MatchStatsSheet ... />` line near the end of the component.

- [ ] **Step 3: Type-check — should now be clean**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Run and verify end-to-end**

```bash
npm run dev
```

Open two browser tabs, both in the same room.

1. Pregame screen: 💬 icon visible bottom-left — confirm it doesn't overlap the room code or member list
2. Tap 💬 → drawer slides to half height, GROUP tab active, empty state message
3. Tap handle → full height
4. Tap handle → back to half
5. Tap backdrop → closes
6. Type a message in Tab 1, press Enter → message appears in Tab 2 in real-time
7. Switch to DMS tab → see other room member(s) listed
8. Tap a member → DM thread opens with "private" label in header
9. Send a DM from Tab 1 → appears only in that thread in Tab 2, not in group chat
10. Back arrow → returns to DM inbox
11. Long-press (mobile) or right-click (desktop) a message → emoji picker appears
12. Tap 🔥 → reaction pill appears below message, count 1, highlighted in lime for sender
13. Tap the 🔥 pill → reaction removed
14. Tab 2 reacts to a message from Tab 1 → count updates in Tab 1 in real-time
15. Start session (host) → advance to RoomHome → confirm chat drawer still works identically
16. Hard-refresh the page → messages reload from DB, reactions intact

- [ ] **Step 5: Commit**

```bash
git add components/screens/Pregame.tsx components/screens/RoomHome.tsx
git commit -m "feat: integrate ChatDrawer into Pregame and RoomHome"
```
