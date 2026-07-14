import type { Game, Leg, Match, Member, PricedOutcome, Slip, TrackableMarket } from '@/types'
import { calcMultiplier, parseOddsToDecimal, toAmericanOdds } from '@/lib/helpers'

/** The game fields a prediction leg needs to bind itself to a fixture for live tracking. */
export type PredictionGame = Pick<
  Game,
  'fixtureId' | 'sport' | 'competition' | 'homeCode' | 'awayCode' | 'homeName' | 'awayName'
>

/**
 * Turn a real priced outcome into a Leg with the exact shape the live resolver
 * (lib/legTracking) expects, so a prediction leg tracks identically to a real
 * slip leg. Player-prop outcomes also get a `tracking` block.
 */
export function buildPredictionLeg(outcome: PricedOutcome, game: PredictionGame): Leg {
  const isPlayer = Boolean(outcome.player && outcome.market)
  const leg: Leg = {
    text: outcome.label,
    odds: outcome.odds,
    status: 'pending',
    pickType: isPlayer ? 'player' : outcome.teamSide ? 'team' : 'game',
    fixtureId: game.fixtureId ?? null,
    game: {
      sport: game.sport,
      competition: game.competition,
      homeCode: game.homeCode,
      awayCode: game.awayCode,
      homeTeam: game.homeName,
      awayTeam: game.awayName,
    },
    source: 'manual',
    action: outcome.action,
    ...(outcome.teamSide ? { teamSide: outcome.teamSide, teamName: outcome.teamName, teamCode: outcome.teamCode } : {}),
    ...(outcome.overUnder ? { overUnder: outcome.overUnder } : {}),
    ...(typeof outcome.target === 'number' ? { target: outcome.target } : {}),
    ...(outcome.outcome ? { outcome: outcome.outcome } : {}),
    ...(typeof outcome.points === 'number' ? { points: outcome.points } : {}),
  }

  if (isPlayer && outcome.player && outcome.market) {
    leg.tracking = {
      playerName: outcome.player,
      market: outcome.market as TrackableMarket,
      overUnder: outcome.overUnder,
      target: typeof outcome.target === 'number' ? outcome.target : 0,
      fixtureId: game.fixtureId ?? null,
      current: null,
    }
  }

  return leg
}

/** The shadow multiplier a paper parlay would pay — reuses the real parlay math. */
export function shadowMultiplier(legs: Pick<Leg, 'odds'>[]): number {
  return calcMultiplier(legs)
}

// ── Virtual ROI (Sofascore-style) ───────────────────────────────────────────

/**
 * Virtual profit/loss of a settled prediction, Sofascore-style: the pretend
 * stake is treated as a fixed virtual unit — a fully-hit slip earns
 * `wager × (mult − 1)`, any missed leg loses the wager. `pnl` is null while
 * legs are still pending (unrealized).
 */
export function predictionROI(slip: Pick<Slip, 'wager' | 'legs'>): { staked: number; pnl: number | null } {
  const staked = slip.wager
  if (slip.legs.length === 0) return { staked, pnl: null }
  if (slip.legs.some(l => l.status === 'miss')) return { staked, pnl: -staked }
  if (slip.legs.every(l => l.status === 'hit')) {
    return { staked, pnl: staked * (shadowMultiplier(slip.legs) - 1) }
  }
  return { staked, pnl: null }
}

// ── Points scoring (unpriced predictions) ───────────────────────────────────

/** Point value for legacy prediction legs saved before difficulty points existed. */
export const LEGACY_LEG_POINTS = 10

/**
 * Per-leg points score of a prediction: earned = points on hit legs, a missed
 * leg earns 0 but never voids the slip (boldness is priced into the values).
 */
