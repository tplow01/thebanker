# theBanker V2 — Community Layer Design Spec

**Date:** 2026-06-25  
**Branch:** `claude/thebanker-v2-plan-2e201z`  
**Status:** All decisions locked. Source of truth for the V2 build.

---

## What V2 Is

V2 adds a community layer on top of the existing room experience. Architecture is profile-first, feed as aggregation. Every piece of content traces back to a bettor profile. The feed aggregates people you follow. Squads are named groups with shared session history.

The core room experience is unchanged. V2 wraps it in a social layer and adds Spectators as a new first-class room role.

---

## Design System Constraints (Never Break)

- `R.base = 4px` always — never 8px, never rounded bubbles
- One accent colour: lime `#c3f400` only — nothing else gets colour treatment
- UPPERCASE buttons, `trackingCaps` letter-spacing throughout
- No gradient text, no glassmorphism, no side-stripe borders, no blue
- Space Grotesk throughout
- Leg icons: `✓` / `✗` / `○` — text symbols only
- Label tags: `fontSize:9, fontWeight:700, letterSpacing:'0.5px', borderRadius:3, padding:'2px 5px'`
- Reaction pills: `borderRadius:4, padding:'2px 6px', fontSize:11`

---

## Navigation

Three persistent tabs outside a live room:

```
HOME · FEED · PROFILE
```

- **HOME** — existing room join/create experience
- **FEED** — community feed with LIVE / RECENT inner toggle
- **PROFILE** — your own profile

Bottom bar hides when inside a live room (`/room/[code]`) — room has its own context-driven bottom bar (existing behaviour unchanged).

Active tab: lime underline + lime icon. Inactive: muted. No labels — icons only on mobile, icons + labels on ≥375px.

---

## V1 Polish (Required Before V2 Ships)

### Parlay Dead State

When any leg in a parlay misses:

- Card background → `redDark` (`#2a1515`)
- Header: `✗` icon + `DEAD` label in `red` (`#ffb4ab`)
- Multiplier: struck out or replaced with `DEAD`
- Remaining pending legs visible but muted — shows what killed it and what would've been
- Leaderboard position drops immediately (no waiting for settle)

### Squad Pot Removal from Live Room

Remove the squad pot banner from `RoomHome.tsx` entirely. Pot appears in pregame lobby and settle screen only. Frees prime real estate for the multiplier tension.

### Blue Stat Bars Fix

Blue is not in the token set. In possession/shots stats:
- Left/home team bar: `lime` (unchanged)
- Right/away team bar: `muted` (`#c8c6c5`)

### LOCKED Label on Legs

Replace with 9px muted text. Same position, same meaning, zero visual competition with game badge and odds.

### Leg Metadata Density

Current: `ARG·AUT · +1400 · GAME · ARG · LOCKED` — five items at the same size.

Fixed: game badge and odds stay full size. Everything else (team context, status text) drops to 9px muted.

### Slip Card Header

Name + dashes + multiplier on one line. No collapse toggle — all legs always expanded.

---

## Profiles

### What a Profile Shows

| Element | Spec |
|---|---|
| Handle | `@username` — auto-generated from display name on first settle, editable in settings |
| Display name | Free text |
| Avatar | 60px circle, `limeDarker` bg, lime initial (first letter of display name), `borderAccent` border |
| Bio | Free text, one line |
| Mutual follows | "Followed by Tom, Ricky + 1 more" — no follower counts ever |
| Stats strip | W-L / ROI% / CLV — lime for positive numbers |
| Form strip | Last 5 bets as squares: 24px, R=2px, `limeDarker` bg = win, `redDark` bg = loss, `surface2` bg = push |
| Squad pills | Groups this person is in — `surface2` bg, `borderAccent` border, UPPERCASE 9px labels |
| Pinned highlight | One manually pinned post, reactions + comments |
| Posts tab | Public highlight bets (opt-in) |
| Sessions tab | Full settled session history |

### Privacy Model

