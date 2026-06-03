# Sprint 4 — Settle Screen & Live Room Improvements

## Scope

Three areas: the settle screen redesign, the settle flow transition, and two live room slip tab improvements.

---

## 1. Settle Screen

### 1.1 Winner Hero

The top of the settle screen is a lime inset card (not full-bleed). It sits inside the dark `#131313` page with the same padding and `border-radius: 4px` as the standings rows below it.

**Contents — centred:**
- `👑 WINNER` label (`10px`, `font-weight: 700`, `letter-spacing: 0.96px`, `text-transform: uppercase`, `color: C.limeDark`)
- Winner name (`28px`, `font-weight: 700`, `color: C.limeDarker`)
- Row of three square stat tiles below the name: **WIN** (winner's payout), **POT** (total wager pool), **ROI** (squad ROI %)

**Stroke:** `border: 1px solid C.borderAccent` (`#444933`) on the winner card and on each stat tile. Same token used throughout the screen.

**Stat tile structure:**
```
background: rgba(0,0,0,0.10)
border: 1px solid C.borderAccent
border-radius: 4px
padding: 8px 12px
min-width: 72px
text-align: center
```
- Value: `16px`, `font-weight: 700`, `color: C.limeDarker`
- Label: `9px`, `font-weight: 700`, `letter-spacing: 0.96px`, `text-transform: uppercase`, `color: C.limeDark`

### 1.2 Standings List

Replaces the current "PAYOUT" list. Each row:

- **Left:** Member name (`16px`, `font-weight: 700`, `color: C.text`) + leg dashes underneath
- **Right:** Payout dollar amount (`16px`, `font-weight: 700`, lime if positive / `C.red` if negative) + multiplier as secondary label (`10px`, `color: C.borderAccent`) below

**Leg dashes:** `width: 24px`, `height: 8px`, `border-radius: 2px`, `gap: 4px`
- Hit → `background: C.lime`
- Miss → `background: C.red` (`#ffb4ab`)
- Pending (unresolved at settle time) → `background: C.border` (`#2a2a2a`)

**Row card:** `background: C.surface2`, `border: 1px solid C.borderAccent`, `border-radius: 4px`, `padding: 12px 14px`

**"You" indicator:** `3px` solid lime left bar (same as live room slip cards).

**Sorting:** by payout descending (winner first).

**Members with no slip:** shown dimmed (`opacity: 0.5`), no dashes, payout shows `—`.

### 1.3 Bottom Bar

Unchanged from current: HOME (outline, secondary) + SHARE ROOM (lime, primary).

---

## 2. Settle Flow — Page Loader

When the host triggers settle, all members (including the host) see a full-screen loading state before the settle screen renders. This gives a shared dramatic beat.

**Design:**
- Full `#c3f400` lime background, `min-height: 100vh`
- Single centred character in `C.limeDarker` (`#263500`), `font-size: min(52vw, 52vh)`, `font-weight: 700`, Space Grotesk
- Character cycles through: `B → $ → A → $ → N → $ → K → $ → E → $ → R → $` then repeats
- Interval: `160ms` per step
- No overlay text, no other UI

**Trigger:** Rendered when `room.status` transitions from `live` → `settled`. Shown for a minimum of `1.5s` before the settle screen replaces it (use a `Promise.all` of the timer + any data fetch needed).

**Implementation note:** In `RoomClient.tsx`, when `room.status === 'settled'`, show the loader first, then after 1.5s render `RoomSettle`.

---

## 3. Live Room — Slip Tab Empty State

**Current:** Dashed-border box (`background: C.surface2`, `border: 1px dashed C.borderAccent`) containing the 👀 emoji and copy.

**New:** Remove the box entirely. Text floats on the dark background, vertically centred in the available space — matching the chat tab's "Dead silent in here" empty state exactly.

```
display: flex
flex-direction: column
align-items: center
justify-content: center
gap: 8px
text-align: center
flex: 1
```

Contents unchanged: `👀` emoji (`32px`) + "You're watching empty-handed" (`16px`, `font-weight: 700`, `color: C.white`) + "Add your slip to get in the game." (`13px`, `color: C.mutedAlt`).

---

## 4. Live Room — Bottom Bar With Slip

**Current:** When `hasMySlip` is true on the SLIPS tab, the bottom bar is empty.

**New:** Two buttons in a `flex` row with `gap: 8px`:

| Button | Width | Style | Label | Action |
|--------|-------|-------|-------|--------|
| YOUR SLIP | `flex: 3` (¾) | Lime primary | `YOUR SLIP` | Opens a bottom sheet with full leg detail |
| EDIT | `flex: 1` (¼) | Outline secondary | `EDIT` | Navigates to `UploadBet` (existing `onAddSlip` handler) |

**YOUR SLIP sheet:** slides up from the bottom bar when tapped. Contains:
- `YOUR SLIP` label (`10px`, `font-weight: 700`, `letter-spacing: 0.96px`, `color: C.lime`)
- Full leg list: each leg shows description text (left) + status badge (right): `HIT ✓` in lime, `MISS` in `C.red`, `LIVE` in `C.mutedAlt`
- Wager + potential payout line at the bottom (`x{mult} · ${wager} → +${payout} if hits`)
- Tap anywhere outside or tap the button again to dismiss

Sheet container: `background: C.surface`, `border: 1px solid C.borderAccent`, `border-radius: 4px 4px 0 0`, positioned above the bottom bar.

---

## Token Reference

```
C.bg:           #131313
C.surface:      #1e1e1e
C.surface2:     #2a2a2a
C.borderAccent: #444933
C.lime:         #c3f400
C.limeDark:     #556d00
C.limeDarker:   #263500
C.red:          #ffb4ab
C.text:         #e5e2e1
C.mutedAlt:     #d4c9ac
font:           'Space Grotesk', sans-serif
border-radius:  4px throughout
letter-spacing: 0.96px on all labels
```
