'use client'

import { useState, useEffect, useRef } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Match } from '@/types'
import { isRegistrySport } from '@/lib/sports/registry'

// Custom easing curves — never use default ease/ease-in-out
const EASE_OUT_SPRING = 'cubic-bezier(0.22, 1, 0.36, 1)' // smooth spring deceleration
const EASE_OUT_FAST   = 'cubic-bezier(0, 0, 0.3, 1)'     // quick flash/pop, fast ease-out

// Height of a score-only card. The chat-tab room-pot box matches this so the
// SLIPS/STATS/CHAT tab bar sits at the same offset on every tab.
export const SCORE_CARD_MIN_H = 160

interface LiveGameCardProps {
  match: Match
  onOpenStats: () => void
  /** Hide the 4-stat grid (stats live in the STATS tab when in the score rail). */
  showStats?: boolean
  /** Focused card in a multi-game rail — outlined in lime. */
  active?: boolean
  /** Squad context for the bottom band: how many of the room's legs ride on this game. */
  squad?: { riding: number; hit: number; miss: number } | null
  /** Room pot for the bottom band: total money staked + bettor count. Takes the
   *  bottom-band slot when provided (room-wide, so single-game cards only). */
  pot?: { total: number; bettors: number } | null
  /** Rail mode: drop the side margins so the card fills its carousel slot. */
  flush?: boolean
}

function getLiveText(match: Match): string {
  if (match.time < 0) return 'FINAL'
  if (match.time <= 0) return 'UPCOMING'
  if (isRegistrySport(match.sport)) return match.timeDisplay ?? 'LIVE'
  if (match.sport === 'basketball') {
    const period = match.time > 4 ? `OT${match.time - 4}` : `Q${match.time}`
    return match.timeDisplay ? `${period} ${match.timeDisplay}` : period
  }
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

// For an upcoming game, the top-left badge shows when it kicks off (local time)
// rather than the static word UPCOMING. Compact so it stays inside the pill:
// time only when the game is today, short day prefix otherwise. Mirrors the
// startDate → local-time logic in Pregame/GamePicker. Falls back to UPCOMING.
function getKickoffLabel(match: Match): string {
  if (!match.startDate) return 'UPCOMING'
  const date = new Date(match.startDate)
  if (Number.isNaN(date.getTime())) return 'UPCOMING'
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  const t = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).toUpperCase()
  if (date.toDateString() === now.toDateString()) return t
  if (date.toDateString() === tomorrow.toDateString()) return `TMRW ${t}`
  return date.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase() + ` ${t}`
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 0, textAlign: 'center' }}>
      <Label style={{ display: 'block', marginBottom: 4, fontSize: 12, letterSpacing: '0.96px' }}>{label}</Label>
      <span style={{ display: 'block', fontFamily: SF, fontWeight: 500, fontSize: 12, color: C.white, letterSpacing: '0.4px', lineHeight: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {value}
      </span>
    </div>
  )
}

type ScorePhase = 'idle' | 'pop' | 'settle'

function AnimatedScore({ value }: { value: number }) {
  const prevRef = useRef(value)
  const [phase, setPhase] = useState<ScorePhase>('idle')

  useEffect(() => {
    if (value !== prevRef.current) {
      prevRef.current = value
      // Pop instantly, then settle back with spring curve
      setPhase('pop')
      const t1 = setTimeout(() => setPhase('settle'), 80)
      const t2 = setTimeout(() => setPhase('idle'), 80 + 400)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }
  }, [value])

  const color = phase === 'idle' ? C.white : C.lime
  const scale = phase === 'pop' ? 'scale(1.28)' : 'scale(1)'
  // Pop phase: instant snap up. Settle phase: spring back. Idle: no transition.
  const transition =
    phase === 'pop'    ? `transform 80ms ${EASE_OUT_FAST}, color 80ms ${EASE_OUT_FAST}` :
    phase === 'settle' ? `transform 400ms ${EASE_OUT_SPRING}, color 350ms ${EASE_OUT_SPRING}` :
    'none'

  return (
    <span
      style={{
        fontFamily: SF,
        fontWeight: 700,
        fontSize: 40,
        lineHeight: '44px',
        color,
        letterSpacing: '-0.96px',
        display: 'inline-block',
        transform: scale,
        transition,
        willChange: 'transform, color',
      }}
    >
      {value}
    </span>
  )
}

