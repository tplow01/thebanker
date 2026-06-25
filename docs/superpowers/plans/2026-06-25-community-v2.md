# theBanker V2 — Community Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Spec:** `docs/superpowers/specs/2026-06-25-community-v2-design.md`  
**Branch:** `claude/thebanker-v2-plan-2e201z`

---

## Global Constraints

- Not standard Next.js — read `node_modules/next/dist/docs/` before any framework-level code
- All colors from `C` token (`lib/tokens.ts`) — no raw hex except where file already uses it
- `R.base = 4px` always — no `borderRadius: 8` anywhere
- No blue — not in the token set
- UPPERCASE buttons with `trackingCaps` letter-spacing
- Ghost slips excluded from all real stats (W-L, ROI, CLV)

---

## Phase 0 — V1 Polish

**No new DB tables. All changes contained in existing screen components.**

Estimated: 2–3 days

### Task 0.1 — Parlay Dead State

**Files:**
- Modify: `components/screens/RoomHome.tsx`

**What changes:**

The slip card must detect when any leg is `status='miss'` on a multi-leg parlay and render the dead state.

- [ ] Add `isSlipDead(slip: Slip): boolean` helper — returns true if any leg is 'miss' AND slip has >1 leg
- [ ] In slip card render: when `isSlipDead`, apply card bg `C.redDark` (`#2a1515`)
- [ ] Header: `✗` icon + `DEAD` label in `C.red` (`#ffb4ab`)
- [ ] Multiplier: strike-through style or replace with `DEAD` text
- [ ] Remaining pending legs: render with `opacity: 0.5`, no border treatment
- [ ] Leaderboard sort: dead slips sort below alive slips immediately (not at settle)
- [ ] Write test: `isSlipDead` returns false for single-leg slips, false for multi-leg all-pending, true for multi-leg with one miss

### Task 0.2 — Remove Squad Pot from Live Room

**Files:**
- Modify: `components/screens/RoomHome.tsx`

- [ ] Find the pot/wager display in `RoomHome.tsx` and delete it
- [ ] Confirm pot still appears in `Pregame.tsx` and `RoomSettle.tsx` — do not touch those

### Task 0.3 — Fix Blue Stat Bars

**Files:**
- Modify: `components/screens/RoomHome.tsx` (or wherever stat bars render — grep for `backgroundColor.*blue` or the hex)

- [ ] `grep -r "blue\|#[0-9a-fA-F]*blue" components/` to find the violation
- [ ] Replace right/away team bar color with `C.muted` (`#c8c6c5`)
- [ ] Left/home team bar stays `C.lime`

### Task 0.4 — LOCKED Label → 9px Muted

**Files:**
- Modify: `components/screens/RoomHome.tsx`

- [ ] Find `LOCKED` text render in leg rows
- [ ] Replace with same text at `fontSize: 9, color: C.muted`
- [ ] Confirm it no longer visually competes with game badge and odds

### Task 0.5 — Leg Metadata Density

**Files:**
- Modify: `components/screens/RoomHome.tsx`

- [ ] In the leg metadata row, identify each element (game badge, odds, team code, status text)
- [ ] Game badge and odds stay full size (existing styles)
- [ ] Everything else: `fontSize: 9, color: C.muted`

### Task 0.6 — Slip Card Header

**Files:**
- Modify: `components/screens/RoomHome.tsx`

- [ ] Collapse name + dashes + multiplier onto one line
- [ ] Remove collapse/expand toggle — all legs always expanded
- [ ] Verify on a 375px viewport — no overflow

---

## Phase 1 — Navigation Shell

**No new DB tables. Routing + layout changes only.**

Estimated: 1 day

### Task 1.1 — Bottom Nav Component

**Files:**
- Create: `components/ui/BottomNav.tsx`

**Spec:**
- Three tabs: HOME · FEED · PROFILE
- Icons only below 375px, icons + labels at ≥375px
- Active: lime icon + lime 2px underline indicator
- Inactive: muted icon
- Height: 56px + safe-area-inset-bottom
- Background: `C.surface` (`#1e1e1e`) with top border `C.border`

```ts
// Tab definition shape
type Tab = { id: 'home' | 'feed' | 'profile', label: string, icon: ReactNode, href: string }
```

