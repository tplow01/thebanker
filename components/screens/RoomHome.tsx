'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { C, SF, E, R, CHAT_EMOJIS, memberColor } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import LiveGameCard, { SCORE_CARD_MIN_H } from '@/components/ui/LiveGameCard'
import MatchStatsSheet from '@/components/ui/MatchStatsSheet'
import GroupChat from '@/components/chat/GroupChat'
import { calcMultiplier, calcStatus, formatMult, roomGames, hasPendingLegs, getGameStatus, legGradeTier } from '@/lib/helpers'
import { comparePredictionScores, predictionScore } from '@/lib/predictions'
import { findPlayerMatchStats } from '@/lib/thestatsapi'
import type { PlayerMatchStats } from '@/lib/thestatsapi'
import type { Room, Member, Slip, Leg, SlipReaction, MatchPlayer, Match } from '@/types'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'

type ActiveTab = 'slips' | 'stats' | 'chat'
type StatsView = 'game' | 'player'
const TABS: ActiveTab[] = ['slips', 'stats', 'chat']

interface LeaderboardEntry {
  member: Member
  slip: Slip
  mult: number
  status: 'active' | 'won' | 'busted'
  potential: number
  rank: number | null
  isMe: boolean
  // Paper parlay from a non-bettor — rendered in the same feed, badged, never money.
  isPrediction: boolean
}

interface RoomHomeProps {
  room: Room
  members: Member[]
  slips: Slip[]
  myUserId: string
  onAddSlip: () => void
  onEditSlip: () => void
  onPredict: () => void
  onSettle: () => Promise<void>
  onLegToggle: (slipId: string, legIndex: number) => Promise<void>
  onLeave: () => void
  settling: boolean
  settleReady: boolean
  chatProps: ChatDrawerProps
  chatUnreadCount: number
  onOpenChat: () => void
  slipReactions: SlipReaction[]
  onToggleSlipReaction: (slipId: string, emoji: string) => Promise<void>
  livePlayerStats?: PlayerMatchStats[]
}

function TrackingProgress({ leg }: { leg: Leg }) {
  const isHit = leg.status === 'hit'
  const isMiss = leg.status === 'miss'
  // A numeric bar comes from one of two sources: a player prop (leg.tracking) or
  // a match-level over/under with a live running total (leg.overUnder + liveCurrent).
  const t = leg.tracking
  let numeric: { target: number; overUnder?: string; current: number; market: string } | null = null
  if (t) {
    numeric = { target: t.target, overUnder: t.overUnder, current: t.current ?? 0, market: t.market }
  } else if (leg.overUnder && typeof leg.target === 'number' && leg.liveCurrent != null) {
    numeric = { target: leg.target, overUnder: leg.overUnder, current: leg.liveCurrent, market: leg.action ?? '' }
  }

  // Every leg gets a bar. Binary/result legs (match result, BTTS…) and numeric
  // legs before live data lands share one simple state bar: empty until it hits,
  // filled lime on a hit, a red track on a miss.
  if (!numeric) {
    return (
      <div style={{ marginTop: 6, height: 3, background: isMiss ? C.redDark : C.border, borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: isHit ? '100%' : '0%', background: C.lime, borderRadius: 2, transition: 'width 0.4s ease' }} />
      </div>
    )
  }

  const { target, overUnder, current, market } = numeric
  const label = overUnder === 'under' ? 'Under' : 'Over'
  const marketLabel = market.replace(/_/g, ' ')
  const fraction = target > 0 ? Math.min(current / target, 1) : 0
  const barColor = isHit ? C.lime : isMiss ? C.red : C.mutedAlt
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontFamily: SF, fontSize: 10, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase' }}>
          {label} {target} {marketLabel}
        </span>
        <span style={{ fontFamily: SF, fontSize: 12, fontWeight: 700, color: barColor }}>{current} / {target}</span>
      </div>
      <div style={{ height: 3, background: C.border, borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: '100%', transformOrigin: 'left', transform: `scaleX(${fraction})`, background: barColor, borderRadius: 2, transition: 'transform 0.4s ease' }} />
      </div>
    </div>
  )
}

/** "ARS·MCI" badge identifying which game a leg belongs to (multi-game rooms only). */
function legGameBadge(leg: Leg): string | null {
  const home = leg.game?.homeCode
  const away = leg.game?.awayCode
  if (!home || !away) return null
  return `${home}·${away}`
}

const LEG_STATUS: Record<Leg['status'], { label: string; color: string }> = {
  hit:     { label: 'HIT',  color: C.lime },
  miss:    { label: 'MISS', color: C.red },
  pending: { label: 'OPEN', color: C.mutedAlt },
}

/** A leg's own × multiplier, or '—' when its odds are unknown/N/A. */
function legMultiplierLabel(leg: Leg): string {
  if (!leg.odds || /n\/a/i.test(leg.odds)) return '—'
  const m = calcMultiplier([leg])
  return m > 1 ? formatMult(m) : '—'
}

/** FINAL GRADE / MANUAL label tag for pending legs that aren't live-graded. */
function GradeTierBadge({ leg }: { leg: Leg }) {
  if (leg.status !== 'pending') return null
  const tier = legGradeTier(leg)
  if (tier === 'live') return null
  return (
    <span style={{ fontFamily: SF, fontSize: 9, fontWeight: 700, letterSpacing: '0.5px', borderRadius: 3, padding: '2px 5px', background: C.surface2, color: C.mutedAlt, border: `1px solid ${C.borderAccent}`, textTransform: 'uppercase', marginLeft: 6, whiteSpace: 'nowrap' }}>
      {tier === 'final' ? 'FINAL GRADE' : 'MANUAL'}
    </span>
  )
}

function LegRow({ leg, showGameBadge }: { leg: Leg; showGameBadge?: boolean }) {
  const st = LEG_STATUS[leg.status]
  const badge = showGameBadge ? legGameBadge(leg) : null
  const multLabel = legMultiplierLabel(leg)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ fontFamily: SF, fontSize: 14, color: leg.status === 'miss' ? C.red : leg.status === 'pending' ? C.mutedAlt : C.white }}>
            {leg.text}
          </div>
          <GradeTierBadge leg={leg} />
        </div>
        {badge && (
          <div style={{ marginTop: 4 }}>
            <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '0.8px', color: C.mutedAlt, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '2px 6px' }}>
              {badge}
            </span>
          </div>
        )}
        <TrackingProgress leg={leg} />
      </div>
      {/* Status on the right (where the odds sat) — the leg's verdict is the
          thing you glance for; the ×multiplier drops below it when it's known. */}
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, paddingTop: 2 }}>
        <span style={{ color: st.color, fontSize: 10, fontWeight: 700, letterSpacing: '0.8px' }}>{st.label}</span>
        {typeof leg.points === 'number' ? (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, color: leg.status === 'hit' ? C.lime : leg.status === 'miss' ? C.red : C.muted, textDecoration: leg.status === 'miss' ? 'line-through' : 'none' }}>
            {leg.points} PTS
          </span>
        ) : multLabel !== '—' && (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: leg.status === 'miss' ? C.mutedAlt : C.text, letterSpacing: '-0.2px' }}>{multLabel}</span>
        )}
      </div>
    </div>
  )
}

