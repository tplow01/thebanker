'use client'

import { useState } from 'react'
import { C, SF } from '@/lib/tokens'
import UploadBet from './UploadBet'
import PredictBuilder from './PredictBuilder'
import type { Leg, Match, Member, Room, Slip } from '@/types'

export type AddSlipTab = 'upload' | 'predict'

interface Props {
  initialTab: AddSlipTab
  room: Room
  match: Match
  roomGames: Match[]
  slips: Slip[]
  members: Member[]
  myMemberId: string
  onSubmitSlip: (slip: { legs: Leg[]; wager: number; notes: string; mult: number; sportsbook?: string; games?: Match[] }) => Promise<void>
  onSubmitPrediction: (p: { legs: Leg[]; mult: number; wager: number; games?: Match[] }) => Promise<void> | void
  onBack: () => void
  /** When editing an existing slip, seed the Upload tab's builder with its legs. */
  initialLegs?: Leg[]
  initialWager?: number
}

/**
 * Single entry point for getting skin in the game: upload a real slip or build
 * a free prediction, side by side — so non-bettors see the prediction path the
 * moment they tap ADD SLIP instead of hunting for a buried link.
 */
export default function AddSlipShell({
  initialTab, room, match, roomGames, slips, members, myMemberId,
  onSubmitSlip, onSubmitPrediction, onBack, initialLegs, initialWager,
}: Props) {
  const [tab, setTab] = useState<AddSlipTab>(initialTab)

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg }}>
      {/* Header + tab switcher */}
      <div style={{ flexShrink: 0, borderBottom: `1px solid ${C.border}` }}>
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
          <button
            onClick={onBack}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}
          >
            ←
          </button>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>ADD SLIP</span>
        </div>
        <div style={{ margin: '0 16px 12px', display: 'flex', gap: 4, background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: 4 }}>
          {([['upload', 'UPLOAD SLIP'], ['predict', 'FREE PREDICTION']] as const).map(([key, label]) => {
            const on = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                style={{
                  flex: 1, height: 36, background: on ? C.lime : 'transparent', border: 'none', borderRadius: 4,
                  cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px',
                  color: on ? C.limeDark : C.mutedAlt, textTransform: 'uppercase', transition: 'background 120ms',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Active tab. Free predictions use the points-based catalog builder
          (no odds, no money — picks scored by difficulty points). */}
      <div style={{ flex: 1, minHeight: 0, overflowY: tab === 'upload' ? 'auto' : 'hidden' }}>
        {tab === 'upload' ? (
          <UploadBet embedded match={match} roomGames={roomGames} onSubmit={onSubmitSlip} onBack={onBack} initialLegs={initialLegs} initialWager={initialWager} />
        ) : (
          <PredictBuilder
            embedded
            room={room}
            slips={slips}
            members={members}
            myMemberId={myMemberId}
            onSubmit={onSubmitPrediction}
            onBack={onBack}
          />
        )}
      </div>
    </div>
  )
}
