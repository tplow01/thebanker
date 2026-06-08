'use client'

import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import { calcMultiplier, calcStatus, formatMult } from '@/lib/helpers'
import type { Room, Member, Slip } from '@/types'

interface SettleEntry {
  member: Member
  slip: Slip
  mult: number
  status: 'active' | 'won' | 'busted'
  payout: number
  isMe: boolean
}

interface RoomSettleProps {
  room: Room
  members: Member[]
  slips: Slip[]
  myUserId: string
  onGoHome: () => void
}

export default function RoomSettle({ room, members, slips, myUserId, onGoHome }: RoomSettleProps) {
  const { match } = room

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

  const totalReturn = results.reduce((s, r) => s + Math.max(0, r.payout), 0)
  const totalIn = results.reduce((s, r) => s + r.slip.wager, 0)
  const roi = totalIn > 0 ? ((totalReturn / totalIn) * 100).toFixed(0) : '0'
  const mvp = results[0]

  const handleShare = () => {
    const text = `The Banker — ${room.name}\n🏆 ${mvp?.member.name ?? 'No MVP'} (${mvp ? formatMult(mvp.mult) : 'x0'})\nSquad return: +$${totalReturn.toFixed(2)} (${roi}% ROI)`
    if (navigator.share) navigator.share({ title: 'The Banker results', text })
    else navigator.clipboard?.writeText(text)
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: 96 }}>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px', borderBottom: `1px solid ${C.border}` }}>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>{room.name}</span>
      </div>

      <div style={{ padding: '16px 0 0', textAlign: 'center' }}>
        <h1 style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.text, textTransform: 'uppercase', margin: 0 }}>
          ROOM SETTLED
        </h1>
        <p style={{ fontFamily: SF, fontSize: 16, color: C.mutedAlt, margin: '4px 0 0' }}>
          {match.competition} · {match.homeName} vs {match.awayName}
        </p>
      </div>

      {/* Total return */}
      <div
        style={{
          margin: '16px 24px 0',
          background: C.lime,
          borderRadius: 4,
          height: 144,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Label style={{ color: C.limeDark, opacity: 0.8, marginBottom: 8 }}>TOTAL SQUAD RETURN</Label>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 48, color: C.limeDark }}>
          +${totalReturn.toFixed(2)}
        </span>
        <span style={{ fontFamily: SF, fontSize: 14, color: C.limeDark, marginTop: 8 }}>↗ +{roi}% ROI</span>
      </div>

      {/* MVP */}
      {mvp && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: 17,
            display: 'flex',
            gap: 16,
            alignItems: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(to right, rgba(195,244,0,0.1), transparent)',
            }}
          />
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.lime}`,
              borderRadius: 4,
              padding: 9,
              flexShrink: 0,
              position: 'relative',
              fontSize: 24,
            }}
          >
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

      {/* Payout list */}
      <div style={{ margin: '24px 24px 0' }}>
        <h2 style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, textTransform: 'uppercase', margin: '0 0 8px' }}>
          PAYOUT
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {results.map((r, i) => (
            <div
              key={r.member.id}
              style={{
                position: 'relative',
                background: C.surface2,
                border: `1px solid ${C.borderAccent}`,
                borderRadius: 4,
                padding: 17,
                overflow: 'hidden',
              }}
            >
              {r.isMe && (
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: C.lime }} />
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      background: C.card,
                      border: `1px solid ${r.isMe ? C.lime : C.borderAccent}`,
                      borderRadius: 2,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: r.isMe ? C.lime : C.white }}>
                      {i + 1}
                    </span>
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white }}>
                        {r.member.name}
                      </span>
                      {i === 0 && (
                        <div style={{ background: C.lime, borderRadius: 2, padding: '2px 8px' }}>
                          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.limeDarker, letterSpacing: '0.96px' }}>
                            MVP
                          </span>
                        </div>
                      )}
                    </div>
                    <Label style={{ color: C.mutedAlt }}>Buy-in: ${r.slip.wager.toFixed(2)}</Label>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontFamily: SF,
                      fontWeight: 700,
                      fontSize: 20,
                      color: r.payout >= 0 ? C.lime : C.red,
                    }}
                  >
                    {r.payout >= 0 ? '+' : ''}${r.payout.toFixed(2)}
                  </div>
                  <Label style={{ color: C.mutedAlt }}>{formatMult(r.mult)}</Label>
                </div>
              </div>
            </div>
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