export function predictionScore(slip: Pick<Slip, 'legs'>): { potential: number; earned: number; settled: boolean } {
  let potential = 0
  let earned = 0
  let settled = true
  for (const leg of slip.legs) {
    const pts = typeof leg.points === 'number' ? leg.points : LEGACY_LEG_POINTS
    potential += pts
    if (leg.status === 'hit') earned += pts
    else if (leg.status === 'pending') settled = false
  }
  return { potential, earned, settled }
}

/**
 * Room ranking for prediction slips: earned points desc, legs hit desc, then
 * the bolder (smaller-potential) slate wins the final tie.
 */
export function comparePredictionScores(
  a: { score: { earned: number; potential: number }; legsHit: number },
  b: { score: { earned: number; potential: number }; legsHit: number },
): number {
  return (b.score.earned - a.score.earned)
    || (b.legsHit - a.legsHit)
    || (a.score.potential - b.score.potential)
}

// ── Logical exclusivity ─────────────────────────────────────────────────────

/** Market families whose picks are mutually exclusive within one fixture. */
const ACTION_FAMILY: Record<string, string> = {
  match_result: 'winner',
  match_winner: 'winner',
  draw_no_bet: 'winner',
  asian_handicap: 'spread',
  point_spread: 'spread',
  total_goals: 'total',
  total_points: 'total',
  both_teams_to_score: 'btts',
  total_corners: 'corners',
  total_cards: 'cards',
  booking_points: 'booking',
}

function legFixture(leg: Pick<Leg, 'fixtureId' | 'game'>): string | null {
  if (leg.fixtureId) return String(leg.fixtureId)
  if (leg.game?.homeCode && leg.game?.awayCode) return `${leg.game.homeCode}-${leg.game.awayCode}`
  return null
}

/**
 * The group a pick belongs to for contradiction purposes: two selected legs
 * with the same key can't logically coexist (Home win + Draw, Over + Under…),
 * so selecting one deselects the other. Null → never conflicts (custom or
 * unrecognised markets, legs with no fixture binding).
 */
export function exclusivityKey(leg: Leg): string | null {
  const fixture = legFixture(leg)
  if (!fixture) return null
  if (leg.tracking?.playerName) {
    return `${fixture}:prop:${leg.tracking.playerName.toLowerCase()}:${leg.tracking.market}`
  }
  if (!leg.action) return null
  if (leg.action === 'team_total_goals' || leg.action === 'team_total_points') {
    // A team's own total conflicts with itself, not with the game total.
    return leg.teamSide ? `${fixture}:total:${leg.teamSide}` : null
  }
  if (leg.action === 'team_clean_sheet') {
    return leg.teamSide ? `${fixture}:cleansheet:${leg.teamSide}` : null
  }
  const family = ACTION_FAMILY[leg.action]
  return family ? `${fixture}:${family}` : null
}

// ── Tailing other members' legs ─────────────────────────────────────────────

export interface TailableLeg {
  /** Stable id for the builder's selection map. */
  id: string
  leg: Leg
  label: string
  odds: string
  /** Names of the members whose slips carry this pick. */
  via: string[]
}

function matchForLeg(leg: Leg, matches: Match[]): Match | undefined {
  return matches.find(m =>
    (leg.fixtureId != null && m.fixtureId != null && String(m.fixtureId) === String(leg.fixtureId)) ||
    (leg.game?.homeCode === m.homeCode && leg.game?.awayCode === m.awayCode)
  )
}

/** Fixture key convention shared with PredictBuilder's outcomesByFixture map. */
export function fixtureKey(m: Match): string {
  return String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
}

