# theBanker — Full Project Briefing
> Stable project context for agents. Last updated: 2026-07-12 (multi-sport Phase 1).
> Canon for decisions and constraints: `context/strategy.md`. Status ledger: `TASKS.md`. Design values: `lib/tokens.ts`. This doc points at those; it does not override them.

---

## What theBanker is

A real-time betslip tracker for squads. The core insight: betting is social, but apps are built for individuals. theBanker makes the betslip a shared experience — everyone in the room watches each leg hit or miss together, live.

**The loop:**
1. Host creates a room → gets a 6-digit code
2. Shares code to the group chat → friends join
3. Everyone uploads their betslip (OCR photo)
4. Host hits START → legs track live against real match stats
5. Room settles when all games hit FINAL (or host ends it early)

**Zero friction:** No accounts needed to join. Only prompt is a name, on first action only.

**Testing history:**
- Round 1 (Man Utd v Brentford): OCR failed, users skipped confirmation, bets couldn't be tracked — broke the product
- Round 2 (Arsenal v Atletico): OCR worked, but a boring 1-0 game made the app feel stale — product lives or dies with the match

---

## Stack

- **Frontend:** Next.js 16.2.4 (app router), React 19, TypeScript, Tailwind v4
- **Backend:** Supabase (Postgres + Realtime + anon auth)
- **Live stats:** Sportmonks (primary, soccer), theStatsAPI (NBA), ESPN Soccer (World Cup), SportsGameOdds (odds/game picker), `lib/espn.ts` (NFL/MLB universal provider). API-Football and Sportradar removed 2026-07-12 — see provider table in `context/strategy.md`.
- **OCR:** Anthropic SDK (Claude-powered slip parsing)
- **Design:** Dark `#131313` bg, lime `#c3f400` accent, Space Grotesk font

---

## Design System (source of truth: `lib/tokens.ts`)

All colour, type, spacing, radius, easing and z-index values live in `lib/tokens.ts` (exports `C`, `T`, `S`, `R`, `E`, `Z`, `SF`). Read that file — do not rely on copied values in docs. Rules and rationale: `DESIGN.md`. Headline reminders: lime `#c3f400` is the only accent, `R.base = 4px` is the default radius (never 8–10px without justification), font is Space Grotesk.

