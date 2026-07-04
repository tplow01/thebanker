'use client'

import { useEffect, useMemo, useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import { Button } from '@/components/ds'
import { roomGames } from '@/lib/helpers'
import { buildPredictionLeg, buildTailableLegs, exclusivityKey, shadowMultiplier, type PredictionGame, type TailableLeg } from '@/lib/predictions'
import type { Game, Leg, Match, Member, PricedOutcome, Room, Slip } from '@/types'

interface Props {
  room: Room
  onSubmit: (p: { legs: Leg[]; mult: number; wager: number; games?: Match[] }) => Promise<void> | void
  onBack: () => void
  /** Room slips/members enable the TAIL THE ROOM section; omit for standalone use. */
  slips?: Slip[]
  members?: Member[]
  myMemberId?: string
  /** Rendered inside AddSlipShell — the shell owns the header/back button. */
  embedded?: boolean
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

export default function PredictBuilder({ room, onSubmit, onBack, slips = [], members = [], myMemberId = '', embedded = false }: Props) {
  const matches = useMemo(() => roomGames(room), [room])
  const [outcomesByFixture, setOutcomesByFixture] = useState<Record<string, PricedOutcome[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Selected outcome id → the built leg.
  const [selected, setSelected] = useState<Record<string, Leg>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Pretend stake — no money changes hands; it only sizes the "would've returned" figure.
  const [stakeInput, setStakeInput] = useState('10')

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

        // Extended markets (BTTS, DNB, team totals) load per game after the
        // core board — they cost odds-API credits so live behind a lazy route.
        for (const m of matches) {
          const g = games.find(gg => sameGame(m, gg))
          if (!g) continue
          const key = String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
          const params = new URLSearchParams({
            competition: m.competition,
            gameId: g.id,
            homeName: m.homeName,
            awayName: m.awayName,
            homeCode: m.homeCode,
            awayCode: m.awayCode,
          })
          fetch(`/api/predict-markets?${params}`)
            .then(r => (r.ok ? r.json() : { outcomes: [] }))
            .then(({ outcomes }: { outcomes: PricedOutcome[] }) => {
              if (cancelled || !Array.isArray(outcomes) || outcomes.length === 0) return
              setOutcomesByFixture(prev => {
                const existing = prev[key] ?? []
                const ids = new Set(existing.map(o => o.id))
                const fresh = outcomes.filter(o => !ids.has(o.id))
                return fresh.length ? { ...prev, [key]: [...existing, ...fresh] } : prev
              })
            })
            .catch(() => {})
        }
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
  const stake = Math.max(0, parseFloat(stakeInput) || 0)
  const wouldReturn = stake * mult
  const anyOdds = Object.values(outcomesByFixture).some(o => o.length > 0)

  const tailable = useMemo(
    () => buildTailableLegs({ slips, members, myMemberId, matches, outcomesByFixture }),
    [slips, members, myMemberId, matches, outcomesByFixture]
  )

  // Picks within one market group are mutually exclusive (Home win vs Draw,
  // Over vs Under) — selecting one silently swaps out any contradicting pick,
  // whether hand-picked or tailed.
  function selectLeg(id: string, leg: Leg) {
    setSubmitError(null)
    setSelected(prev => {
      const next = { ...prev }
      if (next[id]) { delete next[id]; return next }
      const key = exclusivityKey(leg)
      if (key) {
        for (const [k, l] of Object.entries(next)) {
          if (exclusivityKey(l) === key) delete next[k]
        }
      }
      next[id] = leg
      return next
    })
  }

  function toggle(outcome: PricedOutcome, m: Match) {
    selectLeg(outcome.id, buildPredictionLeg(outcome, toPredictionGame(m)))
  }

  async function submit() {
    if (legs.length === 0) return
    setSubmitting(true); setSubmitError(null)
    try {
      await onSubmit({ legs, mult, wager: stake, games: matches })
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save prediction')
      setSubmitting(false)
    }
  }

  return (
    <div style={{ height: embedded ? '100%' : '100vh', display: 'flex', flexDirection: 'column', background: C.bg, overflow: 'hidden', position: 'relative' }}>
      {/* Nav (the AddSlipShell owns the header when embedded) */}
      <div style={{ flexShrink: 0, background: C.bg, zIndex: 10, borderBottom: `1px solid ${C.border}` }}>
        {!embedded && (
          <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
            <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}>←</button>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>MAKE A PREDICTION</span>
          </div>
        )}
        <div style={{ padding: embedded ? '12px 16px 12px' : '0 16px 14px' }}>
          <p style={{ fontFamily: SF, fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.4 }}>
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

        {!loading && !error && tailable.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>TAIL THE ROOM</span>
              <span style={{ fontFamily: SF, fontSize: 12, color: C.limeOutline, letterSpacing: '0.8px' }}>RIDE WITH YOUR FRIENDS</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {tailable.map(t => {
                const on = Boolean(selected[t.id])
                return (
                  <button
                    key={t.id}
                    onClick={() => selectLeg(t.id, t.leg)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
                      background: on ? C.successDark : C.surface2,
                      border: `1.5px solid ${on ? C.lime : C.borderAccent}`,
                      borderRadius: 4, padding: '10px 12px', cursor: 'pointer',
                      transition: `background 0.15s ${E.pop}, border-color 0.15s ${E.pop}`,
                    }}
                  >
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.label}</span>
                      {t.via.length > 0 && (
                        <span style={{ display: 'block', fontFamily: SF, fontSize: 12, color: C.muted, marginTop: 2 }}>via {t.via.join(', ')}</span>
                      )}
                    </span>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.mutedAlt, flexShrink: 0 }}>{t.odds}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {!loading && !error && matches.map(m => {
          const key = String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
          const outcomes = outcomesByFixture[key] ?? []
          if (outcomes.length === 0) return null

          const GROUPS = [
            { label: 'WINNER', actions: new Set(['match_result', 'match_winner']) },
            { label: 'DRAW NO BET', actions: new Set(['draw_no_bet']) },
            { label: 'SPREAD', actions: new Set(['asian_handicap', 'point_spread']) },
            { label: 'TOTAL', actions: new Set(['total_goals', 'total_points']) },
            { label: 'TEAM TOTALS', actions: new Set(['team_total_goals', 'team_total_points']) },
            { label: 'BOTH TEAMS TO SCORE', actions: new Set(['both_teams_to_score']) },
            { label: 'PLAYER PROPS', actions: new Set(['player_points', 'player_rebounds', 'player_assists']) },
          ]
          const grouped = GROUPS.map(g => ({
            label: g.label,
            outcomes: outcomes.filter(o => g.actions.has(o.action)),
          })).filter(g => g.outcomes.length > 0)

          return (
            <div key={key} style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>
                  {m.homeCode} <span style={{ color: C.muted }}>vs</span> {m.awayCode}
                </span>
                <span style={{ fontFamily: SF, fontSize: 12, color: C.limeOutline, letterSpacing: '0.8px' }}>{m.competition.toUpperCase()}</span>
              </div>
              {grouped.map(group => (
                <div key={group.label} style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: '0.8px', marginBottom: 8 }}>
                    {group.label}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {group.outcomes.map(o => {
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
                          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.text }}>{o.label}</span>
                          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.mutedAlt }}>{o.odds}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {/* Sticky footer */}
      {legs.length > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: C.card, borderTop: `1px solid ${C.borderAccent}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {submitError && <p style={{ fontFamily: SF, fontSize: 12, color: C.red, margin: 0 }}>{submitError}</p>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '8px 10px' }}>
              <span style={{ fontFamily: SF, fontSize: 12, color: C.muted }}>Pretend stake $</span>
              <input
                type="text"
                inputMode="decimal"
                value={stakeInput}
                onChange={e => setStakeInput(e.target.value.replace(/[^0-9.]/g, ''))}
                aria-label="Pretend stake"
                style={{ width: 56, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}
              />
            </div>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontFamily: SF, fontSize: 12, color: C.muted, letterSpacing: '0.4px' }}>
                {legs.length} pick{legs.length > 1 ? 's' : ''} · x{mult.toFixed(2)}
              </span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.lime, letterSpacing: '-0.4px' }}>
                {stake > 0 ? `would return $${wouldReturn.toFixed(2)}` : `x${mult.toFixed(1)}`}
              </span>
            </div>
          </div>
          <Button variant="primary" fullWidth loading={submitting} onClick={submit}>
            LOCK IN PREDICTION →
          </Button>
        </div>
      )}
    </div>
  )
}
