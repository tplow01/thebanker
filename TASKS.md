# theBanker — Implementation Tasks

Decisions locked 2026-06-03. Work through sprints in order — each is shippable on its own.

---

## Sprint 1 · Pregame Lobby Restructure

- [ ] Reorder pregame screen: Code card → Match → Pot → Slip CTA → Who's in → Start
- [ ] Code card: SHARE WITH SQUAD (¾ width, solid lime, left) + ⎘ COPY (¼ width, outline, right)
- [ ] COPY button: flips to "✓ COPIED" on tap, reverts after 2s
- [ ] START button: locked/dimmed until host has their own slip in; unlocks to START SESSION →
- [ ] Host bottom bar (pregame): Chat | + ADD SLIP (outline) | START 🔒
- [ ] Name prompt fires on first action (join or create) — not on app open
- [ ] Contextual tooltip on join screen (first time only): "Enter the 6-digit code your host shared"
- [ ] Contextual tooltip on slip upload (first time only): "Screenshot your betslip from your sportsbook app"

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

- [ ] Score update micro-interaction: new digit scales 1.3× + turns lime, settles to white ~600ms
- [ ] Score card border flashes once on goal
- [ ] Goal toast: "⚽ Goal — Saka 32' · Thomas leg hits" — slides from top, 4s dismiss
- [ ] Leg hit: card border pulses lime → holds lime tint; header dash flips grey→lime
- [ ] Leg miss: same pattern in red
- [ ] Miss toast: slides from top in red, 4s dismiss
- [ ] Transforming bottom bar pattern across all screens
- [ ] SETTLE button appears inline in score card when match hits FINAL — not before
- [ ] Host LEAVE button → confirmation sheet: "End the session? This will settle the lobby." → SETTLE & LEAVE / Cancel
- [ ] Guest LEAVE → simple "Leave room?" confirmation only

---

## Sprint 4 · Settle Screen

- [ ] Winner hero: crown, name, pot amount as hero at top
- [ ] Standings list: each row has name + leg dashes (wider rectangles, lime=hit red=miss) + multiplier
- [ ] Settle flow end-to-end: host confirms → room status → settle screen for all members

---

## Sprint 5 · Polish & Onboarding

- [ ] Reaction tap animation: emoji bounces 1.4×, lime tint on selected, count slides up
- [ ] Sport icon on score card and game cards (⚽ soccer, 🏀 NBA) — no colour changes
- [ ] "Game Stats" label for basketball rooms (already in code — verify it's consistent everywhere)
- [ ] Contextual tooltip on going live (first time only)
- [ ] QA full session flow end-to-end: create → join → upload slip → live → settle