**Component vocabulary (memorise these):**
- **Button:** UPPERCASE text, `letterSpacing: trackingCaps`. Primary = lime bg + limeDark text. Ghost = transparent + border. Outline = limeOutline border + white text.
- **Card:** `elevation='inset'` → card bg (#0e0e0e) + border. `elevation='base'` → surface bg (#1e1e1e) + border.
- **Label tags:** `fontSize:9, fontWeight:700, letterSpacing:'0.5px', borderRadius:3, padding:'2px 5px'`, surface2 bg + borderAccent border.
- **Leg icons:** `✓` (hit) / `✗` (miss) / `○` (pending) — text symbols, NOT dots or images.
- **Reaction pills:** `borderRadius:4, padding:'2px 6px', fontSize:11`.
- **Filter buttons (active):** lime fill + limeDark text, borderRadius:4.

**Brand:** Slick. Minimal. Smart. Cash App energy. Numbers are the hero, UI stays out of the way. Anti-references: Instagram warmth, Bet365 density, fintech dashboard sterility.

---

## What's Already Built

### Screens
| Screen | Status |
|---|---|
| Home (JoinCreate) | Live — join-first layout |
| GamePicker | Live — rich game cards |
| Pregame lobby | Live — code card, who's in, pot, slip CTA |
| UploadBet | Live — OCR photo upload + Claude parsing |
| RoomHome | Live — score carousel + pill tabs (SLIPS / STATS / CHAT) |
| RoomSettle | Live — winner hero + final standings |

### Live Tracking (Multi-game, Phase 3+4 complete)
- Legs resolve hit/miss automatically via Sportmonks live stats, polled every 20s
- Multi-game rooms supported — N fixtures tracked simultaneously
- Score cards: compact horizontal scroll rail on mobile, flat even row on desktop
- **D1 mini-scoreboard rail** chosen (2026-06-20): each game = self-contained scoreboard with status + team codes + scores. Stats (POSS/SOT etc.) moved to STATS tab.
- Focused game index drives both carousel and STATS tab game-switcher
- Each slip leg shows `HOME·AWAY` badge when N>1 games

### Settle Model (revised and live)
- Triggers when ALL games FINAL **OR** no slip has a pending leg
- On ready: frozen "FINAL — review" banner in SLIPS tab, winner shown
- Host taps CONFIRM & CLOSE (calls existing `handleSettle`)
- Host LEAVE sheet has "End session & settle now" with warning when parlays still live
- Settle CTA is **never** on the score card, **never** in the bottom bar permanently

### Parlays (new — this changes the product)
The parlay type model is fully built (`lib/parlay.ts`): sports, markets, props, bookmakers, outcomes with decimal prices. API route `/api/parlay/props` is live. Multi-leg parlay slips can now be uploaded, parsed, and tracked.

**What parlays unlock:**
- Each leg resolves in sequence, accumulator tension builds
- Running multiplier display as legs hit
- "Parlay dead" state when first leg misses (the whole slip is toast)
- Player prop tracking within a parlay (O/U lines, bookmaker markets)
- Parlay culture is inherently shareable — "my 8-leg acca is still alive at halftime" is the kind of content the community layer was made for

**Open question to decide:** When a parlay leg misses mid-session, does the slip immediately show as a loss on the leaderboard? Or wait until the session settles? This affects the slip card design.

---

## UX Decisions Already Locked

| Area | Decision |
|---|---|
| Home | Join-first — join dominant, create secondary |
| Game picker | Rich game cards (not list/pill) |
| Pregame order | Code card → Match → Pot → Slip CTA → Who's in → Share/Copy → Start |
| Code card | SHARE (¾ width, solid lime, left) · COPY (¼ width, outline, right) |
| Bet upload | Screenshot zone — big dashed tap target → photo library |
| Live room | Score carousel + pill tabs: SLIPS / STATS / CHAT |
| Score card density | Score + status only up top; POSS/SOT/SHOTS/CORNERS in STATS tab |
| Settle | Ready-state banner + host CONFIRM tap. Never auto-settle, never on score card |
| Navigation | Transforming bottom bar — changes per screen state |
| Slip cards | Name + dashes + multiplier header; all legs always expanded; pending legs show live stat inline |
| Onboarding | No splash → straight to home; name prompt on first action; one-time contextual tooltips |
| Micro-interactions | Leg hit = lime border pulse + haptic; score update digit = 1.3× scale + lime over 600ms; goal toast slides from top |
| Multi-sport | Lime/dark palette stays identical — sport indicated by icon only (⚽ 🏀) on score card |

---

## Recent Work (July 2026)

- **Shadow predictions** (2026-07-01) — free predictions via manual builder, unpriced, ranked by legs hit. PredictBuilder is dormant, not dead. Migration `20260701_predictions.sql`.
- **Moments feed: trialled and cut** (2026-07-01 → 02) — shipped, then dropped the next day (`20260702_drop_moments.sql`). Do not rebuild without a new decision in `context/strategy.md`.
- **Auto-define OCR legs + live-only stats + SLIPS tab cleanup** (2026-07-02).
- **Choreographed settlement reveal** (2026-07-03) — the payout moment; room-pot card redesigned same day.
- **Reaction burst animation** (2026-07-04) — emotional contagion on emoji chips.

## Backlog

Status ledger is `TASKS.md` — Sprints 1–3 complete, Sprint 4 (settle flow end-to-end) and Sprint 5 (polish and onboarding) partially open. This doc does not track task status.

---

## Community Section (V2 — In Design)

Being built in a separate sandbox: `~/Documents/theBankerV2` on branch `feat/community-v2`.

**Architecture decision: Profile-first, feed as aggregation.**
- Every piece of community content traces back to a bettor profile
- The feed = aggregation of profiles you follow
- Your squad = named group with shared session history

### The Profile (designed and approved)

A bettor's identity card. Elements:

| Element | Detail |
|---|---|
| Handle + display name | `@username` |
| Avatar | 60px circle, limeDarker bg, lime initial, borderAccent border |
| Bio | Free text personality line |
| Mutual follows | "Followed by Tom, Ricky + 1 more" — no follower counts, low pressure |
| Stats strip | Record (W-L) / ROI % / CLV — lime for positive numbers |
| Form strip | Last 5 bets as W/L/P squares (24px, R=2px, limeDarker/redDark bg) |
| Squad pills | Groups this person is in — surface2 bg, borderAccent border, UPPERCASE 9px labels |
| Pinned highlight bet | Manually pinned post, reactions + comments |
| Posts tab | Public highlight bets + auto-shared sessions |
| Sessions tab | Full settled session history |

**CLV (Closing Line Value):** Industry-standard metric — did you beat the closing odds line? Distinguishes skill from luck. Including it on profiles immediately signals credibility to the target user.

**Visual spec (exact token parity):**
- R.base = 4px everywhere
- UPPERCASE buttons, limeDark text on primary
- ✓/✗ leg icons (text symbols)
- Label tags: fontSize:9, borderRadius:3, padding:'2px 5px'
- Reaction pills: borderRadius:4, fontSize:11
- Highlight card: surface outer + lime top border (2px) + card inner legs + borderAccent separator

Mockup approved, screenshot saved at `docs/community-profile-v3.png`.

### Content Model Decisions

| Question | Decision |
|---|---|
| Public content | Opt-in — you choose to post a highlight publicly |
| Squad content | Sessions auto-post to squad when they settle |
| Who can follow | Public profiles, but feed is followers-only |
| Follower counts | Not shown — mutual follows only |
| Reactions | Yes |
| Comments | Yes — optional thread under each post |
| Feed primary hook | Discovery/tipster — what sharp bettors are picking |
| Squad secondary hook | Persistent inner-circle, auto-fed from sessions |

### Research Findings (10 verified claims, 26 sources)

1. **Betslip instability** is the #1 live betting frustration — resets on odds change cause abandonment. Community posts showing slips need to feel stable/trustworthy.
2. **Mobile is primary** — ~78% of live bets placed on mobile. Everything one-handed.
3. **Online betting feels lonely** — community features are a genuine retention lever, not a novelty.
4. **CLV tracking** is the established metric for value-aware bettors. On profiles it signals credibility.
5. **Social betting adoption figures are unreliable** — don't anchor feature decisions to competitor MAU claims.

### What's Still Not Decided (Open Questions)

**Feed screen:**
- What does it look like? Infinite scroll of posts? Stories-style row of active bettors?
- Algorithm or chronological?
- Do you see posts from people you don't follow, or strictly following-only?
- How do you discover new people? (Search? Suggested based on squad overlap?)

**Highlight bet:**
- Who can post one? Any settled bet, or only wins?
- Does it expire, or live on the profile forever?
- Can you post mid-match (before settlement), or only after?

**Squad hub:**
- What's the squad home screen? Session history? Aggregate leaderboard? Group chat?
- Can you be in unlimited squads, or is there a cap?
- Can squads be named and have their own avatar/colour?

**Notifications:**
- What triggers one? (Follow, react, comment, session invite?)
- Push notifications or in-app only?

**Stats and trust:**
- Is ROI calculated automatically from settled sessions, or self-reported?
- What happens to your stats if you delete a session?
- Can you make your profile private after creating it?

**Navigation:**
- Does community replace an existing tab or add a new one?
- Does your own profile live in the community tab or the account tab?

**Comments:**
- Flat list or threaded?

---

## File Map (Key Files to Know)

```
lib/tokens.ts               — design tokens (C, R, S, SF)
lib/parlay.ts               — parlay type model + ParlayAPI
lib/helpers.ts              — isSettleReady, getGameStatus, resolveTrackedLegs
lib/slips/parser.ts         — Claude-powered OCR parser
lib/sportmonks.ts           — Sportmonks integration (primary live stats)
lib/legTracking.ts          — live leg resolution logic

components/screens/
  JoinCreate.tsx            — home screen
  GamePicker.tsx            — game selection
  Pregame.tsx               — lobby
  RoomHome.tsx              — live room (REFERENCE for component vocab)
  RoomSettle.tsx            — settle screen
  UploadBet.tsx             — betslip upload + OCR

components/ds/
  Button.tsx                — button component
  Card.tsx                  — card component

components/ui/
  BottomNav.tsx
  LiveGameCard.tsx
  MatchStatsSheet.tsx

app/api/
  rooms/                    — room CRUD
  parse-slip/route.ts       — OCR endpoint
  live-stats/               — fixture stat polling
  parlay/props/route.ts     — parlay props endpoint
  games/route.ts            — game picker API

PRODUCT.md                  — brand/design strategy doc
docs/community-profile-v3.png  — approved community profile mockup
```

---

## Priority Order (Recommended)

1. **Parlay slip card experience** — nail the "alive / dead" state transitions and the multiplier display. This is the content that will get shared as highlight posts.
2. **Decide open community questions** — navigation, feed layout, squad hub, settle-on-miss behaviour.
3. **Build feed screen mockup** — the front door of the community layer (not yet designed).
4. **Build squad hub screen mockup.**
5. **Write design spec** — `docs/superpowers/specs/2026-06-24-community-v2-design.md`
6. **Create implementation plan** — writing-plans skill, then build in V2 sandbox.
7. **Ship community layer** — port from V2 sandbox back to main repo.

---

## Key Constraints to Remember

- Sportmonks is the primary live-stats provider — key required in `.env.local` (`SPORTMONKS_API_KEY`)
- No money transacted on the app (no regulatory overhead) — keeps it clean
- R.base = 4px always — never 8px or rounded bubbles
- One accent colour only (lime) — it marks what matters. Nothing else gets colour treatment
- UPPERCASE buttons throughout
- No gradient text, no glassmorphism, no side-stripe borders (impeccable design laws)
- Next.js version has breaking changes — read `node_modules/next/dist/docs/` before writing any Next.js code
