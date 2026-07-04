import type { Leg, Match } from '@/types'
import { findPlayerMatchStats, getStatValue, type PlayerMatchStats } from '@/lib/sportmonks'

function legsEqual(a: Leg[], b: Leg[]): boolean {
  if (a.length !== b.length) return false
  return a.every((leg, i) => {
    const other = b[i]
    return (
      leg.status === other.status &&
      leg.tracking?.current === other.tracking?.current &&
      leg.liveCurrent === other.liveCurrent
    )
  })
}

export type LiveMatchInfo = Pick<Match, 'homeScore' | 'awayScore' | 'stats' | 'halfTimeHomeScore' | 'halfTimeAwayScore' | 'firstScoringSide'>

// One game's live data, used to resolve the legs that belong to it.
export interface GameLive {
  players: PlayerMatchStats[]
  isFinal: boolean
  match?: LiveMatchInfo
}

// Build a resolver bound to ONE game. The per-leg logic below is unchanged — it
// just closes over a single game instead of the whole room, so a cross-game
// parlay can resolve each leg against its own fixture.
function buildGameResolver(game: GameLive): (leg: Leg) => Leg {
  const { players, isFinal, match } = game
  const statsMap = new Map(
    (match?.stats ?? []).map(([label, value]) => [label.toLowerCase().replace(/[^a-z0-9]/g, ''), value])
  )
  const parsePairTotal = (value?: string): number | null => {
    if (!value) return null
    const m = value.match(/(\d+)\s*-\s*(\d+)/)
    if (!m) return null
    return Number(m[1]) + Number(m[2])
  }
  const totalGoals = (match?.homeScore ?? 0) + (match?.awayScore ?? 0)
  const totalCorners = parsePairTotal(statsMap.get('corners') ?? statsMap.get('cornerkicks'))
  const yellowCards = parsePairTotal(statsMap.get('yellowcards'))
  const redCards = parsePairTotal(statsMap.get('redcards'))
  const totalCards = yellowCards !== null ? (yellowCards + (redCards ?? 0)) : null
  const bookingPoints = yellowCards !== null ? (yellowCards * 10 + (redCards ?? 0) * 25) : null
  const parseTeamSide = (value: string): 'home' | 'away' | 'draw' | null => {
    const normalized = value.toLowerCase()
    if (normalized.includes('draw') || normalized === 'x') return 'draw'
    if (normalized.includes('home')) return 'home'
    if (normalized.includes('away')) return 'away'
    return null
  }

  const resolve = (leg: Leg): Leg => {
    if (leg.action === 'both_teams_to_score') {
      const yes = (match?.homeScore ?? 0) > 0 && (match?.awayScore ?? 0) > 0
      const outcome = (leg.outcome ?? '').toLowerCase()
      const status = outcome === 'no' ? (yes ? 'miss' : isFinal ? 'hit' : leg.status) : (yes ? 'hit' : isFinal ? 'miss' : leg.status)
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'match_result') {
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const outcome = (leg.outcome ?? '').toLowerCase()
      const pick = outcome.includes('draw')
        ? 'draw'
        : outcome.includes('home') || leg.teamSide === 'home'
          ? 'home'
          : outcome.includes('away') || leg.teamSide === 'away'
            ? 'away'
            : null
      if (!pick || !isFinal) return leg
      const winner = home === away ? 'draw' : home > away ? 'home' : 'away'
      const status = winner === pick ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'double_chance') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const result: 'home' | 'away' | 'draw' = home > away ? 'home' : away > home ? 'away' : 'draw'
      const hay = `${leg.outcome ?? ''} ${leg.text ?? ''}`.toLowerCase()
      // Two of the three outcomes are covered. Order matters: match the no-draw
      // "12" first, then away-or-draw, then home-or-draw (the manual default).
      let covered: Set<'home' | 'away' | 'draw'> | null = null
      if (/\b12\b|home or away|home\/away/.test(hay)) covered = new Set(['home', 'away'])
      else if (/\bx2\b|away or draw|draw or away/.test(hay) || leg.teamSide === 'away') covered = new Set(['away', 'draw'])
      else if (/\b1x\b|home or draw|draw or home/.test(hay) || leg.teamSide === 'home') covered = new Set(['home', 'draw'])
      if (!covered) return leg
      const status = covered.has(result) ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'half_time_result') {
      const htHome = match?.halfTimeHomeScore
      const htAway = match?.halfTimeAwayScore
      if (htHome == null || htAway == null) return leg
      const outcome = (leg.outcome ?? '').toLowerCase()
      const pick = outcome.includes('draw')
        ? 'draw'
        : outcome.includes('home') || leg.teamSide === 'home'
          ? 'home'
          : outcome.includes('away') || leg.teamSide === 'away'
            ? 'away'
            : null
      if (!pick) return leg
      const htResult = htHome === htAway ? 'draw' : htHome > htAway ? 'home' : 'away'
      // HT result is known once we have HT scores — resolve immediately.
      const status = htResult === pick ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'european_handicap' && typeof leg.target === 'number') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      // Whole-number handicap: apply to the picked side, then compare. Equal is a
      // push — treated as non-losing (hit), matching the asian_handicap model.
      const adjusted = pick === 'home' ? home + leg.target : away + leg.target
      const opponent = pick === 'home' ? away : home
      const status = adjusted >= opponent ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'team_goals_odd_even') {
      if (!isFinal) return leg
      const goals = leg.teamSide === 'home' ? (match?.homeScore ?? 0) : leg.teamSide === 'away' ? (match?.awayScore ?? 0) : null
      if (goals == null) return leg
      // Prefer the explicit outcome; only trust the free text if it says exactly
      // one of odd/even (the market name "odd_even" contains "even", so a naive
      // text scan mis-reads).
      const oc = (leg.outcome ?? '').toLowerCase()
      let wantEven: boolean | null = /even/.test(oc) ? true : /odd/.test(oc) ? false : null
      if (wantEven == null) {
        const txt = (leg.text ?? '').toLowerCase()
        const hasEven = /even/.test(txt), hasOdd = /odd/.test(txt)
        if (hasEven !== hasOdd) wantEven = hasEven
      }
      if (wantEven == null) return leg
      const isEven = goals % 2 === 0
      const status = isEven === wantEven ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'draw_no_bet') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      if (home === away) return { ...leg, status: 'hit' } // Treat push as non-losing in current model.
      const winner = home > away ? 'home' : 'away'
      const status = winner === pick ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'asian_handicap' && typeof leg.target === 'number') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      const adjusted = pick === 'home' ? home + leg.target : away + leg.target
      const opponent = pick === 'home' ? away : home
      const status = adjusted >= opponent ? 'hit' : 'miss' // equal treated as push/non-losing
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'team_to_score_first') {
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      if (match?.firstScoringSide) {
        const status = match.firstScoringSide === pick ? 'hit' : 'miss'
        return status === leg.status ? leg : { ...leg, status }
      }
      if (isFinal && (match?.homeScore ?? 0) + (match?.awayScore ?? 0) === 0) {
        return { ...leg, status: 'miss' }
      }
      return leg
    }

    if (leg.action === 'win_either_half') {
      if (!isFinal) return leg
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      const htHome = match?.halfTimeHomeScore
      const htAway = match?.halfTimeAwayScore
      if (htHome == null || htAway == null) return leg
      const shHome = (match?.homeScore ?? 0) - htHome
      const shAway = (match?.awayScore ?? 0) - htAway
      const wonFirstHalf = pick === 'home' ? htHome > htAway : htAway > htHome
      const wonSecondHalf = pick === 'home' ? shHome > shAway : shAway > shHome
      const status = wonFirstHalf || wonSecondHalf ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'half_time_full_time') {
      if (!isFinal || !leg.outcome) return leg
      const [halfToken, fullToken] = leg.outcome.split('/').map((part) => part.trim())
      const pickHalf = parseTeamSide(halfToken)
      const pickFull = parseTeamSide(fullToken)
      if (!pickHalf || !pickFull) return leg
      const htHome = match?.halfTimeHomeScore
      const htAway = match?.halfTimeAwayScore
      if (htHome == null || htAway == null) return leg
      const fullHome = match?.homeScore ?? 0
      const fullAway = match?.awayScore ?? 0
      const halfResult: 'home' | 'away' | 'draw' = htHome === htAway ? 'draw' : htHome > htAway ? 'home' : 'away'
      const fullResult: 'home' | 'away' | 'draw' = fullHome === fullAway ? 'draw' : fullHome > fullAway ? 'home' : 'away'
      const status = pickHalf === halfResult && pickFull === fullResult ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'correct_score') {
      // Parse the score from outcome or the raw leg text (e.g. "2-1")
      const src = leg.outcome ?? leg.text
      const scoreMatch = src.match(/\b(\d+)\s*[-:]\s*(\d+)\b/)
      if (!scoreMatch) return leg
      const pickedHome = Number(scoreMatch[1])
      const pickedAway = Number(scoreMatch[2])
      if (!isFinal) {
        // Already wrong live — can early-miss if neither score can still end at the picked line
        return leg
      }
      const status = pickedHome === (match?.homeScore ?? 0) && pickedAway === (match?.awayScore ?? 0) ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'winning_margin') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const margin = Math.abs(home - away)
      const actualWinner = home > away ? 'home' : away > home ? 'away' : null
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (pick && actualWinner !== pick) return { ...leg, status: 'miss' }
      if (leg.overUnder && typeof leg.target === 'number') {
        const status = leg.overUnder === 'over'
          ? margin > leg.target ? 'hit' : 'miss'
          : margin < leg.target ? 'hit' : 'miss'
        return status === leg.status ? leg : { ...leg, status }
      }
      if (typeof leg.target === 'number') {
        const status = actualWinner === pick && margin === leg.target ? 'hit' : 'miss'
        return status === leg.status ? leg : { ...leg, status }
      }
      if (pick) {
        const status = actualWinner === pick ? 'hit' : 'miss'
        return status === leg.status ? leg : { ...leg, status }
      }
      return leg
    }

    if (leg.action === 'team_clean_sheet') {
      const pick = leg.teamSide
      if (!pick) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const conceded = pick === 'home' ? away : home
      if (conceded > 0) return { ...leg, status: 'miss' }
      if (isFinal) return { ...leg, status: 'hit' }
      return leg
    }

    if (leg.action === 'team_score_in_both_halves') {
      const pick = leg.teamSide
      if (!pick) return leg
      const htHome = match?.halfTimeHomeScore
      const htAway = match?.halfTimeAwayScore
      if (htHome == null || htAway == null) return leg
      const fullHome = match?.homeScore ?? 0
      const fullAway = match?.awayScore ?? 0
      const ht = pick === 'home' ? htHome : htAway
      const sh = (pick === 'home' ? fullHome : fullAway) - ht
      if (ht > 0 && sh > 0) return { ...leg, status: 'hit' }
      if (isFinal) return { ...leg, status: 'miss' }
      return leg
    }

    if (leg.action === 'match_winner') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      if (home === away) return leg
      const winner = home > away ? 'home' : 'away'
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      const status = winner === pick ? 'hit' : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.action === 'point_spread' && typeof leg.target === 'number') {
      if (!isFinal) return leg
      const home = match?.homeScore ?? 0
      const away = match?.awayScore ?? 0
      const pick = leg.teamSide === 'home' ? 'home' : leg.teamSide === 'away' ? 'away' : null
      if (!pick) return leg
      const adjusted = pick === 'home' ? home + leg.target : away + leg.target
      const opponent = pick === 'home' ? away : home
      const status = adjusted > opponent ? 'hit' : adjusted === opponent ? leg.status : 'miss'
      return status === leg.status ? leg : { ...leg, status }
    }

    if (leg.overUnder && typeof leg.target === 'number') {
      const totalPoints = (match?.homeScore ?? 0) + (match?.awayScore ?? 0)
      if (leg.action === 'total_points') {
        let status = leg.status
        if (leg.overUnder === 'under') {
          if (totalPoints > leg.target) status = 'miss'
          else if (isFinal) status = 'hit'
        } else {
          if (totalPoints >= leg.target) status = 'hit'
          else if (isFinal) status = 'miss'
        }
        return { ...leg, status, liveCurrent: totalPoints }
      }
      if (leg.action === 'team_total_points') {
        const current = leg.teamSide === 'home' ? (match?.homeScore ?? 0) : (match?.awayScore ?? 0)
        let status = leg.status
        if (leg.overUnder === 'under') {
          if (current > leg.target) status = 'miss'
          else if (isFinal) status = 'hit'
        } else {
          if (current >= leg.target) status = 'hit'
          else if (isFinal) status = 'miss'
        }
        return { ...leg, status, liveCurrent: current }
      }
    }

    if (leg.overUnder && typeof leg.target === 'number') {
      const current =
        leg.action === 'total_goals'
          ? totalGoals
          : leg.action === 'team_total_goals'
            ? leg.teamSide === 'home'
              ? (match?.homeScore ?? 0)
              : leg.teamSide === 'away'
                ? (match?.awayScore ?? 0)
                : null
            : leg.action === 'total_corners'
              ? totalCorners
              : leg.action === 'total_cards'
                ? totalCards
                : leg.action === 'booking_points'
                  ? bookingPoints
                  : null

      if (current !== null) {
        let status = leg.status
        if (leg.overUnder === 'under') {
          if (current > leg.target) status = 'miss'
          else if (isFinal) status = 'hit'
        } else {
          if (current >= leg.target) status = 'hit'
          else if (isFinal) status = 'miss'
        }
        return { ...leg, status, liveCurrent: current }
      }
    }

    if (!leg.tracking?.playerName) return leg

    const player = findPlayerMatchStats(players, leg.tracking.playerName)
    if (!player) return leg

    const current = getStatValue(player, leg.tracking.market)
    if (current === null) return leg

    const { target, overUnder } = leg.tracking
    const updatedTracking = { ...leg.tracking, current }

    let status = leg.status
    if (overUnder === 'under') {
      if (current > target) status = 'miss'
      else if (isFinal) status = 'hit'
    } else {
      if (current >= target) status = 'hit'
      else if (isFinal) status = 'miss'
    }

    return { ...leg, status, tracking: updatedTracking }
  }

  // Settlement guarantee: once a game is FINAL, any leg we couldn't confirm as a
  // 'hit' has failed — force it to 'miss' so a parlay with a failed or
  // unresolved leg busts instead of sitting 'pending' forever. This covers gaps
  // the per-market branches leave open at full time: a match_winner pick when the
  // game drew, a player prop whose player/stat couldn't be read, and any custom
  // or unrecognised market. (.5 betting lines mean genuine pushes don't land
  // here; markets that treat a push as non-losing already return 'hit' above.)
  return (leg: Leg): Leg => {
    const resolved = resolve(leg)
    if (isFinal && resolved.status === 'pending') {
      return { ...resolved, status: 'miss' }
    }
    return resolved
  }
}