interface LeaderboardCardProps {
  entry: LeaderboardEntry
  slipReactions: SlipReaction[]
  myMemberId: string
  onLegToggle: (slipId: string, legIndex: number) => Promise<void>
  onToggleSlipReaction: (slipId: string, emoji: string) => Promise<void>
  showGameBadge?: boolean
}

function LeaderboardCard({ entry, slipReactions, myMemberId, onLegToggle, onToggleSlipReaction, showGameBadge }: LeaderboardCardProps) {
  const isBusted = entry.status === 'busted'
  const [animatingEmojis, setAnimatingEmojis] = useState<Set<string>>(new Set())
  const prevReactionCountRef = useRef(0)

  const groups: Record<string, string[]> = {}
  for (const r of slipReactions.filter(r => r.slip_id === entry.slip.id)) {
    if (!groups[r.emoji]) groups[r.emoji] = []
    groups[r.emoji].push(r.member_id)
  }

  // Detect new reactions arriving and trigger animation
  useEffect(() => {
    const thisSlipReactions = slipReactions.filter(r => r.slip_id === entry.slip.id)
    const prevCount = prevReactionCountRef.current
    prevReactionCountRef.current = thisSlipReactions.length

    // Skip initial load (prevCount === 0 means we haven't seen any reactions yet)
    if (prevCount === 0) return

    if (thisSlipReactions.length <= prevCount) return // no new reactions

    // Find emoji(s) that are newly added (simple: just take the last one)
    const newReaction = thisSlipReactions[thisSlipReactions.length - 1]
    if (!newReaction) return

    const emoji = newReaction.emoji
    setAnimatingEmojis(prev => new Set([...prev, emoji]))
    const t = setTimeout(() => {
      setAnimatingEmojis(prev => {
        const next = new Set(prev)
        next.delete(emoji)
        return next
      })
    }, 400)
    return () => clearTimeout(t)
  }, [slipReactions, entry.slip.id])
  return (
    <div
      style={{
        position: 'relative',
        background: C.surface2,
        border: `1px solid ${C.borderAccent}`,
        borderRadius: 4,
        padding: 14,
        opacity: isBusted ? 0.6 : 1,
        transition: 'opacity 300ms ease',
      }}
    >
      {/* Header: name + dashes + multiplier */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: isBusted ? C.mutedAlt : C.white, textDecoration: isBusted ? 'line-through' : 'none', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {entry.member.name}
        </span>
        {entry.isMe && !isBusted && (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.limeDarker, background: C.lime, borderRadius: 2, padding: '2px 6px', letterSpacing: '0.8px', flexShrink: 0 }}>YOU</span>
        )}
        {entry.isPrediction && (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, color: C.mutedAlt, background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 2, padding: '2px 6px', letterSpacing: '0.8px', flexShrink: 0 }}>PREDICTION</span>
        )}
        {entry.rank === 1 && !isBusted && (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.limeDarker, background: C.lime, borderRadius: 2, padding: '2px 6px', letterSpacing: '0.8px', flexShrink: 0 }}>LEADER</span>
        )}
        {(() => {
          const legs = entry.slip.legs
          // Stack onto two rows early so the pips never crowd the name/multiplier.
          const twoRows = legs.length > 5
          const dashW = twoRows ? 16 : 20
          // Encode state by shape as well as colour (colour-blind safe):
          // hit = full-height filled lime, miss = filled red at ~60% height
          // (vertically centred), pending = outlined, transparent, full-height.
          const Dash = (l: typeof legs[0], i: number) => (
            <div key={i} style={{ width: dashW, height: 7, display: 'flex', alignItems: 'center' }}>
              {l.status === 'hit' ? (
                <div style={{ width: '100%', height: 7, borderRadius: 2, background: C.lime }} />
              ) : l.status === 'miss' ? (
                <div style={{ width: '100%', height: 4, borderRadius: 2, background: C.red }} />
              ) : (
                <div style={{ width: '100%', height: 7, borderRadius: 2, background: 'transparent', border: `1px solid ${C.border}` }} />
              )}
            </div>
          )
          if (!twoRows) {
            return <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>{legs.map(Dash)}</div>
          }
          const half = Math.ceil(legs.length / 2)
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 1 }}>
              <div style={{ display: 'flex', gap: 4 }}>{legs.slice(0, half).map(Dash)}</div>
              <div style={{ display: 'flex', gap: 4 }}>{legs.slice(half).map(Dash)}</div>
            </div>
          )
        })()}
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: entry.mult >= 100 ? 20 : 24, color: isBusted ? C.red : entry.isMe ? C.lime : C.white, flexShrink: 0, minWidth: 52, maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right', letterSpacing: '-0.4px' }}>
          {formatMult(entry.mult)}
        </span>
      </div>

      {/* Legs — always expanded */}
      <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {entry.slip.legs.map((leg, i) =>
          entry.isMe ? (
            <button key={i} onClick={() => onLegToggle(entry.slip.id, i)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}>
              <LegRow leg={leg} showGameBadge={showGameBadge} />
            </button>
          ) : (
            <LegRow key={i} leg={leg} showGameBadge={showGameBadge} />
          )
        )}
      </div>

      {/* Prediction footer — legacy staked predictions keep the virtual P/L copy;
          unpriced predictions show earned points instead. */}
      {entry.isPrediction && (() => {
        const score = predictionScore(entry.slip)
        if (entry.slip.wager > 0) {
          // Legacy priced/staked prediction — keep the virtual-money copy.
          return (
            <div style={{ fontFamily: SF, fontSize: 12, color: entry.status === 'won' ? C.lime : entry.status === 'busted' ? C.red : C.muted, marginTop: 8 }}>
              {entry.status === 'won'
                ? `virtual P/L: +$${(entry.slip.wager * (entry.mult - 1)).toFixed(2)} · staked $${entry.slip.wager.toFixed(2)} at x${entry.mult.toFixed(1)} · not real money`
                : entry.status === 'busted'
                  ? `virtual P/L: −$${entry.slip.wager.toFixed(2)} · not real money`
                  : `would return $${entry.potential.toFixed(2)} on a $${entry.slip.wager.toFixed(2)} stake · not real money`}
            </div>
          )
        }
        return (
          <div style={{ fontFamily: SF, fontSize: 12, color: score.earned > 0 ? C.lime : C.muted, marginTop: 8 }}>
            {`EARNED ${score.earned} / ${score.potential} PTS`}{score.settled ? '' : ' · live'}
          </div>
        )
      })()}

      {entry.slip.sportsbook && entry.slip.sportsbook !== 'Unknown' && (
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
          <Label style={{ color: C.limeOutline }}>{entry.slip.sportsbook}</Label>
        </div>
      )}

      {/* Reaction area — strip shows count inline, no separate chips */}
      {!entry.isMe && (
        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
          {CHAT_EMOJIS.map(emoji => {
            const mine = (groups[emoji] ?? []).includes(myMemberId)
            const count = (groups[emoji] ?? []).length
            return (
              <button key={emoji} type="button" onClick={() => onToggleSlipReaction(entry.slip.id, emoji)}
                style={{ minWidth: 32, height: 32, borderRadius: 4, fontSize: 16, background: mine ? C.limeDarker : 'transparent', border: `1px solid ${mine ? C.lime : C.border}`, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: count > 0 ? '0 8px' : '0', transition: 'background 100ms, border-color 100ms', animation: animatingEmojis.has(emoji) ? 'reactionPop 0.4s ease-out' : 'none' }}>
                {emoji}
                {count > 0 && <span style={{ fontFamily: SF, fontSize: 12, fontWeight: 700, color: mine ? C.lime : C.mutedAlt, lineHeight: 1 }}>{count}</span>}
              </button>
            )
          })}
        </div>
      )}
      {/* Own slip — others' reactions shown as read-only chips */}
      {entry.isMe && Object.keys(groups).length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
          {Object.entries(groups).map(([emoji, memberIds]) => (
            <span key={emoji} style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 999, padding: '4px 8px', fontFamily: SF, fontSize: 12, color: C.text, display: 'inline-flex', alignItems: 'center', gap: 4, lineHeight: 1 }}>
              {emoji} <span style={{ color: C.muted, fontWeight: 700 }}>{memberIds.length}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

const NBA_STAT_COLS: { key: keyof PlayerMatchStats; label: string }[] = [
  { key: 'points', label: 'PTS' },
  { key: 'rebounds', label: 'REB' },
  { key: 'assists', label: 'AST' },
  { key: 'threes', label: '3PM' },
  { key: 'blocks', label: 'BLK' },
  { key: 'steals', label: 'STL' },
  { key: 'turnovers', label: 'TO' },
]

// Outfield players: shooting/creating stats, no saves.
const SOCCER_OUTFIELD_STAT_COLS: { key: keyof PlayerMatchStats; label: string }[] = [
  { key: 'goals', label: 'G' },
  { key: 'assists', label: 'AST' },
  { key: 'shotsTotal', label: 'SH' },
  { key: 'shotsOnTarget', label: 'SOT' },
  { key: 'foulsCommitted', label: 'FLS' },
  { key: 'yellowCards', label: 'YC' },
]

// Goalkeepers: saves-led, drop shooting columns.
const SOCCER_GK_STAT_COLS: { key: keyof PlayerMatchStats; label: string }[] = [
  { key: 'saves', label: 'SV' },
  { key: 'goals', label: 'G' },
  { key: 'assists', label: 'AST' },
  { key: 'foulsCommitted', label: 'FLS' },
  { key: 'yellowCards', label: 'YC' },
]

function isGoalkeeper(position?: string | null, stats?: PlayerMatchStats | null): boolean {
  if (position) return /^g/i.test(position.trim()) // 'G', 'GK', 'Goalkeeper'
  // Fallback when position is unknown: a keeper has saves but takes no shots.
  return !!stats && stats.saves > 0 && stats.shotsTotal === 0
}

// Markets that map to a single stat column for highlight purposes
const NBA_MARKET_TO_COL: Partial<Record<string, keyof PlayerMatchStats>> = {
  points: 'points',
  rebounds: 'rebounds',
  assists: 'assists',
  threes: 'threes',
  blocks: 'blocks',
  steals: 'steals',
  turnovers: 'turnovers',
}

const SOCCER_MARKET_TO_COL: Partial<Record<string, keyof PlayerMatchStats>> = {
  goals: 'goals',
  assists: 'assists',
  shots: 'shotsTotal',
  shots_on_goal: 'shotsOnTarget',
  saves: 'saves',
  fouls_committed: 'foulsCommitted',
  fouls_drawn: 'foulsDrawn',
  cards: 'yellowCards',
  yellow_cards: 'yellowCards',
  red_cards: 'redCards',
}

function PlayerStatsView({ slips, members, players, sport, rosterPlayers, fixtureId, hideEmpty }: { slips: Slip[]; members: Member[]; players: PlayerMatchStats[]; sport: string; rosterPlayers: MatchPlayer[]; fixtureId?: string | null; hideEmpty?: boolean }) {
  const isBasketball = sport === 'basketball'
  const MARKET_TO_COL = isBasketball ? NBA_MARKET_TO_COL : SOCCER_MARKET_TO_COL
  // Position lookup (by player name) so soccer columns can match the role.
  const positionByName = new Map(rosterPlayers.map(p => [p.name.toLowerCase(), p.position ?? null]))
  const colsFor = (liveStats: PlayerMatchStats | null, name: string): { key: keyof PlayerMatchStats; label: string }[] => {
    if (isBasketball) return NBA_STAT_COLS
    return isGoalkeeper(positionByName.get(name.toLowerCase()), liveStats) ? SOCCER_GK_STAT_COLS : SOCCER_OUTFIELD_STAT_COLS
  }
  const membersById = new Map(members.map(m => [m.id, m]))

  // Build player → { liveStats, legs: [{ market, target, overUnder, hit, member }] }
  type LegSlot = { playerName: string; market: string; target: number; overUnder?: string; hit?: boolean; current?: number | null; member: Member }
  type PlayerSlot = { liveStats: PlayerMatchStats | null; legs: LegSlot[] }
  const playerMap = new Map<string, PlayerSlot>()

  for (const slip of slips) {
    const member = membersById.get(slip.member_id)
    if (!member) continue
    for (const leg of slip.legs) {
      // When scoped to one game (cross-game parlay), only that game's legs.
      if (fixtureId != null && leg.fixtureId !== fixtureId) continue
      const t = leg.tracking
      if (!t?.playerName) continue
      const key = t.playerName.toLowerCase()
      if (!playerMap.has(key)) {
        playerMap.set(key, { liveStats: findPlayerMatchStats(players, t.playerName), legs: [] })
      }
      playerMap.get(key)!.legs.push({
        playerName: t.playerName,
        market: t.market,
        target: t.target,
        overUnder: t.overUnder,
        hit: t.hit,
        current: t.current,
        member,
      })
    }
  }

  if (playerMap.size === 0) {
    if (hideEmpty) return null
    return (
      <div style={{ padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ fontFamily: SF, fontSize: 28, marginBottom: 8 }}>📊</div>
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginBottom: 4 }}>No player props yet</div>
        <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Player tracking shows here when squad submits prop bets.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: '12px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {Array.from(playerMap.entries()).map(([, slot]) => {
        const { liveStats, legs } = slot
        const displayName = liveStats?.name ?? legs[0]?.playerName ?? 'Player'
        const playerName = liveStats?.name ?? legs[0]?.playerName ?? ''
        const STAT_COLS = colsFor(liveStats, playerName)

        // Row border: lime if all legs hitting, red if any missing, neutral if pending
        const allHit = legs.length > 0 && legs.every(l => l.hit === true)
        const anyMiss = legs.some(l => l.hit === false)
        const borderColor = C.borderAccent

        // Collect unique members for avatar chips
        const membersSeen = new Map<string, Member>()
        for (const l of legs) membersSeen.set(l.member.id, l.member)

        // Which stat columns are highlighted (from any leg on this player).
        // Derive the state LIVE: compare the live stat to the leg's target so the
        // cell turns lime the moment the player clears the number, and stays red
        // while still short. Falls back to pending until live stats arrive.
        const highlightedCols = new Map<keyof PlayerMatchStats, 'hit' | 'miss' | 'pending'>()
        for (const l of legs) {
          const col = MARKET_TO_COL[l.market]
          if (col) {
            let state: 'hit' | 'miss' | 'pending'
            if (!liveStats) {
              state = 'pending'
            } else {
              const liveVal = Number(liveStats[col] ?? 0)
              const meets = l.overUnder === 'under' ? liveVal <= l.target : liveVal >= l.target
              state = meets ? 'hit' : 'miss'
            }
            // Prefer hit > pending > miss in priority
            const existing = highlightedCols.get(col)
            if (!existing || (state === 'hit') || (state === 'pending' && existing === 'miss')) {
              highlightedCols.set(col, state)
            }
          }
        }

        return (
          <div key={playerName} style={{ background: C.surface2, border: `1px solid ${borderColor}`, borderRadius: 4, padding: 14 }}>

            {/* Header: player name left, member chips right */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingLeft: 4 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {displayName}
              </span>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {Array.from(membersSeen.values()).map(m => (
                  <div key={m.id} title={m.name} style={{ width: 24, height: 24, borderRadius: '50%', background: C.surface2, border: `1px solid ${C.borderAccent}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, color: C.mutedAlt }}>{m.name.charAt(0).toUpperCase()}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Stat columns or shimmer */}
            <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '8px 10px' }}>
              {liveStats ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  {STAT_COLS.map(({ key, label }) => {
                    const val = liveStats[key]
                    const highlight = highlightedCols.get(key)
                    const bg = highlight === 'hit' ? 'rgba(195,244,0,0.12)' : highlight === 'miss' ? 'rgba(255,80,80,0.12)' : 'transparent'
                    const textColor = highlight === 'hit' ? C.lime : highlight === 'miss' ? C.red : C.mutedAlt
                    const valColor = highlight === 'hit' ? C.lime : highlight === 'miss' ? C.red : C.white
                    return (
                      <div key={key} style={{ flex: 1, background: bg, border: `1px solid ${highlight === 'hit' ? C.lime : highlight === 'miss' ? C.red : C.borderAccent}`, borderRadius: 4, padding: '6px 8px', textAlign: 'center', transition: 'background 0.3s ease' }}>
                        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: valColor }}>{val ?? 0}</div>
                        <div style={{ fontFamily: SF, fontSize: 10, letterSpacing: '0.8px', color: textColor, textTransform: 'uppercase', marginTop: 1 }}>{label}</div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 6 }}>
                  {STAT_COLS.map(({ label }) => (
                    <div key={label} style={{ flex: 1, background: 'transparent', border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '6px 8px', textAlign: 'center' }}>
                      <div style={{ height: 14, background: C.borderAccent, borderRadius: 2, marginBottom: 4, animation: 'pulse 1.5s ease-in-out infinite' }} />
                      <div style={{ fontFamily: SF, fontSize: 10, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>{label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Section label above a game's stats/players block when a slip spans several
// games, so each block is clearly tied to its fixture.
function GameSectionHeading({ match }: { match: Match }) {
  const state = match.time < 0 ? 'FINAL' : match.time > 0 ? 'LIVE' : 'UPCOMING'
  const stateColor = match.time > 0 ? C.red : C.mutedAlt
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 24px 10px', paddingTop: 4 }}>
      <div style={{ width: 7, height: 7, borderRadius: '50%', background: stateColor, flexShrink: 0 }} />
      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white, letterSpacing: '0.4px' }}>
        {match.homeCode} v {match.awayCode}
      </span>
      <Label style={{ color: C.mutedAlt }}>{match.competition}</Label>
      <div style={{ flex: 1 }} />
      <Label style={{ color: stateColor }}>{state}</Label>
    </div>
  )
}

export default function RoomHome({
  room, members, slips, myUserId,
  onAddSlip, onEditSlip, onPredict, onSettle, onLegToggle, onLeave,
  settling, settleReady, chatProps, chatUnreadCount, onOpenChat,
  slipReactions, onToggleSlipReaction,
  livePlayerStats = [],
}: RoomHomeProps) {
  const { match } = room
  // A room tracks 1…N games (cross-game parlays). Multi-game rooms show a
  // swipe carousel of score cards; focusedGameIndex drives both it and stats.
  const games = roomGames(room)
  const isMultiGame = games.length > 1
  // The top deck is one swipeable rail of cards: every game, then the room-pot
  // card last (index === games.length). focusedCardIndex tracks the centred card;
  // focusedGameIndex is the last game card (so swiping to the pot doesn't blank
  // the STATS tab). potIndex is the pot card's position.
  const potIndex = games.length
  const [focusedCardIndex, setFocusedCardIndex] = useState(0)
  const focusedGameIndex = Math.min(focusedCardIndex, games.length - 1)
  const focusedGame = games[focusedGameIndex] ?? match
  const railRef = useRef<HTMLDivElement>(null)
  // Guards the rail's scroll handler while scrollToGame animates, so tapping a
  // dot/card jumps straight to that game rather than flickering through the rest.
  const programmaticScrollRef = useRef(false)
  const scrollSettleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [activeTab, setActiveTab] = useState<ActiveTab>('slips')
  const handleSetActiveTab = (tab: ActiveTab) => {
    if (tab === 'chat') onOpenChat()
    else if (activeTab === 'chat') chatProps.onClose()
    setActiveTab(tab)
  }
  const [statsView, setStatsView] = useState<StatsView>('game')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [slipSheetOpen, setSlipSheetOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatSending, setChatSending] = useState(false)
  const [chatSendError, setChatSendError] = useState<string | null>(null)
  const touchStartX = useRef(0)

  const handleChatSend = async () => {
    const text = chatInput.trim()
    if (!text || chatSending) return
    setChatSendError(null)
    setChatSending(true)
    try {
      await chatProps.onSendMessage(text)
      setChatInput('')
    } catch (err) {
      setChatSendError(err instanceof Error ? err.message : 'Failed to send')
    } finally {
      setChatSending(false)
    }
  }

  const isHost = room.host_user_id === myUserId
  const myMember = members.find(m => m.user_id === myUserId)
  const myMemberId = myMember?.id ?? ''
  // Predictions are paper parlays — keep them out of every real-money/settle
  // calculation. They render in the same feed as real slips, badged.
  const realSlips = slips.filter(s => !s.is_prediction)
  const predictionSlips = slips.filter(s => s.is_prediction)
  const hasMySlip = realSlips.some(s => s.member_id === myMemberId)
  const hasMyPrediction = predictionSlips.some(s => s.member_id === myMemberId)

  // Room pot — total real money staked and how many members have a live slip.
  const potTotal = realSlips.reduce((sum, s) => sum + (s.wager ?? 0), 0)
  const pot = { total: potTotal, bettors: realSlips.length }

  const leaderboard: LeaderboardEntry[] = members
    .reduce<Omit<LeaderboardEntry, 'rank'>[]>((acc, m) => {
      const slip = realSlips.find(s => s.member_id === m.id)
      if (!slip) return acc
      const mult = slip.mult ?? calcMultiplier(slip.legs)
      const status = calcStatus(slip.legs)
      acc.push({ member: m, slip, mult, status, potential: slip.wager * mult, isMe: m.user_id === myUserId, isPrediction: false })
      return acc
    }, [])
    .sort((a, b) => a.status === 'busted' && b.status !== 'busted' ? 1 : b.status === 'busted' && a.status !== 'busted' ? -1 : b.mult - a.mult)
    .map((e, i) => ({ ...e, rank: e.status === 'busted' ? null : i + 1 }))

  // My stake + standing, surfaced on the room-pot card. Investment is my real
  // wager; position is my rank out of everyone in the pot (busted → no rank).
  const myPotEntry = leaderboard.find(e => e.isMe)
  const myInvestment = myPotEntry?.slip.wager ?? 0
  const myInvestmentLabel = `$${Number.isInteger(myInvestment) ? myInvestment : myInvestment.toFixed(2)}`
  const myPositionLabel = myPotEntry?.rank ? `${myPotEntry.rank} / ${leaderboard.length}` : '—'

  // Paper predictions in the same entry shape — wager is the pretend stake that
  // sizes the "would've returned" figure. Never ranked, never in the pot.
  const predictionEntries: LeaderboardEntry[] = members
    .reduce<LeaderboardEntry[]>((acc, m) => {
      const slip = predictionSlips.find(s => s.member_id === m.id)
      if (!slip) return acc
      const mult = slip.mult ?? calcMultiplier(slip.legs)
      // Unpriced (points-based) predictions score per-leg, not all-or-nothing —
      // calcStatus's parlay logic would bust the whole card on one missed leg.
      let status: ReturnType<typeof calcStatus>
      if (slip.wager === 0) {
        const { earned, settled } = predictionScore(slip)
        status = !settled ? 'active' : earned > 0 ? 'won' : 'busted'
      } else {
        status = calcStatus(slip.legs)
      }
      acc.push({ member: m, slip, mult, status, potential: slip.wager * mult, rank: null, isMe: m.user_id === myUserId, isPrediction: true })
      return acc
    }, [])

  // One feed: real slips and predictions together, busted last, best mult first.
  const feed = [...leaderboard, ...predictionEntries]
    .sort((a, b) => a.status === 'busted' && b.status !== 'busted' ? 1 : b.status === 'busted' && a.status !== 'busted' ? -1 : b.mult - a.mult)

  // Predictors micro-ladder — points-scored: earned pts desc, legs hit, then
  // the bolder slate. Renders only when predictions are a contest (≥2 predictors).
  const predictorLadder = predictionEntries
    .map(e => {
      const score = predictionScore(e.slip)
      const legsHit = e.slip.legs.filter(l => l.status === 'hit').length
      return { entry: e, score, legsHit, settled: score.settled }
    })
    .sort((a, b) => comparePredictionScores(a, b))

  const mySlipEntry = leaderboard.find(e => e.isMe) ?? null
  const livePending = hasPendingLegs(realSlips)

  // Squad context per game: how many of the room's legs ride on this match and
  // how they're doing. Drives the card's bottom band. Matched by fixtureId.
  const gameSquad = (g: Match): { riding: number; hit: number; miss: number } => {
    const fx = g.fixtureId
    let riding = 0, hit = 0, miss = 0
    if (!fx) return { riding, hit, miss }
    for (const s of realSlips) {
      for (const leg of s.legs) {
        if (leg.fixtureId != null && String(leg.fixtureId) === String(fx)) {
          riding++
          if (leg.status === 'hit') hit++
          else if (leg.status === 'miss') miss++
        }
      }
    }
    return { riding, hit, miss }
  }

  const handleTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX }
  const handleTouchEnd = (e: React.TouchEvent) => {
    const delta = touchStartX.current - e.changedTouches[0].clientX
    const current = TABS.indexOf(activeTab)
    if (delta > 50 && current < TABS.length - 1) handleSetActiveTab(TABS[current + 1])
    if (delta < -50 && current > 0) handleSetActiveTab(TABS[current - 1])
  }

  // Distance to scroll per game = first item's outer width + the flex gap.
  const railStride = (rail: HTMLDivElement): number => {
    const first = rail.firstElementChild as HTMLElement | null
    if (!first) return rail.clientWidth
    const gap = parseFloat(getComputedStyle(rail).columnGap || '0') || 0
    return first.offsetWidth + gap
  }

  const scrollToCard = (i: number) => {
    setFocusedCardIndex(i)
    const rail = railRef.current
    if (!rail) return
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    // Lock scroll tracking so the selected card applies at once instead of the
    // stats flickering through every game the smooth-scroll passes over. The
    // rail, dots and stats all settle on `i` together.
    programmaticScrollRef.current = true
    if (scrollSettleTimer.current) clearTimeout(scrollSettleTimer.current)
    rail.scrollTo({ left: i * railStride(rail), behavior: reduce ? 'auto' : 'smooth' })
    scrollSettleTimer.current = setTimeout(() => { programmaticScrollRef.current = false }, reduce ? 0 : 450)
  }

  const handleRailScroll = () => {
    // Ignore the programmatic scroll from scrollToCard; only user swipes drive focus.
    if (programmaticScrollRef.current) return
    const rail = railRef.current
    if (!rail || rail.clientWidth === 0) return
    const i = Math.round(rail.scrollLeft / railStride(rail))
    if (i !== focusedCardIndex) setFocusedCardIndex(i)
  }

  // Tapping a score card takes you into the STATS tab for that game (no overlay).
  const showGameStats = (i: number) => {
    setStatsView('game')
    scrollToCard(i)
    handleSetActiveTab('stats')
  }

  // Keep the deck and the active tab loosely in sync: opening CHAT slides to the
  // pot card; leaving chat slides back to the focused game. The deck's structure
  // and height never change, so the tab bar stays cemented regardless.
  useEffect(() => {
    if (activeTab === 'chat') scrollToCard(potIndex)
    else if (focusedCardIndex === potIndex) scrollToCard(focusedGameIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  const handleShare = () => {
    const url = `${window.location.origin}/?code=${room.code}`
    if (navigator.share) void navigator.share({ title: 'Join my Bank', url })
    else void navigator.clipboard?.writeText(url)
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      {/* Header — fixed */}
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 60, height: 72, display: 'flex', alignItems: 'center', padding: '0 24px', borderBottom: `1px solid ${C.border}`, background: C.bg, gap: 12 }}>
        <button type="button" onClick={() => setLeaveOpen(true)}
          style={{ flexShrink: 0, background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px', cursor: 'pointer', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.red, letterSpacing: '0.8px', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          LEAVE
        </button>
        <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 'calc(100% - 200px)', pointerEvents: 'none' }}>
          {room.name}
        </span>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={handleShare}
          style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 1v7M3 4l3-3 3 3M2 9h8" stroke={C.mutedAlt} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {String(room.code)}
          </span>
        </button>
      </div>

      {/* Spacer for fixed header */}
      <div style={{ height: 72 }} />

      {/* Score cards + room pot + tabs — all sticky together as one block. The top
          is ONE fixed-height swipe deck ([games…] then the pot card) shown the same
          on every tab, so the SLIPS/STATS/CHAT bar below stays cemented in place. */}
      <div style={{ position: 'sticky', top: 72, zIndex: 50, background: C.bg }}>
        <style>{`
          .game-rail::-webkit-scrollbar{display:none}
          /* Each card fills the content width (24px page gutter each side); the gap
             lets a sliver of the next card peek so the deck reads as swipeable.
             Desktop: fixed-width cards in a row. */
          @media (min-width: 700px){ .game-rail-item{ flex: 0 0 340px !important; } }
        `}</style>
        <div
          ref={railRef}
          className="game-rail"
          onScroll={handleRailScroll}
          style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', paddingLeft: 24, paddingRight: 24, scrollPaddingInline: 24 }}
        >
          {games.map((g, i) => (
            <div key={i} className="game-rail-item" style={{ flex: '0 0 100%', scrollSnapAlign: 'start' }}>
              <LiveGameCard
                match={g}
                showStats={false}
                flush
                // Outline only on the STATS tab, where the deck is the game switcher.
                active={activeTab === 'stats' && i === focusedGameIndex}
                squad={gameSquad(g)}
                onOpenStats={() => showGameStats(i)}
              />
            </div>
          ))}
          {/* Room-pot card — last in the deck. Two columns: room pot + my
              investment stacked on the left (hairline between), my position on
              the right, with a plain LIVE marker top-right. The pot total leads
              but is given breathing room from the top edge. */}
          <div className="game-rail-item" style={{ flex: '0 0 100%', scrollSnapAlign: 'start' }}>
            <button
              type="button"
              onClick={() => handleSetActiveTab('chat')}
              aria-label={`Room pot $${pot.total.toFixed(2)} — open chat`}
              style={{ width: '100%', margin: '8px 0 0', boxSizing: 'border-box', height: SCORE_CARD_MIN_H, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: 16, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'row', gap: 16 }}
            >
              {/* Left column — room pot (hero) over my investment, hairline between */}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ marginTop: 8 }}>
                  <span style={{ display: 'block', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: 6 }}>Room pot</span>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 40, lineHeight: 0.9, color: C.lime, letterSpacing: '-1.6px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                    ${Math.floor(pot.total)}<span style={{ fontSize: 24, letterSpacing: '-0.8px' }}>.{(pot.total % 1).toFixed(2).slice(2)}</span>
                  </span>
                </div>
                <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
                  <span style={{ display: 'block', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: 4 }}>Your investment</span>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, fontVariantNumeric: 'tabular-nums' }}>{myInvestmentLabel}</span>
                </div>
              </div>

              {/* Right column — LIVE marker up top, my position at the bottom */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end', textAlign: 'right', flexShrink: 0 }}>
                <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.lime, letterSpacing: '0.8px', textTransform: 'uppercase' }}>Live</span>
                <div>
                  <span style={{ display: 'block', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: 4 }}>Position</span>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, letterSpacing: '-1px', fontVariantNumeric: 'tabular-nums' }}>{myPositionLabel}</span>
                </div>
              </div>
            </button>
          </div>
        </div>
        {/* Dot pager — one dot per deck card; the pot dot is a distinct lime pip. */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4, paddingTop: 4 }}>
          {games.map((g, i) => {
            const active = i === focusedCardIndex
            const status = getGameStatus(g)
            const activeColor = status === 'final' ? C.mutedAlt : status === 'upcoming' ? C.muted : C.lime
            const dotStyle: React.CSSProperties = active
              ? { width: 18, height: 7, borderRadius: 4, background: activeColor }
              : { width: 7, height: 7, borderRadius: 4, background: C.borderAccent }
            return (
              <button
                key={i}
                type="button"
                onClick={() => scrollToCard(i)}
                aria-label={`View game ${i + 1} of ${games.length}: ${g.homeCode} versus ${g.awayCode}`}
                aria-current={active}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 20, height: 16, border: 'none', padding: 0, background: 'transparent', cursor: 'pointer' }}
              >
                <span style={{ ...dotStyle, transition: `width 220ms ${E.spring}, background 220ms ${E.spring}` }} />
              </button>
            )
          })}
          {/* Pot pip — outlined lime when idle, filled when focused. */}
          <button
            type="button"
            onClick={() => scrollToCard(potIndex)}
            aria-label="View the room pot"
            aria-current={focusedCardIndex === potIndex}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 20, height: 16, border: 'none', padding: 0, background: 'transparent', cursor: 'pointer' }}
          >
            <span style={{ width: focusedCardIndex === potIndex ? 18 : 7, height: 7, borderRadius: 4, background: focusedCardIndex === potIndex ? C.lime : C.limeOutline, transition: `width 220ms ${E.spring}, background 220ms ${E.spring}` }} />
          </button>
        </div>
        {/* Tab bar */}
        <div style={{ borderBottom: `1px solid ${C.border}`, padding: '12px 24px 8px' }}>
          <div style={{ display: 'flex', width: '100%', background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: 4, gap: 4 }}>
            {TABS.map(tab => {
              const isActive = activeTab === tab
              const labels = { slips: 'SLIPS', stats: 'STATS', chat: 'CHAT' }
              return (
                <button key={tab} type="button" onClick={() => handleSetActiveTab(tab)}
                  style={{
                    flex: 1, padding: '8px 0',
                    background: isActive ? C.lime : 'transparent',
                    border: 'none', borderRadius: 4, cursor: 'pointer',
                    fontFamily: SF, fontWeight: 700, fontSize: 12,
                    letterSpacing: '0.8px',
                    color: isActive ? C.limeDark : C.mutedAlt,
                    textTransform: 'uppercase',
                    transition: 'background 150ms, color 150ms',
                    position: 'relative',
                  }}
                >
                  {labels[tab]}
                  {chatUnreadCount > 0 && tab === 'chat' && activeTab !== 'chat' && (
                    <span style={{ position: 'absolute', top: -4, right: -4, width: 10, height: 10, borderRadius: '50%', background: C.lime, pointerEvents: 'none' }} />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>{/* end sticky block */}

      {/* Swipeable content area */}
      <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} style={{ paddingBottom: 96 }}>

        {/* SLIPS TAB */}
        {activeTab === 'slips' && (
          <div style={{ padding: '16px 24px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* FINAL — review banner: shown once nothing left can change the result */}
            {settleReady && leaderboard.length > 0 && (
              <div style={{ background: C.surface, border: `1px solid ${C.lime}`, borderRadius: 4, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <Label style={{ color: C.lime, display: 'block', marginBottom: 4 }}>FINAL</Label>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>
                    All games final · ready to settle
                  </span>
                  <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, display: 'block', marginTop: 2 }}>
                    Close the session to reveal the payouts.
                  </span>
                </div>
                {isHost ? (
                  <button onClick={onSettle} disabled={settling}
                    style={{ width: '100%', height: 48, background: settling ? C.surface2 : C.lime, border: `1px solid ${settling ? C.borderAccent : C.lime}`, borderRadius: 4, cursor: settling ? 'default' : 'pointer', opacity: settling ? 0.6 : 1, fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: settling ? C.mutedAlt : C.limeDark, textTransform: 'uppercase', transition: `background 150ms ${E.pop}, color 150ms ${E.pop}` }}>
                    {settling ? 'CLOSING…' : 'CONFIRM & CLOSE →'}
                  </button>
                ) : (
                  <Label style={{ color: C.mutedAlt }}>Waiting for host to close the session…</Label>
                )}
              </div>
            )}
            {predictorLadder.length >= 2 && (
              <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '10px 12px', marginBottom: 4 }}>
                <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', textTransform: 'uppercase', color: C.limeOutline, marginBottom: 8 }}>
                  PREDICTORS · POINTS
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {predictorLadder.map(({ entry, score, settled }, i) => (
                    <div key={entry.slip.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.muted, width: 14 }}>{i + 1}</span>
                      <span style={{ fontFamily: SF, fontWeight: entry.isMe ? 700 : 400, fontSize: 14, color: entry.isMe ? C.lime : C.text, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.member.name}
                      </span>
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: score.earned > 0 ? C.lime : C.mutedAlt }}>
                        {`${score.earned} PTS`}{settled ? '' : ' · live'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {feed.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textAlign: 'center', padding: '48px 24px' }}>
                <div style={{ fontFamily: SF, fontSize: 32 }}>👀</div>
                <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>You&apos;re watching empty-handed</div>
                <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Add your slip — or predict for free to see what you&apos;d have won.</div>
                <button type="button" onClick={onPredict}
                  style={{ marginTop: 8, background: 'transparent', border: 'none', padding: '4px 6px', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.4px', color: C.lime, borderBottom: `1.5px dashed ${C.borderAccent}` }}>
                  Predict free →
                </button>
              </div>
            ) : (
              feed.map(entry => (
                <LeaderboardCard key={entry.slip.id} entry={entry} slipReactions={slipReactions} myMemberId={myMemberId} onLegToggle={onLegToggle} onToggleSlipReaction={onToggleSlipReaction} showGameBadge={isMultiGame} />
              ))
            )}

            {/* Only nudge a free prediction to watchers with no skin in the game.
                Once you've got a slip in, the prompt disappears. */}
            {feed.length > 0 && !hasMySlip && !hasMyPrediction && (
              <button type="button" onClick={onPredict}
                style={{ width: '100%', background: 'transparent', border: `1.5px dashed ${C.borderAccent}`, borderRadius: 4, padding: '14px 16px', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.lime, letterSpacing: '0.4px', marginTop: 8 }}>
                + Add a free prediction
              </button>
            )}
          </div>
        )}

        {/* STATS TAB */}
        {activeTab === 'stats' && (
          <div>
            {statsView === 'game' ? (
              <div style={{ margin: '12px 0 0' }}>
                {/* The sticky score rail above is the game switcher on this tab
                    (swipe/tap to change which game's stats show below). */}
                <MatchStatsSheet match={focusedGame} open inline onClose={() => handleSetActiveTab('slips')} />
              </div>
            ) : isMultiGame ? (
              (() => {
                // Per-game player stats. Skip games with no player props so the
                // view stays tight; if no game has any, show the empty state once.
                const anyProps = games.some(g =>
                  slips.some(s => s.legs.some(l => l.fixtureId === g.fixtureId && l.tracking?.playerName))
                )
                if (!anyProps) {
                  return <PlayerStatsView slips={slips} members={members} players={livePlayerStats} sport={match.sport ?? 'soccer'} rosterPlayers={match.players ?? []} />
                }
                return games.map((g, i) => (
                  <div key={g.fixtureId ?? i} style={{ marginTop: i === 0 ? 12 : 4 }}>
                    <GameSectionHeading match={g} />
                    <PlayerStatsView
                      slips={slips}
                      members={members}
                      players={livePlayerStats}
                      sport={g.sport ?? 'soccer'}
                      rosterPlayers={g.players ?? []}
                      fixtureId={g.fixtureId}
                      hideEmpty
                    />
                  </div>
                ))
              })()
            ) : (
              <PlayerStatsView slips={slips} members={members} players={livePlayerStats} sport={match.sport ?? 'soccer'} rosterPlayers={match.players ?? []} />
            )}
          </div>
        )}

        {/* CHAT TAB */}
        {activeTab === 'chat' && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <GroupChat
              messages={chatProps.messages}
              reactions={chatProps.reactions}
              members={chatProps.members}
              myMemberId={chatProps.myMemberId}
              onSendMessage={chatProps.onSendMessage}
              onToggleReaction={chatProps.onToggleReaction}
              hideInput
              input={chatInput}
              onInputChange={setChatInput}
              onSend={handleChatSend}
              sending={chatSending}
              sendError={chatSendError}
            />
          </div>
        )}
      </div>

      {/* Per-tab bottom actions */}
      {/* Fixed bottom bar — same height on every tab */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(19,19,19,0.96)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: `1px solid ${C.border}`, padding: '12px 24px 24px', zIndex: 100 }}>
        {activeTab === 'slips' && !hasMySlip && (
          <button type="button" onClick={onAddSlip}
            style={{ width: '100%', height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.limeDark, textTransform: 'uppercase' }}>
            + ADD SLIP
          </button>
        )}

        {activeTab === 'stats' && (
          <div style={{ display: 'flex', gap: 8 }}>
            {(['player', 'game'] as StatsView[]).map(v => (
              <button key={v} type="button" onClick={() => setStatsView(v)}
                style={{
                  flex: 1, height: 48,
                  background: statsView === v ? C.lime : 'transparent',
                  border: `1px solid ${statsView === v ? C.lime : C.border}`,
                  borderRadius: 4, cursor: 'pointer',
                  fontFamily: SF, fontWeight: 700, fontSize: 12,
                  letterSpacing: '0.8px',
                  color: statsView === v ? C.limeDark : C.mutedAlt,
                  textTransform: 'uppercase',
                  transition: 'background 150ms, color 150ms',
                }}>
                {v === 'player' ? 'PLAYER STATS' : 'GAME STATS'}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'chat' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {chatSendError && (
              <div style={{ position: 'absolute', bottom: '100%', left: 24, right: 24, padding: '6px 12px', background: C.redDark, border: `1px solid ${C.redBorder}`, borderRadius: 4, marginBottom: 4 }}>
                <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{chatSendError}</span>
              </div>
            )}
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleChatSend() } }}
              placeholder="Message group…"
              maxLength={500}
              style={{ flex: 1, height: 48, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: '0 12px', fontFamily: SF, fontSize: 16, color: C.text, outline: 'none' }}
            />
            <button type="button" onClick={() => void handleChatSend()} disabled={!chatInput.trim() || chatSending} aria-label="Send message"
              style={{ width: 48, height: 48, background: (chatInput.trim() && !chatSending) ? C.lime : C.surface, border: 'none', borderRadius: 4, cursor: (chatInput.trim() && !chatSending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0, transition: 'background 120ms' }}>
              ↑
            </button>
          </div>
        )}

        {activeTab === 'slips' && hasMySlip && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => setSlipSheetOpen(o => !o)}
              style={{ flex: 3, height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.limeDark, textTransform: 'uppercase' }}
            >
              YOUR SLIP
            </button>
            <button
              type="button"
              onClick={onEditSlip}
              style={{ flex: 1, height: 48, background: 'transparent', border: `1px solid ${C.borderAccent}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.text, textTransform: 'uppercase' }}
            >
              EDIT
            </button>
          </div>
        )}
      </div>

      {/* YOUR SLIP sheet */}
      {slipSheetOpen && mySlipEntry && (
        <>
          <div onClick={() => setSlipSheetOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 98 }} />
          <div style={{ position: 'fixed', bottom: 84, left: 0, right: 0, zIndex: 99, padding: '0 24px' }}>
            <div style={{ background: C.surface, border: `1px solid ${C.borderAccent}`, borderRadius: '4px 4px 0 0', padding: '16px' }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', textTransform: 'uppercase', color: C.lime, marginBottom: 12 }}>
                YOUR SLIP
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {mySlipEntry.slip.legs.map((leg, i) => {
                  const statusLabel = leg.status === 'hit' ? 'HIT' : leg.status === 'miss' ? 'MISS' : 'OPEN'
                  const statusColor = leg.status === 'hit' ? C.lime : leg.status === 'miss' ? C.red : C.mutedAlt
                  return (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: i < mySlipEntry.slip.legs.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                      <span style={{ fontFamily: SF, fontSize: 14, color: C.text, minWidth: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
                        {leg.text}
                        <GradeTierBadge leg={leg} />
                      </span>
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', color: statusColor, flexShrink: 0, marginLeft: 8 }}>{statusLabel}</span>
                    </div>
                  )
                })}
              </div>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.lime, marginTop: 12 }}>
                {formatMult(mySlipEntry.mult)} · ${mySlipEntry.slip.wager.toFixed(2)} → +${(mySlipEntry.slip.wager * mySlipEntry.mult).toFixed(2)} if hits
              </div>
            </div>
          </div>
        </>
      )}

      {/* Leave confirmation */}
      {leaveOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 300, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center' }} onClick={() => setLeaveOpen(false)}>
          <div style={{ width: '100%', maxWidth: 430, background: C.surface, borderTop: `1px solid ${C.border}`, borderRadius: R.base, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }} onClick={e => e.stopPropagation()}>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>Leave room?</span>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>
              You can rejoin with code <strong style={{ color: C.white }}>{room.code}</strong> if you change your mind.
            </span>
            {/* Host can end the session early; warn when parlays are still live. */}
            {isHost && leaderboard.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4, borderTop: `1px solid ${C.border}`, marginTop: 4 }}>
                {livePending && (
                  <span style={{ fontFamily: SF, fontSize: 14, color: C.warning, lineHeight: 1.5 }}>
                    {slips.filter(s => calcStatus(s.legs) === 'active').length} {slips.filter(s => calcStatus(s.legs) === 'active').length === 1 ? 'parlay is' : 'parlays are'} still live — settling now locks them as-is.
                  </span>
                )}
                <button type="button" onClick={onSettle} disabled={settling}
                  style={{ width: '100%', padding: '14px 0', background: 'transparent', border: `1px solid ${C.lime}`, borderRadius: 4, cursor: settling ? 'default' : 'pointer', opacity: settling ? 0.5 : 1, fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.lime, textTransform: 'uppercase' }}>
                  {settling ? 'SETTLING…' : 'End session & settle now'}
                </button>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button type="button" onClick={() => setLeaveOpen(false)}
                style={{ flex: 1, padding: '14px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>
                STAY
              </button>
              <button type="button" onClick={onLeave}
                style={{ flex: 1, padding: '14px 0', background: C.red, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.redDark, textTransform: 'uppercase' }}>
                LEAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