- Profiles private by default
- **Pre-follow visible:** handle, bio, stats strip
- **Post-follow visible:** posts tab, sessions tab, full history
- Following is request-based (Instagram-style approval)
- Follow requests managed in notifications
- If profile goes private: highlight posts disappear from followers' feeds; squad sessions stay

### Handle Generation

- Auto-generated on first session settle: display name → handle (tom → `@tom`, `@tom2` if taken)
- User can edit in profile settings at any time
- No prompt during room join flow — zero friction

### Stats

- ROI auto-calculated from settled sessions
- CLV auto-calculated when opening price stored at upload and closing price available via Parlay API; shows `—` when unavailable (API suspended or price not captured)
- Deleting a session does NOT update stats — prevents gaming
- Ghost slip sessions excluded from all stats

---

## Follow System + Discovery

### Following Model

- Request-based following
- No follower counts shown anywhere — mutual follows only ("Followed by X, Y + N more")
- Accepting a follow = bilateral mutual display

### Discovery

**Primary:** Suggested follows appear at the bottom of the settle screen — "You just watched with..." — showing other room members who have profiles. Subtle, not a forced gate. One row, avatar + handle, FOLLOW button.

**Secondary:** Username search (handle search). Accessible from the Feed screen empty state and the Profile tab.

**Session invite:** When you share a room invite to someone and they join, that person appears in the post-settle follow suggestions. No auto-follow — suggestion only.

### Invite Link

Format: `thebanker.app/join/ABC123`

Mechanics:
- Host taps SHARE (existing pregame code card)
- Generates a URL that deep-links to home screen with the 6-digit code pre-filled
- Works for non-users (lands them on home, code pre-filled, join flow starts)
- In-app notification also sent if recipient has the app

---

## Spectators + Ghost Slips

### The Two Roles

| Role | Slip | Money | Leaderboard |
|---|---|---|---|
| **PLAYER** | Real slip, uploaded via OCR | Yes — competes for pot | Real leaderboard |
| **SPECTATOR** | Ghost slip — built from existing legs | Hypothetical stake only | Ghost leaderboard |

### Access Gate

A room is either private (default) or shared to feed. This is one decision with one gate:

- **Private** (default): only people with the code can join; no spectators from feed
- **Shared to feed**: appears in followers' LIVE tab; followers can tap in as spectators

Host controls this toggle in the pregame lobby. Once live, the setting is locked.

### Spectator Entry Flow

1. Follower sees a LIVE card in the feed
2. Taps card → enters the room directly in **spectator read-only mode**
3. Inside the room, a sticky CTA at the bottom: `BUILD YOUR GHOST SLIP` (lime, outline button)
4. Tapping CTA opens the ghost slip builder sheet

### Ghost Slip Builder

A bottom sheet showing all legs from all players, grouped by player.

- Only legs with `status='pending'` at join time are selectable (no cherry-picking resolved legs)
- Spectator picks a subset — can mix across players
- Sets a hypothetical stake (number input, no real money)
- Taps `LOCK IN GHOST` → slip is submitted, sheet closes, spectator is now in the leaderboard

Rules:
- Spectator can only build one ghost slip
- Can edit while legs are still pending
- Once all legs resolve, ghost slip is locked

### Ghost Slip In-Room Rendering

Ghost slips appear on the leaderboard with:
- 👻 icon where the LEADER tag sits
- `GHOST` label (9px muted tag) instead of position number
- Same leg expansion, same ✓/✗/○ icons
- Muted card border (not lime like leader, not red like dead)

### Chat

Merged with players. Spectator messages show 👻 prefix on avatar/name. Same channel, same energy.

### At Settle — Two Standings

**Players:** existing real pot settlement flow unchanged.

**Ghost leaderboard:** appears below the real standings.
- "Your ghost slip: x17.4 · You'd have won $348" (for each spectator individually)
- Ghost can beat real slips — that's a feature. The content is "I should've been in this room for real."

### Ghost Highlight Posts

Spectators can post their ghost slip as a highlight. Tagged `GHOST` on the card. Ghost stats are excluded from real W-L / ROI calculations. A separate ghost record exists.

---

## Feed

### LIVE Tab