- [ ] Create component with three tabs
- [ ] Read current pathname to determine active tab
- [ ] Apply lime/muted styles per active state

### Task 1.2 — Mount Nav in Root Layout

**Files:**
- Modify: `app/layout.tsx`

- [ ] Mount `<BottomNav>` in root layout
- [ ] Nav must NOT render on `/room/[code]` routes — use `usePathname()` to hide

### Task 1.3 — Route Stubs

**Files:**
- Create: `app/feed/page.tsx` — renders `<FeedScreen />` (stub: "FEED — coming soon")
- Create: `app/profile/page.tsx` — renders `<ProfileScreen />` (stub: "PROFILE — coming soon")
- Create: `app/profile/[handle]/page.tsx` — renders `<PublicProfile />` (stub)

- [ ] Create stub screens with correct heading and dark bg
- [ ] Confirm bottom nav appears on all three routes and hides on `/room/[code]`

---

## Phase 2 — Persistent Identity + Profiles

**DB:** migration_001 (profiles + profile_stats), migration_002 (settled_sessions)

Estimated: 3–4 days

### Task 2.1 — DB Migrations

**Files:**
- Create: `supabase/migrations/20260625_profiles.sql`
- Create: `supabase/migrations/20260625_settled_sessions.sql`

- [ ] Write migration_001 exactly as in the spec (profiles, profile_stats, RLS)
- [ ] Write migration_002 (settled_sessions, RLS)
- [ ] Apply to local Supabase: `supabase db push`
- [ ] Confirm tables visible in Supabase Studio

### Task 2.2 — Profile Helper

**Files:**
- Modify: `lib/helpers.ts`

```ts
// New exports
export async function getOrCreateProfile(supabase, userId: string, displayName: string): Promise<Profile>
export function generateHandle(displayName: string): string  // tom → 'tom', 'Tommy B' → 'tommyb'
export async function ensureUniqueHandle(supabase, base: string): Promise<string>  // appends 2-digit suffix if taken
```

- [ ] Write `generateHandle` — lowercase, strip spaces/special chars, max 20 chars
- [ ] Write `ensureUniqueHandle` — tries base, then base+2-digit random suffix
- [ ] Write `getOrCreateProfile` — upsert on `auth.uid()`, creates profile_stats row too
- [ ] Write tests in `lib/helpers.test.ts` for `generateHandle`

### Task 2.3 — Profile Types

**Files:**
- Modify: `types/index.ts`

```ts
export type Profile = {
  id: string
  handle: string
  display_name: string
  bio: string | null
  is_private: boolean
  created_at: string
}

export type ProfileStats = {
  profile_id: string
  wins: number
  losses: number
  pushes: number
  roi_pct: number
  clv_avg: number | null
  updated_at: string
}

export type SettledSession = {
  id: string
  room_id: string
  profile_id: string
  result: 'win' | 'loss' | 'push'
  legs: Leg[]
  mult: number
  wager: number
  payout: number
  games: Match[]
  is_ghost: boolean
  is_public: boolean
  squad_id: string | null
  settled_at: string
}
```

- [ ] Add types to `types/index.ts`

### Task 2.4 — Profile Screen

**Files:**
- Create: `components/screens/Profile.tsx`
- Modify: `app/profile/page.tsx` — render `<Profile />`

**Own profile elements:**
- Avatar: 60px circle, `limeDarker` bg, lime initial, `borderAccent` border
- Display name + handle
- Bio (editable inline tap)
- Stats strip: W / L / ROI% / CLV — lime for positive
- Form strip: last 5 settled sessions as 24px squares (R=2)
- Posts tab / Sessions tab switcher
- Empty states per tab

- [ ] Build Profile screen (own view)
- [ ] Fetch profile + stats from Supabase
- [ ] Render stats strip with lime for positive numbers
- [ ] Render form strip from last 5 sessions
- [ ] Stub Posts tab and Sessions tab (content comes in Phase 5)

### Task 2.5 — Public Profile Screen

**Files:**
- Create: `components/screens/PublicProfile.tsx`
- Modify: `app/profile/[handle]/page.tsx`

Public view respects privacy:
- Pre-follow: show handle, bio, stats strip only. Hide posts/sessions.
- Post-follow: show everything.
- Own profile: always show everything.