/**
 * Resolve every leg against ITS game. `gamesByFixture` maps a fixtureId to that
 * game's live data — it only contains games that currently have live data (a
 * game that hasn't kicked off yet is absent).
 *
 * A leg that carries a `fixtureId` is resolved ONLY against that game. If its
 * game has no live data yet, the leg is left untouched (pending) — it is never
 * resolved against some other game that happens to be live. This is what keeps
 * a cross-game parlay's leg for an un-kicked-off game from "ticking off" just
 * because an identical leg's game (a different fixture) is already underway.
 *
 * Legacy legs without a `fixtureId` fall back to `fallbackFixtureId`, then to
 * the sole game when there's exactly one — so single-game rooms are unchanged.
 */
export function resolveTrackedLegs(
  legs: Leg[],
  gamesByFixture: Map<string, GameLive>,
  fallbackFixtureId?: string | null,
): { legs: Leg[]; changed: boolean } {
  const onlyEntry = gamesByFixture.size === 1 ? Array.from(gamesByFixture.entries())[0] : null
  const resolverCache = new Map<string, (leg: Leg) => Leg>()
  const resolverFor = (key: string, game: GameLive) => {
    let r = resolverCache.get(key)
    if (!r) { r = buildGameResolver(game); resolverCache.set(key, r) }
    return r
  }

  const resolved = legs.map((leg) => {
    // The leg knows which game it belongs to: resolve against that game alone.
    // No live data for it yet → leave it pending, never borrow another game's.
    if (leg.fixtureId != null) {
      const game = gamesByFixture.get(leg.fixtureId)
      return game ? resolverFor(leg.fixtureId, game)(leg) : leg
    }
    // Legacy, unstamped leg → fall back to the room anchor if it's live.
    if (fallbackFixtureId != null) {
      const game = gamesByFixture.get(fallbackFixtureId)
      if (game) return resolverFor(fallbackFixtureId, game)(leg)
    }
    // Still unstamped and exactly one game in play → resolve against it.
    if (onlyEntry) return resolverFor(onlyEntry[0], onlyEntry[1])(leg)
    return leg
  })

  return { legs: resolved, changed: !legsEqual(legs, resolved) }
}
