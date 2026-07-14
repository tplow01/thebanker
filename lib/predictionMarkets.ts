import type { Match, MatchTeamSide, PricedOutcome } from '@/types'

/**
 * Difficulty points per unpriced prediction market. One table so tuning is a
 * one-line change. Keys are internal to this module; the emitted outcomes carry
 * the resolved number on `points`.
 */
export const MARKET_POINTS = {
  result_side: 10,
  result_draw: 15,
  btts: 10,
  total_goals_main: 10,   // the 2.5 line
  total_goals_alt: 15,    // 1.5 / 3.5 lines
  team_total_goals: 15,
  clean_sheet: 20,
  corners: 15,
  cards: 15,
  booking_points: 20,
  winner: 10,
  bk_total: 10,
  bk_team_total: 15,
} as const

export interface MarketCaps {
  /** Live corner data available for this competition. */
  corners?: boolean
  /** Live card data available for this competition. */
  cards?: boolean
}

const GOAL_LINES = [1.5, 2.5, 3.5]
const CORNER_LINES = [8.5, 10.5]
const CARD_LINES = [3.5, 5.5]
const BOOKING_LINE = 30.5
const BK_TOTAL_LINE = 221.5
const BK_TEAM_TOTAL_LINE = 110.5

function fixtureKey(m: Match): string {
  return String(m.fixtureId ?? `${m.homeCode}-${m.awayCode}`)
}

/**
 * The full unpriced market board for one fixture — pure and synchronous, no
 * odds provider. Every entry is a PricedOutcome with `odds: ''` and a `points`
 * value, shaped so buildPredictionLeg + legTracking settle it as-is.
 */
export function buildMarketCatalog(match: Match, caps: MarketCaps = {}): PricedOutcome[] {
  const fx = fixtureKey(match)
  const isBasketball = match.sport === 'basketball'
  const isSoccer = match.sport === 'soccer' || match.sport == null
  const out: PricedOutcome[] = []

  const side = (s: MatchTeamSide) => ({
    teamSide: s,
    teamName: s === 'home' ? match.homeName : match.awayName,
    teamCode: s === 'home' ? match.homeCode : match.awayCode,
  })
  const code = (s: MatchTeamSide) => (s === 'home' ? match.homeCode : match.awayCode)

  if (!isBasketball && !isSoccer) {
    // Other sports (nfl, mlb, …): winner-only board — match_winner resolves
    // correctly for any sport in legTracking, unlike the soccer/basketball boards.
    for (const s of ['home', 'away'] as const) {
      out.push({ id: `pm:${fx}:winner:${s}`, action: 'match_winner', label: `${code(s)} win`, odds: '', points: MARKET_POINTS.winner, ...side(s) })
    }
    return out
  }

  if (isBasketball) {
    for (const s of ['home', 'away'] as const) {
      out.push({ id: `pm:${fx}:winner:${s}`, action: 'match_winner', label: `${code(s)} win`, odds: '', points: MARKET_POINTS.winner, ...side(s) })
    }
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:total:${ou}:${BK_TOTAL_LINE}`, action: 'total_points', label: `${ou === 'over' ? 'Over' : 'Under'} ${BK_TOTAL_LINE} pts`, odds: '', points: MARKET_POINTS.bk_total, overUnder: ou, target: BK_TOTAL_LINE })
      for (const s of ['home', 'away'] as const) {
        out.push({ id: `pm:${fx}:tt:${s}:${ou}:${BK_TEAM_TOTAL_LINE}`, action: 'team_total_points', label: `${code(s)} ${ou === 'over' ? 'Over' : 'Under'} ${BK_TEAM_TOTAL_LINE} pts`, odds: '', points: MARKET_POINTS.bk_team_total, overUnder: ou, target: BK_TEAM_TOTAL_LINE, ...side(s) })
      }
    }
    return out
  }

  // ── Soccer ──
  for (const s of ['home', 'away'] as const) {
    out.push({ id: `pm:${fx}:result:${s}`, action: 'match_result', label: `${code(s)} win`, odds: '', points: MARKET_POINTS.result_side, outcome: s, ...side(s) })
  }
  out.push({ id: `pm:${fx}:result:draw`, action: 'match_result', label: 'Draw', odds: '', points: MARKET_POINTS.result_draw, outcome: 'draw' })

  out.push({ id: `pm:${fx}:btts:yes`, action: 'both_teams_to_score', label: 'Both teams to score', odds: '', points: MARKET_POINTS.btts, outcome: 'yes' })
  out.push({ id: `pm:${fx}:btts:no`, action: 'both_teams_to_score', label: 'BTTS — No', odds: '', points: MARKET_POINTS.btts, outcome: 'no' })

  for (const line of GOAL_LINES) {
    const points = line === 2.5 ? MARKET_POINTS.total_goals_main : MARKET_POINTS.total_goals_alt
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:goals:${ou}:${line}`, action: 'total_goals', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} goals`, odds: '', points, overUnder: ou, target: line })
    }
  }

  for (const s of ['home', 'away'] as const) {
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:tt:${s}:${ou}:1.5`, action: 'team_total_goals', label: `${code(s)} ${ou === 'over' ? 'Over' : 'Under'} 1.5 goals`, odds: '', points: MARKET_POINTS.team_total_goals, overUnder: ou, target: 1.5, ...side(s) })
    }
    out.push({ id: `pm:${fx}:cs:${s}`, action: 'team_clean_sheet', label: `${code(s)} clean sheet`, odds: '', points: MARKET_POINTS.clean_sheet, ...side(s) })
  }

  if (caps.corners !== false) {
    for (const line of CORNER_LINES) {
      for (const ou of ['over', 'under'] as const) {
        out.push({ id: `pm:${fx}:corners:${ou}:${line}`, action: 'total_corners', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} corners`, odds: '', points: MARKET_POINTS.corners, overUnder: ou, target: line })
      }
    }
  }
  if (caps.cards !== false) {
    for (const line of CARD_LINES) {
      for (const ou of ['over', 'under'] as const) {
        out.push({ id: `pm:${fx}:cards:${ou}:${line}`, action: 'total_cards', label: `${ou === 'over' ? 'Over' : 'Under'} ${line} cards`, odds: '', points: MARKET_POINTS.cards, overUnder: ou, target: line })
      }
    }
    for (const ou of ['over', 'under'] as const) {
      out.push({ id: `pm:${fx}:booking:${ou}:${BOOKING_LINE}`, action: 'booking_points', label: `${ou === 'over' ? 'Over' : 'Under'} ${BOOKING_LINE} booking pts`, odds: '', points: MARKET_POINTS.booking_points, overUnder: ou, target: BOOKING_LINE })
    }
  }

  return out
}