export default function LiveGameCard({ match, onOpenStats, showStats = true, active = false, squad, pot, flush = false }: LiveGameCardProps) {
  const isLive = match.time > 0
  const isFinal = match.time < 0
  const liveText = getLiveText(match)

  const prevHomeRef = useRef(match.homeScore)
  const prevAwayRef = useRef(match.awayScore)
  const [borderFlash, setBorderFlash] = useState(false)

  useEffect(() => {
    if (match.homeScore !== prevHomeRef.current || match.awayScore !== prevAwayRef.current) {
      prevHomeRef.current = match.homeScore
      prevAwayRef.current = match.awayScore
      setBorderFlash(true)
      const t = setTimeout(() => setBorderFlash(false), 180)
      return () => clearTimeout(t)
    }
  }, [match.homeScore, match.awayScore])

  const isUpcoming = match.time === 0
  const statsMap = new Map(
    match.stats.map(([label, value]) => [label.toLowerCase().replace(/[^a-z0-9]/g, ''), value])
  )
  const stats = match.sport === 'basketball'
    ? ([
        ['AST',  isUpcoming ? '—' : (statsMap.get('ast')  ?? statsMap.get('assists')   ?? '—')],
        ['REB',  isUpcoming ? '—' : (statsMap.get('reb')  ?? statsMap.get('rebounds')  ?? '—')],
        ['3PM',  isUpcoming ? '—' : (statsMap.get('3pm')  ?? statsMap.get('3pmade')    ?? '—')],
        ['TO',   isUpcoming ? '—' : (statsMap.get('to')   ?? statsMap.get('turnovers') ?? '—')],
      ] as const)
    : ([
        ['POSS',    isUpcoming ? '—' : (statsMap.get('poss')    ?? statsMap.get('possession')    ?? '—')],
        ['SOT',     isUpcoming ? '—' : (statsMap.get('sot')     ?? statsMap.get('shotsontarget') ?? '—')],
        ['SHOTS',   isUpcoming ? '—' : (statsMap.get('shots')   ?? statsMap.get('totalshots')    ?? '—')],
        ['CORNERS', isUpcoming ? '—' : (statsMap.get('corners') ?? statsMap.get('cornerkicks')   ?? '—')],
      ] as const)

  return (
    <>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes live-dot-pulse {
            0%, 100% { opacity: 1; }
            50%       { opacity: 0.2; }
          }
          .live-dot-animate {
            animation: live-dot-pulse 1.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
          }
        }
        .live-game-card:focus-visible {
          outline: 2px solid ${C.lime};
          outline-offset: 3px;
        }
        .live-game-card:active {
          transform: scale(0.98);
          background: ${C.surface2};
          transition: transform 80ms ${EASE_OUT_FAST};
        }
      `}</style>
      <button
        type="button"
        className="live-game-card"
        onClick={onOpenStats}
        aria-label={`View match stats for ${match.homeName} versus ${match.awayName}`}
        style={{
          width: flush ? '100%' : 'calc(100% - 48px)',
          margin: flush ? '8px 0 0' : '8px 24px 0',
          boxSizing: 'border-box',
          background: C.surface2,
          border: `1px solid ${borderFlash || active ? C.lime : C.borderAccent}`,
          borderRadius: 4,
          padding: 16,
          // Fixed height so every score card is uniform AND the chat-tab pot box
          // (which matches SCORE_CARD_MIN_H) leaves the tab bar in the same place.
          minHeight: showStats ? 196 : SCORE_CARD_MIN_H,
          cursor: 'pointer',
          textAlign: 'left',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          // Border: instant flash on, slow ease-off
          transition: borderFlash
            ? `border-color 0ms`
            : `border-color 180ms ${EASE_OUT_SPRING}, transform 120ms ${EASE_OUT_FAST}, background 120ms ${EASE_OUT_FAST}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: C.card, border: `1px solid ${C.borderAccent}`, padding: '5px 9px', fontVariantNumeric: 'tabular-nums' }}>
            <div
              className={isLive ? 'live-dot-animate' : undefined}
              style={{ width: 7, height: 7, borderRadius: '50%', background: isLive ? C.red : C.mutedAlt, flexShrink: 0 }}
            />
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.text, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', lineHeight: '12px' }}>
              {isUpcoming ? getKickoffLabel(match) : liveText}
            </span>
          </div>
          <Label style={{ color: C.mutedAlt, textAlign: 'right', fontSize: 12, letterSpacing: '0.96px' }}>
            {match.competition}
          </Label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1.2, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {match.homeCode}
            </div>
            <div style={{ marginTop: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: '16.8px', letterSpacing: '0.56px' }}>
              {match.homeName}
            </div>
          </div>

          <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: isUpcoming ? '5px 14px' : '5px 16px', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, justifyContent: 'center', minWidth: 56 }}>
            {isUpcoming ? (
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.mutedAlt, letterSpacing: '0.5px', lineHeight: '28px' }}>VS</span>
            ) : (
              <>
                <AnimatedScore value={match.homeScore} />
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.mutedAlt, lineHeight: '28px' }}>-</span>
                <AnimatedScore value={match.awayScore} />
              </>
            )}
          </div>

          <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1.2, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {match.awayCode}
            </div>
            <div style={{ marginTop: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: '16.8px', letterSpacing: '0.56px' }}>
              {match.awayName}
            </div>
          </div>
        </div>

        {/* Bottom band — fixed height so the carousel never jumps. Shows squad
            context (how many of the room's legs ride on this game) when provided. */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 17 }}>
          <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, letterSpacing: '0.4px', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {pot ? (
              pot.bettors === 0 ? (
                'No slips in the pot yet'
              ) : (
                <>
                  <span style={{ color: C.lime }}>${pot.total.toFixed(2)}</span> in the pot · {pot.bettors} bettor{pot.bettors === 1 ? '' : 's'}
                </>
              )
            ) : squad === undefined ? (
              isUpcoming ? 'AWAITING KICK-OFF' : isFinal ? 'FULL TIME' : 'GAME STATS'
            ) : squad === null || squad.riding === 0 ? (
              'No squad picks on this game'
            ) : (
              <>
                {squad.riding} leg{squad.riding === 1 ? '' : 's'} riding
                {squad.hit > 0 && <span style={{ color: C.lime }}> · {squad.hit} hit</span>}
                {squad.miss > 0 && <span style={{ color: C.red }}> · {squad.miss} miss</span>}
              </>
            )}
          </span>
          <span style={{ fontFamily: SF, fontSize: 14, color: C.lime, letterSpacing: '0.4px', fontWeight: 500, flexShrink: 0, paddingLeft: 10 }}>STATS →</span>
        </div>
        {showStats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, alignItems: 'center', width: '100%' }}>
            {stats.map(([label, value], index) => (
              <StatCell key={`${label}-${index}`} label={label} value={value} />
            ))}
          </div>
        )}
      </button>
    </>
  )
}
