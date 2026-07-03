'use client'

import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import { formatMult } from '@/lib/helpers'
import { useCountUp } from '@/lib/useCountUp'
import type { Member, Slip, Leg } from '@/types'

export interface SettleEntry {
  member: Member
  slip: Slip
  mult: number
  status: 'active' | 'won' | 'busted'
  payout: number
  isMe: boolean
}

/** Leg outcome dashes — lime = hit, red = miss, outline = pending. */
function LegDashes({ legs }: { legs: Leg[] }) {
  return (
    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: 8 }}>
      {legs.map((l, i) => (
        <div key={i} style={{ width: 20, height: 7, borderRadius: 2, background: l.status === 'hit' ? C.lime : l.status === 'miss' ? C.red : C.card, border: l.status === 'pending' ? `1px solid ${C.borderAccent}` : 'none' }} />
      ))}
    </div>
  )
}

interface PayoutRowProps {
  entry: SettleEntry
  /** 1-based rank shown in the badge. */
  rank: number
  /** Whether this is the top winner (shows the MVP pill). */
  isTop: boolean
  /** ms after mount when this row lands (both entrance + count-up start here). */
  revealDelay: number
  reduce: boolean
}

export default function PayoutRow({ entry: r, rank, isTop, revealDelay, reduce }: PayoutRowProps) {
  const countMs = r.isMe ? 700 : 550
  const value = useCountUp(Math.abs(r.payout), { durationMs: countMs, delayMs: reduce ? 0 : revealDelay, enabled: !reduce })
  const up = r.payout >= 0

  return (
    <div
      style={{
        position: 'relative',
        background: C.surface2,
        border: `1px solid ${r.isMe ? C.lime : C.borderAccent}`,
        borderRadius: 4,
        padding: 17,
        overflow: 'hidden',
        animation: reduce ? undefined : `rsRow 220ms ${E.spring} both`,
        animationDelay: reduce ? undefined : `${revealDelay}ms`,
      }}
    >
      {r.isMe && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: C.lime }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 40, height: 40, background: C.card, border: `1px solid ${r.isMe ? C.lime : C.borderAccent}`,
              borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: r.isMe ? C.lime : C.white }}>{rank}</span>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white }}>{r.member.name}</span>
              {isTop && (
                <div style={{ background: C.lime, borderRadius: 2, padding: '2px 8px' }}>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.limeDarker, letterSpacing: '0.96px' }}>MVP</span>
                </div>
              )}
            </div>
            <Label style={{ color: C.mutedAlt }}>Buy-in: ${r.slip.wager.toFixed(2)}</Label>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: up ? C.lime : C.red, fontVariantNumeric: 'tabular-nums' }}>
            {up ? '+' : '−'}${value.toFixed(2)}
          </div>
          <Label style={{ color: C.mutedAlt }}>{formatMult(r.mult)}</Label>
        </div>
      </div>
      <LegDashes legs={r.slip.legs} />
    </div>
  )
}