- [ ] Fetch profile by handle via `GET /api/profile/[handle]`
- [ ] Create that API route: `app/api/profile/[handle]/route.ts`
- [ ] Apply privacy filter in API: check follow status before returning posts/sessions
- [ ] Render pre-follow vs post-follow states

### Task 2.6 — Edit Profile

**Files:**
- Create: `components/screens/EditProfile.tsx`

Fields: display name, handle, bio, privacy toggle.

- [ ] Build edit form
- [ ] Handle uniqueness validation on handle change
- [ ] `PATCH /api/profile` route to update

### Task 2.7 — Write Settled Session on Room Settle

**Files:**
- Modify: `components/screens/RoomSettle.tsx`
- Modify or create: `app/api/rooms/[code]/settle/route.ts`

When settle fires, for each member who has a profile, write a `settled_sessions` row. Simultaneously update `profile_stats` via a DB function.

- [ ] Create a `calculate_session_result(slip)` helper — win if all legs hit, loss if any miss, push otherwise
- [ ] On settle, call `POST /api/rooms/[code]/settle` (move settle logic server-side if not already)
- [ ] Server-side settle writes `settled_sessions` for all members with profiles
- [ ] Create Supabase DB function `update_profile_stats(profile_id)` — recalculates wins/losses/roi from settled_sessions where is_ghost=false
- [ ] Call `update_profile_stats` after writing sessions

---

## Phase 3 — Follow System + Discovery + Invite Link

**DB:** migration_003 (follows)

Estimated: 2 days

### Task 3.1 — DB Migration

**Files:**
- Create: `supabase/migrations/20260625_follows.sql`

- [ ] Write migration_003 exactly as in the spec (follows table + RLS)
- [ ] Apply: `supabase db push`

### Task 3.2 — Follow Types

**Files:**
- Modify: `types/index.ts`

```ts
export type Follow = {
  follower_id: string
  following_id: string
  status: 'pending' | 'accepted'
  created_at: string
}
```

### Task 3.3 — Follow API Routes

**Files:**
- Create: `app/api/follow/route.ts` — `POST` to create follow request
- Create: `app/api/follow/[id]/accept/route.ts` — `POST` to accept
- Create: `app/api/follow/[id]/reject/route.ts` — `POST` to reject
- Create: `app/api/profile/[handle]/follows/route.ts` — `GET` mutual follows list

- [ ] Build all four routes with proper auth checks
- [ ] `POST /api/follow`: inserts `{follower_id: auth.uid(), following_id: target, status:'pending'}`
- [ ] `POST /api/follow/[id]/accept`: updates status to 'accepted', validates `following_id = auth.uid()`

### Task 3.4 — Post-Settle Follow Suggestions

**Files:**
- Modify: `components/screens/RoomSettle.tsx`

After the winner reveal section, add a "You just watched with..." row:
- Fetch other room members who have profiles (and are not already followed)
- Render avatar + handle + FOLLOW button per person
- FOLLOW calls `POST /api/follow`
- Row is dismissed after all are followed or user scrolls past

- [ ] Add follow suggestion section to settle screen
- [ ] Fetch member profiles on settle screen mount
- [ ] Filter out: self, already-followed, no-profile members
- [ ] Render suggestion row with FOLLOW buttons
- [ ] Optimistic update on FOLLOW tap (button → "REQUESTED")

### Task 3.5 — Username Search

**Files:**
- Create: `app/api/profile/search/route.ts` — `GET ?q=tom` returns matching profiles
- Create: `components/ui/ProfileSearch.tsx` — search input + results list

- [ ] API: `SELECT * FROM profiles WHERE handle ILIKE $1 OR display_name ILIKE $1 LIMIT 10`
- [ ] Privacy: only return profiles where `is_private = false` OR requester follows them
- [ ] Build search UI component — reused in Feed empty state and Profile tab

### Task 3.6 — Invite Link (Pregame)

**Files:**
- Modify: `components/screens/Pregame.tsx`

The SHARE button on the code card currently copies the code. Change it to share a URL.

- [ ] Generate URL: `${process.env.NEXT_PUBLIC_BASE_URL}/join/${room.code}`
- [ ] `navigator.share()` if available (mobile), clipboard copy as fallback
- [ ] `/join/[code]` route: `app/join/[code]/page.tsx` — redirects to home with `?code=ABC123`
- [ ] `JoinCreate.tsx`: read `initialCode` from search params (already exists per codebase survey), pre-fill the join input

