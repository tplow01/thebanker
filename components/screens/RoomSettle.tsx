'use client'

import { useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import { calcMultiplier, calcStatus, formatMult, roomGames } from '@/lib/helpers'
import { useCountUp } from '@/lib/useCountUp'
import PayoutRow, { type SettleEntry } from '@/components/screens/settle/PayoutRow'
import type { Room, Member, Slip } from '@/types'

interface RoomSettleProps {
  room: Room
  members: Member[]
  slips: Slip[]
  myUserId: string
  onGoHome: () => void
}

// Choreography timings (ms from mount, i.e. after the BANKER loader curtain).
const T_HERO_COUNT = 200 // squad P/L count-up start
const T_PERSONAL = 1250 // personal strip entrance
const T_LIST_HEADING = 2100
const T_LIST_START = 2200 // first (lowest) row lands
const ROW_DUR = 220
const ord = (n: number) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]) }

export default function RoomSettle({ room, members, slips, myUserId, onGoHome }: RoomSettleProps) {
  const [reduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  const { match } = room
  const games = roomGames(room)
  const fixtureSummary = games.length > 1
    ? `${games.length} games · ${games.map(g => `${g.homeCode}·${g.awayCode}`).join(', ')}`
    : `${match.competition} · ${match.homeName} vs ${match.awayName}`

  const results: SettleEntry[] = members
    .map(m => {
      const slip = slips.find(s => s.member_id === m.id)
      if (!slip) return null
      const mult = calcMultiplier(slip.legs)
      const status = calcStatus(slip.legs)
      const payout = status === 'won' ? slip.wager * mult - slip.wager : -slip.wager
      return { member: m, slip, mult, status, payout, isMe: m.user_id === myUserId }
    })
    .filter((r): r is SettleEntry => r !== null)
    .sort((a, b) => b.payout - a.payout)

  const totalIn = results.reduce((s, r) => s + r.slip.wager, 0)
  // Squad net P/L: payouts are already net (won → profit, lost → −wager).
  const netPnl = results.reduce((s, r) => s + r.payout, 0)
  const isUp = netPnl >= 0
  const roi = totalIn > 0 ? ((netPnl / totalIn) * 100).toFixed(0) : '0'
  const hasWinner = results.some(r => r.status === 'won')
  const mvp = hasWinner ? results[0] : null

  // My own result — surfaced as its own beat under the squad hero.
  const myIndex = results.findIndex(r => r.isMe)
  const myEntry = myIndex >= 0 ? results[myIndex] : null

  // Rank-based stagger: rows render winner-at-top, but the delay is inverted so
  // the #1 winner lands LAST. Step is clamped so a big squad still resolves fast.
  const n = results.length
  const step = Math.min(130, 1600 / Math.max(n - 1, 1))
  const rowDelay = (i: number) => T_LIST_START + (n - 1 - i) * step
  const winnerLand = T_LIST_START + (n - 1) * step
  const mvpDelay = winnerLand + ROW_DUR + 150
  const barDelay = winnerLand + ROW_DUR + 550

  // Count-ups (hooks must be unconditional).
  const heroCount = useCountUp(Math.abs(netPnl), { durationMs: 900, delayMs: T_HERO_COUNT, enabled: !reduce })
  const myCount = useCountUp(myEntry ? Math.abs(myEntry.payout) : 0, { durationMs: 700, delayMs: T_PERSONAL + 60, enabled: !reduce })

  const anim = (name: 'rsRow' | 'rsPop', delay: number, dur = 260) => reduce ? undefined : { animation: `${name} ${dur}ms ${E.spring} both`, animationDelay: `${delay}ms` }

  const handleShare = () => {
    const mvpLine = mvp ? `🏆 ${mvp.member.name} (${formatMult(mvp.mult)})\n` : ''
    const pnlLine = isUp
      ? `Squad return: +$${Math.abs(netPnl).toFixed(2)} (${roi}% ROI)`
      : `Squad P/L: −$${Math.abs(netPnl).toFixed(2)} (${roi}% ROI)`
    const text = `The Banker — ${room.name}\n${mvpLine}${pnlLine}`
    if (navigator.share) navigator.share({ title: 'The Banker results', text })
    else navigator.clipboard?.writeText(text)
  }

  return (
    <div className="rs-root" style={{ minHeight: '100vh', background: C.bg, paddingBottom: 96 }}>
      {/* Reveal keyframes injected here (not globals.css) so they always load and
          survive CSS tree-shaking, and a scoped reduced-motion guard. */}
      <style>{`
        @keyframes rsPop { from { opacity:0; transform: scale(0.96) translateY(8px) } to { opacity:1; transform:none } }
        @keyframes rsRow { from { opacity:0; transform: translateY(12px) } to { opacity:1; transform:none } }
        @keyframes rsBurst { from { opacity:.5; transform: scale(.6) } to { opacity:0; transform: scale(1.6) } }
        @keyframes rsGlow { 0%,100% { box-shadow:0 0 0 0 rgba(195,244,0,0) } 50% { box-shadow:0 0 34px 4px rgba(195,244,0,.4) } }
        @media (prefers-reduced-motion: reduce) {
          .rs-root, .rs-root * { animation-duration:.001ms !important; animation-delay:0ms !important; transition-duration:.001ms !important }
        }
      `}</style>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px', borderBottom: `1px solid ${C.border}` }}>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>{room.name}</span>
      </div>

      <div style={{ padding: '16px 0 0', textAlign: 'center', ...anim('rsRow', 0, 150) }}>
        <h1 style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.text, textTransform: 'uppercase', margin: 0 }}>
          ROOM SETTLED
        </h1>
        <p style={{ fontFamily: SF, fontSize: 16, color: C.mutedAlt, margin: '4px 0 0', padding: '0 24px' }}>
          {fixtureSummary}
        </p>
      </div>

      {/* Squad P/L — celebratory lime when up, sober when down. Count-up hero. */}
      <div
        style={{
          margin: '16px 24px 0',
          background: isUp ? C.lime : C.surface2,
          border: isUp ? 'none' : `1px solid ${C.borderAccent}`,
          borderRadius: 4,
          height: 144,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          ...(reduce ? {} : { animation: `rsPop 260ms ${E.spring} both${isUp ? `, rsGlow 900ms ${E.pop} 1000ms 1` : ''}`, animationDelay: '150ms' }),
        }}
      >
        <Label style={{ color: isUp ? C.limeDark : C.mutedAlt, opacity: 0.8, marginBottom: 8 }}>
          {isUp ? 'TOTAL SQUAD RETURN' : 'TOTAL SQUAD P/L'}
        </Label>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 48, color: isUp ? C.limeDark : C.red, fontVariantNumeric: 'tabular-nums' }}>
          {isUp ? '+' : '−'}${heroCount.toFixed(2)}
        </span>
        <span style={{ fontFamily: SF, fontSize: 14, color: isUp ? C.limeDark : C.mutedAlt, marginTop: 8 }}>
          {isUp ? '↗ +' : '↘ '}{roi}% ROI
        </span>
      </div>

      {/* Personal result — my own return, its own beat under the squad hero. */}
      {myEntry && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.surface2,
            border: `1px solid ${C.lime}`,
            borderRadius: 4,
            padding: '14px 17px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            ...anim('rsPop', T_PERSONAL),
          }}
        >
          <div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.lime, letterSpacing: '0.96px', marginBottom: 4 }}>
              {myEntry.payout >= 0 ? 'YOUR RETURN' : 'YOUR P/L'}
            </div>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: myEntry.payout >= 0 ? C.lime : C.red, fontVariantNumeric: 'tabular-nums' }}>
              {myEntry.payout >= 0 ? '+' : '−'}${myCount.toFixed(2)}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>{ord(myIndex + 1)}</div>
            <Label style={{ color: C.mutedAlt }}>{formatMult(myEntry.mult)} · {myEntry.slip.legs.length} legs</Label>
          </div>
        </div>
      )}

      {/* MVP — crowned as the final flourish, after the winner row lands. */}
      {mvp && (
        <div
          style={{
            margin: '24px 24px 0',
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: 17,
            display: 'flex',
            gap: 16,
            alignItems: 'center',
            position: 'relative',
            overflow: 'hidden',
            ...anim('rsPop', mvpDelay, 300),
          }}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(195,244,0,0.1), transparent)' }} />
          {!reduce && (
            <div style={{ position: 'absolute', left: 28, top: '50%', width: 60, height: 60, marginTop: -30, borderRadius: '50%', background: 'radial-gradient(circle, rgba(195,244,0,0.55), transparent 70%)', animation: `rsBurst 550ms ${E.pop} both`, animationDelay: `${mvpDelay + 60}ms`, pointerEvents: 'none' }} />
          )}
          <div style={{ background: C.card, border: `1px solid ${C.lime}`, borderRadius: 4, padding: 9, flexShrink: 0, position: 'relative', fontSize: 24 }}>
            🏆
          </div>
          <div style={{ flex: 1, position: 'relative' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.lime, letterSpacing: '0.96px', marginBottom: 4 }}>
              Session MVP
            </div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.text }}>{mvp.member.name}</div>
            <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>
              {formatMult(mvp.mult)} · {mvp.slip.legs.length}-leg parlay
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0, position: 'relative' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.lime }}>
              +${mvp.payout.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* Payout list — rows stagger in, winner lands last. */}
      <div style={{ margin: '24px 24px 0' }}>
        <h2 style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, textTransform: 'uppercase', margin: '0 0 8px', ...anim('rsRow', T_LIST_HEADING, 200) }}>
          PAYOUT
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {results.map((r, i) => (
            <PayoutRow
              key={r.member.id}
              entry={r}
              rank={i + 1}
              isTop={i === 0 && hasWinner}
              revealDelay={rowDelay(i)}
              reduce={reduce}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'rgba(19,19,19,0.94)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderTop: `1px solid ${C.border}`,
          padding: '16px 24px',
          ...anim('rsRow', barDelay, 240),
        }}
      >
        <div style={{ maxWidth: 430, margin: '0 auto' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={onGoHome}
            style={{
              flex: 1,
              height: 48,
              background: C.surface2,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 4,
              cursor: 'pointer',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: C.text,
              textTransform: 'uppercase',
              transition: `background 150ms ${E.pop}, color 150ms ${E.pop}`,
            }}
          >
            HOME
          </button>
          <button
            onClick={handleShare}
            style={{
              flex: 1,
              height: 48,
              background: C.lime,
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: C.limeDark,
              textTransform: 'uppercase',
              transition: `background 150ms ${E.pop}, color 150ms ${E.pop}`,
            }}
          >
            SHARE ROOM
          </button>
        </div>
        </div>
      </div>
    </div>
  )
}
