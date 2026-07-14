---
target: whole app (components/screens)
total_score: 26
p0_count: 0
p1_count: 2
timestamp: 2026-07-13T07-11-28Z
slug: components-screens
---
Method: dual-agent (A: design-review agent · B: detector agent)

# theBanker Full-App UI Critique — 2026-07-13

## Design Health Score: 26/40 (Acceptable)

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Pending leg is "OPEN" in LegRow (RoomHome.tsx:91) but "LIVE" in YOUR SLIP sheet (:1086) |
| 2 | Match System / Real World | 3 | Manual leg builder exposes provider-speak (asian_handicap, HT/FT) |
| 3 | User Control and Freedom | 3 | No undo on mis-tapped reaction (minor) |
| 4 | Consistency and Standards | 1 | Radius 6/8/16px vs "4px no exceptions"; caps 9/10/11px; type off-scale; four leg-state vocabularies |
| 5 | Error Prevention | 3 | Solid — optional one-tap fixes, settle warning |
| 6 | Recognition Rather Than Recall | 2 | Leg builder recall burden; pot card secretly opens chat (RoomHome.tsx:772) |
| 7 | Flexibility and Efficiency | 3 | Slip-first/game-first fork is genuinely efficient |
| 8 | Aesthetic and Minimalist Design | 2 | 40px lime billboard pot card contradicts DESIGN.md §5 (RoomHome.tsx:769-799) |
| 9 | Error Recovery | 3 | Clear red states, retries everywhere |
| 10 | Help and Documentation | 3 | On-voice empty states do the teaching |
| **Total** | | **26/40** | **Acceptable** |

## Anti-Patterns Verdict
LLM: mostly clean — no eyebrows, no hero-metric grids, no glassmorphism. Three real tells, all violating the project's own rules: gradients on the settle MVP card (RoomSettle.tsx:185,187), box-shadows on sheets (GamePicker.tsx:494, MatchStatsSheet.tsx:319, UploadBet.tsx:569), and second/third accent colours (#38d35f/#818bff stat bars MatchStatsSheet.tsx:37-38; rainbow memberColor avatars tokens.ts:108).
Detector: 44 findings — 33 design-system-color (33 foreign hexes incl. #ff6b6b/#3a1a1a chat errors, #22c55e unread badges, #656464 across dropdowns), 7 design-system-radius (16px sheets, 8px panels), 4 layout transitions (width/height animated: RoomHome.tsx:74,819,831, ChatDrawer.tsx:87), 1 bounce easing (ChatToast.tsx:42). Detector also surfaced fontSize 20 appearing 15+ times — a de facto undocumented scale step. False positives: globals.css lime alpha; SelectDropdown #c8c6c5.
Overlay injection skipped (no browser automation in this run) — fallback: static SSR check passed (200, clean render).

## Priority Issues
- [P1] Billboard pot card in live room contradicts DESIGN.md §5 (RoomHome.tsx:769-799). Fix: demote to caption-scale header detail OR record a reversal decision in context/strategy.md.
- [P1→P2] Second/third accents: stat bars #38d35f/#818bff + rainbow avatars. Fix: lime-vs-neutral bars; monochrome avatars.
- [P2] Manual leg builder = 20/16/15-item dropdowns after a failed parse — failure→overwhelm arc (UploadBet.tsx:109-196). Fix: progressive disclosure or plain-English fallback.
- [P2] Type/label drift: fontSize 20 (15+ uses, undocumented), 15/17/19/22/28/30/12.5; caps 10px on nav/sections. Fix: sanction 20 as a token or snap; promote nav labels to 12px.
- [P2] Radius drift: 16px sheets, 8px panels, 999px reaction pills. Fix: single sheet radius token decision, snap the rest.
- [P2] Colour-only leg pips (RoomHome.tsx:218,468-472) violate Colour-Never-Alone. Fix: shape/glyph difference.
- [P2] Three-way fork on Home: two solid-lime CTAs compete (JoinCreate ENTER LOBBY + START FROM YOUR SLIP).
- [P3] Off-token chat/error colours; OPEN vs LIVE label; × vs x close glyphs; redDark for "needs input" in SlipDetect (:171) where warning amber fits; width/height transitions (perf); bounce easing in ChatToast.

## Persona Red Flags
- Casey (mobile, distracted): leg builder unusable one-handed; pot-card-opens-chat is an unguessable trap; four leg-state vocabularies slow the glance.
- Jordan (first-timer): well served by join-first; hesitation risk between two lime buttons on Home.
- Alex (power host): served functionally; he's the one who notices shadows/gradients/rainbow bars cheapening the terminal feel.

## Questions
1. Does the pot belong in the live room at all? Code and canon disagree.
2. Should a casual user ever see asian_handicap in a dropdown, or should the fallback be plain-English entry?
3. If lime is the only colour that means anything, what do green and periwinkle mean?