---

## Phase 4 — Spectators + Ghost Slips

**DB:** migration_004 (members.role, slips.is_ghost/hypothetical_stake, rooms.shared_to_feed)

Estimated: 4–5 days (largest phase — new room role + new UI surface)

### Task 4.1 — DB Migration

**Files:**
- Create: `supabase/migrations/20260625_spectators.sql`

- [ ] Write migration_004 exactly as in the spec
- [ ] Update RLS on `slips` to allow spectators to insert ghost slips for rooms they're a member of
- [ ] Apply: `supabase db push`

### Task 4.2 — Types Update

**Files:**
- Modify: `types/index.ts`

- [ ] Add `role: 'player' | 'spectator'` to `Member` type
- [ ] Add `is_ghost: boolean`, `hypothetical_stake?: number` to `Slip` type
- [ ] Add `shared_to_feed: boolean` to `Room` type

### Task 4.3 — Spectator Join API

**Files:**
- Create: `app/api/rooms/[code]/spectate/route.ts` — `POST` to join as spectator

Different from `/join` — no code required, access is gated by follow + shared_to_feed.

```ts
// Access check:
// 1. room.shared_to_feed must be true
// 2. requester must follow at least one player in the room
// 3. room.status must be 'live'
```

- [ ] Build route with access checks
- [ ] Inserts member row with `role='spectator'`
- [ ] Returns room + all existing slips (for ghost slip builder)

### Task 4.4 — Feed-Sharing Toggle in Pregame

**Files:**
- Modify: `components/screens/Pregame.tsx`

Host sees a toggle: "Share to feed (allows spectators)" — off by default.

- [ ] Add toggle below the code card (host-only)
- [ ] `PATCH /api/rooms/[code]` to update `shared_to_feed`
- [ ] Once room goes live, toggle is locked (display-only)

### Task 4.5 — Ghost Slip Builder

**Files:**
- Create: `components/ui/GhostSlipBuilder.tsx` — bottom sheet

The builder shows all legs from all player slips, grouped by player. Only legs with `status='pending'` are selectable.

```
┌─────────────────────────────────┐
│ BUILD YOUR GHOST SLIP           │
│ Pick from legs in this room     │
├─────────────────────────────────┤
│ TOM (+5.2x)                     │
│ ○  Man Utd to win    +120       │
│ ○  BTTS              -110       │
├─────────────────────────────────┤
│ RICKY (+3.1x)                   │
│ ○  Over 2.5 goals    +105       │
├─────────────────────────────────┤
│ Hypothetical stake: [ $20   ]   │
│                                 │
│        LOCK IN GHOST            │
└─────────────────────────────────┘
```

