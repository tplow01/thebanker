# theBanker — Implementation Tasks

Decisions locked 2026-06-03. Work through sprints in order — each is shippable on its own.

---

## Sprint 1 · Pregame Lobby Restructure

- [x] Reorder pregame screen: Code card → Match → Pot → Slip CTA → Who's in → Start
- [x] Code card: SHARE WITH SQUAD (¾ width, solid lime, left) + ⎘ COPY (¼ width, outline, right)
- [x] COPY button: flips to "✓ COPIED" on tap, reverts after 2s
- [x] START button: locked/dimmed until host has their own slip in; unlocks to START SESSION →
- [x] Host bottom bar (pregame): Chat | + ADD SLIP (outline) | START 🔒
- [x] Name prompt fires on first action (join or create) — not on app open
- [x] Contextual tooltip on join screen (first time only): "Enter the 6-digit code your host shared"
- [x] Contextual tooltip on slip upload (first time only): "Screenshot your betslip from your sportsbook app"

---

## Sprint 2 · Live Room

- [x] Pill tabs: SLIPS / STATS / CHAT — lime filled background on active
- [x] Slip card header: name + hit/miss dashes + multiplier on one row
- [x] All legs always expanded below header — no tap to expand
- [x] Pending legs show live stat inline (e.g. "1 / 2 shots")
- [x] Quick-react strip (🔥 💀 😬 🎉 🤞) in bottom bar on SLIPS tab
- [x] Chat tab: full message feed, attributed to member name + coloured avatar initial
- [x] Empty state — no slip yet: personality copy "You're watching empty-handed 👀" + ADD SLIP CTA
- [x] Empty state — chat empty: "Dead silent in here 🦗"
- [x] Empty state — stats loading: shimmer skeleton placeholders
- [x] Empty state — waiting for others (pregame): shimmer + "Waiting for X more slips" pill
- [x] Bottom bar live (no slip yet): Chat | + ADD SLIP NOW (lime, urgent)
- [x] Bottom bar live (guest, slip in): Chat only

---

## Sprint 3 · Score Card & Navigation

- [x] Score update micro-interaction: new digit scales 1.3× + turns lime, settles to white ~600ms
- [x] Score card border flashes once on goal
- [x] Goal toast: "⚽ Goal — ARS 1-0" — slides from top, 4s dismiss
- [x] Leg hit: card border pulses lime → holds lime tint; header dash flips grey→lime
- [x] Leg miss: same pattern in red
- [x] Miss toast: slides from top in red, 4s dismiss
- [x] Transforming bottom bar pattern across all screens
- [x] SETTLE button appears inline in score card when match hits FINAL — not before
- [x] Host LEAVE button → confirmation sheet: "End the session? This will settle the lobby." → SETTLE & LEAVE / Cancel
- [x] Guest LEAVE → simple "Leave room?" confirmation only

---

## Sprint 4 · Settle Screen

- [ ] Winner hero: crown, name, pot amount as hero at top
- [ ] Standings list: each row has name + leg dashes (wider rectangles, lime=hit red=miss) + multiplier
- [ ] Settle flow end-to-end: host confirms → room status → settle screen for all members

---

## Sprint 5 · Polish & Onboarding

- [ ] Page loader: full lime screen, single centred letter cycling B→$→A→$→N→$→K→$→E→$→R→$ at 160ms — shown for min 1.5s when room transitions live→settled
- [ ] Slip empty state: remove dashed box, float 👀 + text on dark bg (no container), matching chat empty state style
- [ ] Bottom bar with slip (SLIPS tab): YOUR SLIP (¾ width, lime) + EDIT (¼ width, outline) — YOUR SLIP opens a sheet with full leg breakdown, EDIT calls existing onAddSlip
- [ ] Reaction tap animation: emoji bounces 1.4×, lime tint on selected, count slides up
- [ ] Sport icon on score card and game cards (⚽ soccer, 🏀 NBA) — no colour changes
- [ ] "Game Stats" label for basketball rooms (already in code — verify it's consistent everywhere)
- [ ] Contextual tooltip on going live (first time only)
- [x] Live player stats in PLAYER STATS tab: box-score rows per player (PTS/REB/AST/3PM/BLK/STL/TO), slip-player highlight with lime/red, member avatar chips
- [ ] QA full session flow end-to-end: create → join → upload slip → live → settle

---

## Sprint 6 · Universal Slips + Multi-Sport (Phase 1)

Dated 2026-07-12.

- [x] Sport registry (`lib/sports/registry.ts`)
- [x] Universal ESPN provider (`lib/espn.ts`)
- [x] Live-stats route `/api/live-stats/espn/[sport]/[gameId]`
- [x] NFL/MLB game discovery + picker tabs
- [x] Universal parser vision actions + unknown-book rule
- [x] LIVE/FINAL GRADE/MANUAL grade-tier badges

**Known Phase 1 limitations (follow-ups):**
- [ ] Registry sports have no pregame lineup source — player legs match by name at grade time
- [ ] NFL/MLB picker cards show no odds yet
- [ ] total_bases has no live stat source — parses to MANUAL tier; find a TB data source or derive from play-by-play
