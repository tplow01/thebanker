'use client'

import { useMemo, useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import { Button } from '@/components/ds'
import { roomGames } from '@/lib/helpers'
import { buildMarketCatalog } from '@/lib/predictionMarkets'
import { buildPredictionLeg, buildTailableLegs, exclusivityKey, LEGACY_LEG_POINTS, type PredictionGame } from '@/lib/predictions'
import { gameToMatch } from '@/lib/slipStart'
import GamePicker from './GamePicker'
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

export default function PredictBuilder({ room, onSubmit, onBack, slips = [], members = [], myMemberId = '', embedded = false }: Props) {
  // Games a predictor pulled in beyond the room's own — they join the room's
  // tracked games when the prediction is locked in (via onSubmit's `games`).
  const [extraMatches, setExtraMatches] = useState<Match[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const matches = useMemo(() => {
    const base = roomGames(room)
    const seen = new Set(base.map(m => String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)))
    return [...base, ...extraMatches.filter(m => !seen.has(String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)))]
  }, [room, extraMatches])
  const outcomesByFixture = useMemo(() => {
    const map: Record<string, PricedOutcome[]> = {}
    for (const m of matches) {
      map[String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)] = buildMarketCatalog(m)
    }
    return map
  }, [matches])
  // Selected outcome id → the built leg.
  const [selected, setSelected] = useState<Record<string, Leg>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const legs = useMemo(() => Object.values(selected), [selected])
  const potential = useMemo(
    () => legs.reduce((sum, l) => sum + (typeof l.points === 'number' ? l.points : LEGACY_LEG_POINTS), 0),
    [legs]
  )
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

  function addGames(games: Game[]) {
    setExtraMatches(prev => [...prev, ...games.map(gameToMatch)])
    setPickerOpen(false)
  }

  async function submit() {
    if (legs.length === 0) return
    setSubmitting(true); setSubmitError(null)
    try {
      await onSubmit({ legs, mult: 1, wager: 0, games: matches })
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
            Free picks, no money. Every pick is worth points — bolder picks pay more. Most points wins bragging rights.
          </p>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 120px' }}>
        {!anyOdds && (
          <p style={{ fontFamily: SF, fontSize: 14, color: C.muted }}>
            No games available to predict right now.
          </p>
        )}

        {tailable.length > 0 && (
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
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.mutedAlt, flexShrink: 0 }}>{t.leg.points != null ? `${t.leg.points} PTS` : t.odds}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {matches.map(m => {
          const key = String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
          const outcomes = outcomesByFixture[key] ?? []
          if (outcomes.length === 0) return null

          const GROUPS = [
            { label: 'RESULT', actions: new Set(['match_result', 'match_winner']) },
            { label: 'BOTH TEAMS TO SCORE', actions: new Set(['both_teams_to_score']) },
            { label: 'TOTAL GOALS', actions: new Set(['total_goals', 'total_points']) },
            { label: 'TEAM TOTALS', actions: new Set(['team_total_goals', 'team_total_points']) },
            { label: 'CLEAN SHEET', actions: new Set(['team_clean_sheet']) },
            { label: 'CORNERS', actions: new Set(['total_corners']) },
            { label: 'CARDS', actions: new Set(['total_cards', 'booking_points']) },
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
                          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: on ? C.lime : C.mutedAlt }}>{o.points} PTS</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })}

        {/* Predictors can pull in games the room isn't tracking yet — the
            bettor path grows the room via slip upload; this is its free twin. */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          style={{
            width: '100%', padding: '13px 0', background: 'transparent',
            border: `1px dashed ${C.borderAccent}`, borderRadius: 4, cursor: 'pointer',
            fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px',
            color: C.mutedAlt, textTransform: 'uppercase',
          }}
        >
          + ADD GAME
        </button>
      </div>

      {/* Game picker overlay — adds fixtures to predict on */}
      {pickerOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 400, background: C.bg }}>
          <GamePicker
            ctaLabel="ADD TO PREDICTION →"
            excludeFixtureIds={matches.map(m => String(m.fixtureId ?? ''))}
            onSelect={addGames}
            onBack={() => setPickerOpen(false)}
          />
        </div>
      )}

      {/* Sticky footer */}
      {legs.length > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: C.card, borderTop: `1px solid ${C.borderAccent}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {submitError && <p style={{ fontFamily: SF, fontSize: 12, color: C.red, margin: 0 }}>{submitError}</p>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontFamily: SF, fontSize: 12, color: C.muted, letterSpacing: '0.4px' }}>
                {legs.length} pick{legs.length > 1 ? 's' : ''}
              </span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.lime, letterSpacing: '-0.4px' }}>
                {potential} pts potential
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