- [ ] Build sheet with player groups + leg checkboxes
- [ ] Filter: only `status='pending'` legs shown
- [ ] Stake input: numeric, no currency validation (it's hypothetical)
- [ ] `LOCK IN GHOST` calls `POST /api/rooms/[code]/slips` with `is_ghost:true`
- [ ] Sheet closes, spectator appears in leaderboard

### Task 4.6 — Spectator Room View

**Files:**
- Modify: `components/screens/RoomHome.tsx`

Spectator sees the full room (slips, stats, chat) but cannot:
- Upload a real slip
- Access the slip upload CTA

Additional: sticky `BUILD YOUR GHOST SLIP` CTA at bottom if they haven't built a ghost slip yet.

- [ ] Detect `currentMember.role === 'spectator'`
- [ ] Hide slip upload CTA for spectators
- [ ] Show ghost slip builder CTA if `!spectatorHasGhostSlip`
- [ ] Ghost slip builder CTA opens `GhostSlipBuilder` sheet

### Task 4.7 — Ghost Slip Card in Leaderboard

**Files:**
- Modify: `components/screens/RoomHome.tsx`

Ghost slips on the leaderboard:
- 👻 icon where LEADER tag sits
- `GHOST` label (9px muted tag)
- Same ✓/✗/○ leg icons — same tracking, same resolution
- Card border: `C.border` (default, not lime/red)
- Muted multiplier text (not lime)

- [ ] In slip card render, detect `slip.is_ghost`
- [ ] Apply ghost-specific styling
- [ ] Sort: ghost slips render below real slips in the leaderboard

### Task 4.8 — Chat — Spectator Tag

**Files:**
- Modify: `components/chat/GroupChat.tsx`

Spectator messages: show 👻 before avatar initial (or as avatar overlay).

- [ ] Fetch sender's `role` from members when rendering message
- [ ] If `role === 'spectator'`, prepend 👻 to the sender name

### Task 4.9 — Ghost Leaderboard at Settle

**Files:**
- Modify: `components/screens/RoomSettle.tsx`

After the real pot standings, add a ghost leaderboard section.

```
GHOST LEADERBOARD
👻 Tom     x17.4  "You'd have won $348"
👻 Ricky   x8.2   "You'd have won $164"
```

- [ ] Filter slips into `realSlips` and `ghostSlips`
- [ ] Render ghost leaderboard below real standings
- [ ] Show hypothetical payout: `hypothetical_stake * mult`
- [ ] Note if a ghost slip beat all real slips ("Beat the room 👻")

### Task 4.10 — Ghost Highlight Posts

**Files:**
- Modify: `components/screens/RoomSettle.tsx`

Spectators see the same "Post this slip?" opt-in. Ghost posts set `is_ghost=true` on the post. Ghost stats excluded from `profile_stats`.

- [ ] Show post opt-in for spectators too
- [ ] Pass `is_ghost=true` when creating the post
- [ ] In `update_profile_stats`, add `WHERE is_ghost = false`

---

## Phase 5 — Highlight Posts

**DB:** migration_005 (posts, post_reactions, post_comments)

Estimated: 2–3 days

### Task 5.1 — DB Migration

**Files:**
- Create: `supabase/migrations/20260625_posts.sql`

- [ ] Write migration_005 exactly as in the spec
- [ ] Enable realtime on `post_reactions` and `post_comments`
- [ ] Apply: `supabase db push`

### Task 5.2 — Post Types

**Files:**
- Modify: `types/index.ts`

```ts
export type Post = {
  id: string
  profile_id: string
  session_id: string
  is_ghost: boolean
  pinned: boolean
  created_at: string
  // joined
  profile?: Profile
  session?: SettledSession
  reactions?: PostReaction[]
  comment_count?: number
}

export type PostReaction = {
  id: string
  post_id: string
  profile_id: string
  emoji: string
  created_at: string
}

export type PostComment = {
  id: string
  post_id: string
  profile_id: string
  content: string
  created_at: string
  profile?: Profile
}
```

### Task 5.3 — Post Opt-In at Settle

**Files:**
- Modify: `components/screens/RoomSettle.tsx`

After the winner reveal + follow suggestions:

```
┌─────────────────────────────────┐
│ POST THIS SLIP?                 │
│ Share it to your profile        │
│                                 │
│  [  SKIP  ]    [  SHARE  ]      │
└─────────────────────────────────┘
```

- [ ] Add post opt-in card after follow suggestions
- [ ] `SHARE` calls `POST /api/posts` with `session_id`
- [ ] `SKIP` dismisses, no post created
- [ ] One-time prompt — no reminder

### Task 5.4 — Post API Routes

**Files:**
- Create: `app/api/posts/route.ts` — `POST` to create post
- Create: `app/api/posts/[id]/route.ts` — `GET` single post with reactions + comments
- Create: `app/api/posts/[id]/reactions/route.ts` — `POST`/`DELETE` reactions
- Create: `app/api/posts/[id]/comments/route.ts` — `POST` to add comment, `GET` list

- [ ] Build all routes with RLS-respecting queries
- [ ] Reactions: upsert/delete on `(post_id, profile_id, emoji)` unique constraint
- [ ] Comments: insert only, no update/delete (per spec)

### Task 5.5 — Highlight Card Component

**Files:**
- Create: `components/ui/HighlightCard.tsx`

Per spec:
- `surface` outer card + 2px lime top border
- `card` inner bg for legs
- Legs: ✓/✗ icons, `limeDarker` bg for hits, `redDark` for misses
- Multiplier hero: lime if won, muted if dead
- Game badge(s)
- Reaction strip (6 emojis): 🔥💀🎉😭👀🤣
- Comment count
- `GHOST` tag if `is_ghost`
- Profile avatar + handle + timestamp

- [ ] Build component
- [ ] Reaction tap: toggle reaction via API, optimistic update
- [ ] Tapping card (in feed): expands to full view + comments

### Task 5.6 — Profile Posts Tab

**Files:**
- Modify: `components/screens/Profile.tsx`
- Modify: `components/screens/PublicProfile.tsx`

- [ ] Fetch posts for profile via `GET /api/profile/[handle]/posts`
- [ ] Render grid of `HighlightCard` components
- [ ] Pin button (own profile only): `PATCH /api/posts/[id]` to set `pinned=true`
- [ ] Pinned post appears at top of profile above the tab bar

---

## Phase 6 — Feed Screen

**No new DB tables. Queries over existing tables.**

Estimated: 3 days

### Task 6.1 — Feed Queries

**Files:**
- Create: `app/api/feed/live/route.ts`
- Create: `app/api/feed/recent/route.ts`

**LIVE query:**
```sql
SELECT r.*, array_agg(p.*) as players
FROM rooms r
JOIN members m ON m.room_id = r.id AND m.role = 'player'
JOIN profiles p ON p.id = m.user_id  -- requires profiles.id = auth.users.id
WHERE r.shared_to_feed = true
  AND r.status = 'live'
  AND EXISTS (
    SELECT 1 FROM follows f
    WHERE f.follower_id = auth.uid()
      AND f.following_id = p.id
      AND f.status = 'accepted'
  )
ORDER BY r.created_at DESC
```

**RECENT query:**
```sql
SELECT po.*, pr.*, ss.*
FROM posts po
JOIN profiles pr ON pr.id = po.profile_id
JOIN settled_sessions ss ON ss.id = po.session_id
JOIN follows f ON f.following_id = po.profile_id
WHERE f.follower_id = auth.uid()
  AND f.status = 'accepted'
  AND po.created_at > now() - interval '48 hours'
ORDER BY po.created_at DESC
```

- [ ] Build both API routes
- [ ] Add indexes: `follows(follower_id, status)`, `rooms(shared_to_feed, status)`, `posts(created_at)`

### Task 6.2 — LiveSessionCard Component

**Files:**
- Create: `components/ui/LiveSessionCard.tsx`

Per spec:
- Profile avatar(s) of players
- Game badge: team codes + score + status
- Slip summary: N/M legs hit, multiplier alive/DEAD/WON
- Spectator count: "👻 2 watching" (muted, bottom right)
- Social proof: "3 people you follow are betting Man Utd" — shown once per game at the top of the list

- [ ] Build component
- [ ] Tapping: calls `POST /api/rooms/[code]/spectate`, then navigates to `/room/[code]`

### Task 6.3 — Feed Screen

**Files:**
- Create: `components/screens/Feed.tsx`
- Modify: `app/feed/page.tsx`

- [ ] LIVE / RECENT pill toggle (active: lime fill, inactive: ghost)
- [ ] LIVE tab: list of `LiveSessionCard` — poll every 30s
- [ ] RECENT tab: list of `HighlightCard`
- [ ] Empty states per state per spec
- [ ] ProfileSearch component accessible from empty states
- [ ] Pull-to-refresh on both tabs

---

## Phase 7 — Squad Hub

**DB:** migration_006 (squads, squad_members, settled_sessions.squad_id)

Estimated: 2–3 days

### Task 7.1 — DB Migration

**Files:**
- Create: `supabase/migrations/20260625_squads.sql`

- [ ] Write migration_006 exactly as in the spec
- [ ] Apply: `supabase db push`

### Task 7.2 — Squad Types

**Files:**
- Modify: `types/index.ts`

```ts
export type Squad = {
  id: string
  name: string
  created_by: string
  created_at: string
  // joined
  members?: Profile[]
  session_count?: number
}
```

### Task 7.3 — Squad API Routes

**Files:**
- Create: `app/api/squads/route.ts` — `POST` to create, `GET` to list mine
- Create: `app/api/squads/[id]/route.ts` — `GET` squad + members + sessions
- Create: `app/api/squads/[id]/invite/route.ts` — `POST` to invite by handle

- [ ] Cap enforcement: check squad count ≤ 5 before creating
- [ ] Invite: find profile by handle, add to squad_members
- [ ] Auto-post sessions: when `settled_sessions` row is written (Phase 2.7), set `squad_id` for all squads that contain the settling room's members

### Task 7.4 — Squad Auto-Post on Settle

**Files:**
- Modify: `app/api/rooms/[code]/settle/route.ts`

- [ ] After writing settled_sessions, find squads where all squad members overlap with room members
- [ ] Set `squad_id` on the relevant settled_session rows

### Task 7.5 — Squad Hub Screen

**Files:**
- Create: `components/screens/SquadHub.tsx`
- Create: `app/squad/[id]/page.tsx`

Elements:
- Header: squad name + member count
- Member row: avatars + handles (tappable → profile)
- Session history: newest first, date + game(s) + winner + result
- INVITE button (adds member by handle)

- [ ] Build screen
- [ ] Session history list with settled session data
- [ ] Invite flow: handle search → confirm → `POST /api/squads/[id]/invite`

### Task 7.6 — Squad Pills on Profile

**Files:**
- Modify: `components/screens/Profile.tsx`

- [ ] Fetch user's squads
- [ ] Render squad pills: `surface2` bg, `borderAccent` border, UPPERCASE 9px name
- [ ] Each pill taps → `/squad/[id]`
- [ ] "NEW SQUAD" pill at end (+ icon)

---

## Phase 8 — Push Notifications (Deferred)

**Not in V1 of community layer. Build when native app timeline is confirmed.**

**When ready, implement:**
- `lib/notifications.ts` — abstraction layer over Web Push / Expo Notifications
- Supabase Edge Function: `notify-on-follow-request`
- Supabase Edge Function: `notify-on-session-invite`
- Supabase Edge Function: `notify-on-reaction-comment`
- Supabase Edge Function: `notify-room-elimination`
- Service worker registration for Web Push (web-only path)

---

## Build Sequence Summary

```
Phase 0 ── V1 polish         (no DB)          2–3 days
Phase 1 ── Navigation shell  (no DB)          1 day
Phase 2 ── Identity/profiles (001, 002)       3–4 days
Phase 3 ── Follows/discovery (003)            2 days
Phase 4 ── Spectators/ghost  (004)            4–5 days
Phase 5 ── Highlight posts   (005)            2–3 days
Phase 6 ── Feed              (no new DB)      3 days
Phase 7 ── Squad hub         (006)            2–3 days
Phase 8 ── Push notifs       (deferred)       —
```

Total estimated: ~20–24 days of focused implementation

---

## Screens Still Needing Mockups

**Design must precede code for these surfaces.** Do not start Phase 4 or Phase 6 without mockups for the items in those phases.

| Surface | Blocks |
|---|---|
| Bottom nav — 3 tab design | Phase 1 |
| Parlay dead card (in-room) | Phase 0 |
| Spectator read-only room view | Phase 4 |
| Ghost slip builder sheet | Phase 4 |
| Ghost slip card in leaderboard | Phase 4 |
| Ghost leaderboard at settle | Phase 4 |
| Feed screen — LIVE state | Phase 6 |
| Feed screen — RECENT state | Phase 6 |
| LiveSessionCard unit | Phase 6 |
| HighlightCard unit | Phase 5 + 6 |
| Empty states (feed / profile / new user) | Phase 6 |
| Session invite flow (share sheet) | Phase 3 |

---

## Risk Register

| Risk | Phase | Mitigation |
|---|---|---|
| Ghost slip leg-picker is more UI than expected | 4 | Budget a full screen, not a sheet — it's the centrepiece of spectator onboarding |
| Spectator RLS is subtle (follow-gated room access) | 4 | Write and test the RLS policy with 3 separate accounts before building UI |
| Anonymous session doesn't persist → lost profile | 2 | Persist auth token in localStorage; `getOrCreateProfile` is idempotent |
| Parlay API suspended → no CLV | 2 | Show `—`, don't block profile launch |
| Feed query performance at scale | 6 | Add indexes at Phase 6 startup before wiring UI |
| Ghost slips polluting real stats | 4, 5 | `WHERE is_ghost = false` in `update_profile_stats` — enforce at DB function, not just display |
| Handle collision on auto-generate | 2 | `ensureUniqueHandle` retries with suffix — test with common names |
