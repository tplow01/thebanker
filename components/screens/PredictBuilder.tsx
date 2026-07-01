'use client'

import { useEffect, useMemo, useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import { Button } from '@/components/ds'
import { roomGames } from '@/lib/helpers'
import { buildPredictionLeg, shadowMultiplier, type PredictionGame } from '@/lib/predictions'
import type { Game, Leg, Match, PricedOutcome, Room } from '@/types'

interface Props {
  room: Room
  onSubmit: (p: { legs: Leg[]; mult: number; games?: Match[] }) => Promise<void> | void
  onBack: () => void
}

// The room's games as PredictionGame contexts (fixtureId + codes/names), so a
// prediction leg binds to the SAME fixture the room already tracks.
function toPredictionGame(m: Match): PredictionGame {
  return {
    fixtureId: m.fixtureId ?? null,
    sport: m.sport ?? 'soccer',
    competition: m.competition,
    homeCode: m.homeCode,
    awayCode: m.awayCode,
    homeName: m.homeName,
    awayName: m.awayName,
  }
}

function sameGame(a: Match, b: Game): boolean {
  return a.homeCode === b.homeCode && a.awayCode === b.awayCode
}

export default function PredictBuilder({ room, onSubmit, onBack }: Props) {
  const matches = useMemo(() => roomGames(room), [room])
  const [outcomesByFixture, setOutcomesByFixture] = useState<Record<string, PricedOutcome[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Selected outcome id → the built leg.
  const [selected, setSelected] = useState<Record<string, Leg>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/games')
        if (!res.ok) throw new Error('Could not load odds')
        const games: Game[] = await res.json()
        if (cancelled) return
        const map: Record<string, PricedOutcome[]> = {}
        for (const m of matches) {
          const g = games.find(gg => sameGame(m, gg))
          map[String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)] = g?.priceOutcomes ?? []
        }
        setOutcomesByFixture(map)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load odds')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [matches])

  const legs = useMemo(() => Object.values(selected), [selected])
  const mult = useMemo(() => shadowMultiplier(legs), [legs])
  const anyOdds = Object.values(outcomesByFixture).some(o => o.length > 0)

  function toggle(outcome: PricedOutcome, m: Match) {
    setSubmitError(null)
    setSelected(prev => {
      const next = { ...prev }
      if (next[outcome.id]) { delete next[outcome.id] }
      else { next[outcome.id] = buildPredictionLeg(outcome, toPredictionGame(m)) }
      return next
    })
  }

  async function submit() {
    if (legs.length === 0) return
    setSubmitting(true); setSubmitError(null)
    try {
      await onSubmit({ legs, mult, games: matches })
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save prediction')
      setSubmitting(false)
    }
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg, overflow: 'hidden' }}>
      {/* Nav */}
      <div style={{ flexShrink: 0, background: C.bg, zIndex: 10, borderBottom: `1px solid ${C.border}` }}>
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
          <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}>←</button>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>MAKE A PREDICTION</span>
        </div>
        <div style={{ padding: '0 16px 14px' }}>
          <p style={{ fontFamily: SF, fontSize: 13, color: C.muted, margin: 0, lineHeight: 1.4 }}>
            Free picks, real odds. Build a shadow parlay and see the multiplier you could’ve hit.
          </p>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 120px' }}>
        {loading && (
          <p style={{ fontFamily: SF, fontSize: 14, color: C.muted }}>Loading odds…</p>
        )}
        {!loading && error && (
          <div style={{ background: C.redDark, border: `1px solid ${C.red}`, borderRadius: 4, padding: 14 }}>
            <p style={{ fontFamily: SF, fontSize: 14, color: C.red, margin: 0 }}>{error}</p>
          </div>
        )}
        {!loading && !error && !anyOdds && (
          <p style={{ fontFamily: SF, fontSize: 14, color: C.muted }}>
            No live odds available for this game right now — check back closer to kickoff.
          </p>
        )}

        {!loading && !error && matches.map(m => {
          const key = String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
          const outcomes = outcomesByFixture[key] ?? []
          if (outcomes.length === 0) return null
          return (
            <div key={key} style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 15, color: C.white }}>
                  {m.homeCode} <span style={{ color: C.muted }}>vs</span> {m.awayCode}
                </span>
                <span style={{ fontFamily: SF, fontSize: 11, color: C.limeOutline, letterSpacing: '0.8px' }}>{m.competition.toUpperCase()}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {outcomes.map(o => {
                  const on = Boolean(selected[o.id])
                  return (
                    <button
                      key={o.id}
                      onClick={() => toggle(o, m)}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 8,
                        background: on ? C.successDark : C.surface2,
                        border: `1.5px solid ${on ? C.lime : C.borderAccent}`,
                        borderRadius: 4, padding: '10px 12px', cursor: 'pointer',
                        transition: `background 0.15s ${E.pop}, border-color 0.15s ${E.pop}`,
                      }}
                    >
                      <span style={{ fontFamily: SF, fontWeight: 500, fontSize: 13, color: on ? C.lime : C.text }}>{o.label}</span>
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: on ? C.lime : C.mutedAlt }}>{o.odds}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Sticky footer */}
      {legs.length > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: C.card, borderTop: `1px solid ${C.borderAccent}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {submitError && <p style={{ fontFamily: SF, fontSize: 12, color: C.red, margin: 0 }}>{submitError}</p>}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.muted }}>
              {legs.length} pick{legs.length > 1 ? 's' : ''} · could’ve hit
            </span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.lime, letterSpacing: '-0.4px' }}>
              x{mult.toFixed(1)}
            </span>
          </div>
          <Button variant="primary" fullWidth loading={submitting} onClick={submit}>
            LOCK IN PREDICTION →
          </Button>
        </div>
      )}
    </div>
  )
}