- Active sessions from people you follow, where the room is `shared_to_feed = true`
- Chronological (newest activity first)
- **Social proof:** "3 people you follow are betting Man Utd tonight" — not a spectator count

**LiveSessionCard unit:**
- Profile avatar(s) of players in the room
- Game badge: team codes + score + status (LIVE, HT, 45')
- Slip summary: N/M legs hit, multiplier still alive / DEAD / WON
- Spectator count: "👻 2 watching" (bottom right, muted)
- Tapping → spectator entry flow (enter room first, ghost slip builder inside)

### RECENT Tab

- Settled highlight posts from people you follow, last 48 hours
- Chronological

**HighlightCard unit:**
- Profile avatar + handle + timestamp
- `surface` outer card + `2px lime top border`
- `card` inner background for legs
- Legs: ✓/✗ icons + leg text, `limeDarker` bg for hits, `redDark` for misses
- Multiplier hero: large number, lime if won, muted if dead
- Game badge(s)
- Reaction strip (6 emojis): `🔥💀🎉😭👀🤣`
- Comment count
- GHOST tag (9px muted) if ghost slip

Tapping → expands to full slip card + flat comment list below.

### Posting Rules

- Sharing a room to feed = host decision, pregame only
- Sharing to feed = granting spectator access. One decision, one gate.
- Highlight posts = opt-in after settle by any participant (player or spectator)
- Rooms not shared to feed = completely private

### Empty States

| State | Copy |
|---|---|
| Zero follows, LIVE tab | "Nobody to watch yet. Share your room code to find your crew." + COPY CODE CTA |
| Has follows, no live sessions | "Everyone's on the sofa right now 👀" — no CTA |
| Has follows, no recent posts | "Nothing posted in the last 48 hours" — no CTA |
| New user, first time | "Follow people from your next session to see their bets here." |

---

## Highlight Posts

- Any settled bet — not just wins
- Slip card only — no caption field
- Lives on profile forever — no expiry
- Post-settlement only — not mid-match
- React and comment only — no reshare
- Comments: flat list, no deletion (either side)
- One post per settled session per participant

**Opt-in flow at settle:**
After the winner reveal, a card appears: "Post this slip?" with `SHARE` (lime) and `SKIP` (ghost) buttons. No second prompt, no reminder.

---

## Squads

- Private
- Cap: 5 squads per user (enforced at API level)
- Name: yes
- Colour: skipped for V1
- Avatar: skipped for V1
- Squad home screen: session history (newest first)
- Sessions auto-post to squad feed when they settle
- Squad content is separate from public feed (not visible to followers outside the squad)

**Squad home screen elements:**
- Header: squad name + member count
- Member row: avatars + handles
- Session history list: date, game(s), winner, result

**Creating a squad:**
From Profile screen → "NEW SQUAD" button → name input → invite via handle search → done.

---

## Notifications

### Push triggers

- Session invite received
- Follow request received
- React or comment on your highlight post
- Room-wide elimination: all slips in a room are dead ("Everyone's out 💀")

### Not triggered by push

- Individual leg hits (spoiler risk)
- Score updates

### Platform Note

Web Push API for now. Design push hooks to be swappable when native app (iOS/Android) ships. Use an abstraction layer (`lib/notifications.ts`) — never call `navigator.serviceWorker` directly in component code.

---

## Tapping Behaviour (Full Reference)

| Element | Action |
|---|---|
| LIVE feed card | Enter room as spectator (read-only first, ghost slip builder inside) |
| RECENT highlight card | Expand full slip card + comments below |
| Name / avatar anywhere | Goes to that person's profile |
| Ghost slip at settle | Ghost leaderboard reveal ("You'd have won $X") |
| Follow suggestion (post-settle) | Sends follow request |
| Squad pill on profile | Goes to squad hub screen |

---

## DB Schema (All New Tables)

### migration_001 — profiles

```sql
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  handle text UNIQUE NOT NULL,
  display_name text NOT NULL,
  bio text,
  is_private boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE profile_stats (
  profile_id uuid PRIMARY KEY REFERENCES profiles(id),
  wins int DEFAULT 0,
  losses int DEFAULT 0,
  pushes int DEFAULT 0,
  roi_pct numeric(6,2) DEFAULT 0,
  clv_avg numeric(6,2),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles readable by authenticated" ON profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles editable by owner" ON profiles
  FOR ALL TO authenticated USING (auth.uid() = id);
```

### migration_002 — settled_sessions

```sql
CREATE TABLE settled_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES rooms(id),
  profile_id uuid REFERENCES profiles(id),
  result text CHECK (result IN ('win','loss','push')),
  legs jsonb NOT NULL,
  mult numeric(8,2),
  wager numeric(8,2),
  payout numeric(8,2),
  games jsonb NOT NULL,
  is_ghost boolean DEFAULT false,
  is_public boolean DEFAULT false,
  squad_id uuid,
  settled_at timestamptz DEFAULT now()
);

-- RLS: owner can always read; followers can read if not is_private
ALTER TABLE settled_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions readable by owner" ON settled_sessions
  FOR SELECT TO authenticated USING (profile_id = auth.uid());
```

### migration_003 — follows

```sql
CREATE TABLE follows (
  follower_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  status text DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "follows readable by participants" ON follows
  FOR SELECT TO authenticated
  USING (follower_id = auth.uid() OR following_id = auth.uid());
CREATE POLICY "follows creatable by follower" ON follows
  FOR INSERT TO authenticated WITH CHECK (follower_id = auth.uid());
CREATE POLICY "follows updatable by following" ON follows
  FOR UPDATE TO authenticated USING (following_id = auth.uid());
```

### migration_004 — spectators

```sql
-- members gains a role column
ALTER TABLE members ADD COLUMN role text DEFAULT 'player'
  CHECK (role IN ('player','spectator'));

-- slips gains ghost fields
ALTER TABLE slips ADD COLUMN is_ghost boolean DEFAULT false;
ALTER TABLE slips ADD COLUMN hypothetical_stake numeric;

-- rooms gains feed-sharing flag
ALTER TABLE rooms ADD COLUMN shared_to_feed boolean DEFAULT false;

-- index for feed query
CREATE INDEX rooms_shared_live_idx ON rooms(shared_to_feed, status)
  WHERE shared_to_feed = true AND status = 'live';
```

### migration_005 — posts

```sql
CREATE TABLE posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES profiles(id),
  session_id uuid REFERENCES settled_sessions(id),
  is_ghost boolean DEFAULT false,
  pinned boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles(id),
  emoji text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (post_id, profile_id, emoji)
);

CREATE TABLE post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles(id),
  content text NOT NULL CHECK (char_length(content) <= 280),
  created_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "posts readable by followers or owner" ON posts
  FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM follows
      WHERE follower_id = auth.uid()
        AND following_id = posts.profile_id
        AND status = 'accepted'
    )
  );
```

### migration_006 — squads

```sql
CREATE TABLE squads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE squad_members (
  squad_id uuid REFERENCES squads(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  PRIMARY KEY (squad_id, profile_id)
);

-- Add squad_id to settled_sessions
ALTER TABLE settled_sessions ADD CONSTRAINT settled_sessions_squad_id_fkey
  FOREIGN KEY (squad_id) REFERENCES squads(id);

-- RLS
ALTER TABLE squads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "squads readable by members" ON squads
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM squad_members WHERE squad_id = squads.id AND profile_id = auth.uid())
  );
```

---

## Screens Still Needing Mockups

The following surfaces have no design mockups yet. Code cannot lead design for these:

1. Feed screen — LIVE state
2. Feed screen — RECENT state
3. LiveSessionCard unit
4. HighlightCard unit
5. Parlay dead card (in-room)
6. Ghost slip card — in-room (leaderboard position)
7. Ghost slip builder sheet
8. Ghost leaderboard at settle
9. Empty states (feed, profile, new user)
10. Bottom nav — 3 tab design
11. Session invite flow (pregame share sheet)
12. Spectator read-only room view (how it differs from participant view)