function findPricedMatch(leg: Leg, outcomes: PricedOutcome[]): PricedOutcome | null {
  if (!leg.action || leg.tracking?.playerName) return null
  if (leg.action === 'team_clean_sheet') {
    // No ACTION_FAMILY entry — match directly on the same side.
    return outcomes.find(o => o.action === 'team_clean_sheet' && o.teamSide === leg.teamSide) ?? null
  }
  const family = ACTION_FAMILY[leg.action]
  if (!family) return null
  return outcomes.find(o => {
    if (ACTION_FAMILY[o.action] !== family) return false
    if (family === 'winner') return leg.outcome === 'draw' ? o.outcome === 'draw' : Boolean(leg.teamSide) && o.teamSide === leg.teamSide
    // Tailing a different line than the friend took would be misleading — require the same target.
    if (family === 'spread') return o.teamSide === leg.teamSide && o.target === leg.target
    if (family === 'total' || family === 'corners' || family === 'cards' || family === 'booking') {
      return o.overUnder === leg.overUnder && o.target === leg.target
    }
    if (family === 'btts') return (o.outcome ?? '') === (leg.outcome ?? '')
    return false
  }) ?? null
}

/**
 * Legs from other members' slips (real and prediction alike) a non-bettor can
 * copy into their own shadow parlay. Re-priced against live book odds when a
 * matching priced outcome exists; otherwise the leg's own odds carry through
 * if they're a usable american string. Dead ('miss') legs, my own legs, and
 * unpriceable legs are omitted. Identical picks across members collapse into
 * one entry with all names in `via`.
 */
export function buildTailableLegs(params: {
  slips: Slip[]
  members: Member[]
  myMemberId: string
  matches: Match[]
  outcomesByFixture: Record<string, PricedOutcome[]>
}): TailableLeg[] {
  const { slips, members, myMemberId, matches, outcomesByFixture } = params
  const nameById = new Map(members.map(m => [m.id, m.name]))
  const seen = new Map<string, TailableLeg & { repriced: boolean }>()

  for (const slip of slips) {
    if (slip.member_id === myMemberId) continue
    for (const leg of slip.legs) {
      if (leg.status === 'miss') continue
      // Skip legs that can't be tracked live — they'd offer no resolvable pick to tail.
      if (leg.keptUntracked || (leg.action === 'custom' && !leg.tracking)) continue
      const match = matchForLeg(leg, matches)
      if (!match) continue

      const outcomes = outcomesByFixture[fixtureKey(match)] ?? []
      const priced = findPricedMatch(leg, outcomes)
      let built: Leg | null = null
      let repriced = false
      if (priced) {
        built = buildPredictionLeg(priced, {
          fixtureId: match.fixtureId ?? null,
          sport: match.sport ?? 'soccer',
          competition: match.competition,
          homeCode: match.homeCode,
          awayCode: match.awayCode,
          homeName: match.homeName,
          awayName: match.awayName,
        })
        repriced = true
      } else {
        // No live price — the leg's own odds carry through if they parse in ANY
        // format (fractional '4/6', decimal '2.50', american '+140'). This is the
        // path real UK-book accas and player props ride in on.
        const decimal = parseOddsToDecimal(leg.odds)
        if (decimal != null) {
          built = {
            ...leg,
            odds: toAmericanOdds(decimal),
            status: 'pending',
            source: 'manual',
            locked: undefined,
            lockedAt: undefined,
            needsReview: undefined,
            reviewReason: undefined,
            tracking: leg.tracking ? { ...leg.tracking, current: null, hit: undefined } : leg.tracking,
          }
        }
      }
      if (!built) continue

      const identity = [
        exclusivityKey(built) ?? built.text.toLowerCase(),
        built.target ?? '',
        built.overUnder ?? '',
        built.outcome ?? '',
        built.teamSide ?? '',
      ].join('|')
      const name = nameById.get(slip.member_id)
      const existing = seen.get(identity)
      if (existing) {
        if (name && !existing.via.includes(name)) existing.via.push(name)
        if (repriced && !existing.repriced) {
          existing.leg = built
          existing.label = built.text
          existing.odds = built.odds
          existing.repriced = true
        }
      } else {
        seen.set(identity, {
          id: `tail:${identity}`,
          leg: built,
          label: built.text,
          odds: built.odds,
          via: name ? [name] : [],
          repriced,
        })
      }
    }
  }

  return [...seen.values()].map(({ repriced: _repriced, ...t }) => t)
}
