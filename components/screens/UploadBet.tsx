'use client'

import { useState, useRef, useEffect, type ReactNode } from 'react'
import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import SelectDropdown from '@/components/ui/SelectDropdown'
import ComboBox from '@/components/ui/ComboBox'
import { calcMultiplier, formatMult } from '@/lib/helpers'
import { assignLegGames } from '@/lib/slips/gameAssignment'
import type {
  Game,
  Leg,
  LegOverUnder,
  LegPickType,
  Match,
  MatchTeamSide,
  ParseConfidence,
  ParseDiagnostics,
  TrackableMarket,
} from '@/types'

// A game from the picker (/api/games) as a Match the room can track.
function gameToMatch(g: Game): Match {
  return {
    sport: g.sport,
    competition: g.competition,
    provider: g.provider,
    fixtureId: g.fixtureId,
    homeProviderId: g.homeProviderId,
    awayProviderId: g.awayProviderId,
    startDate: g.startDate,
    time: g.live ? 1 : 0,
    homeName: g.homeName,
    homeCode: g.homeCode,
    homeScore: g.homeScore,
    awayName: g.awayName,
    awayCode: g.awayCode,
    awayScore: g.awayScore,
    stats: g.stats,
    players: g.players,
    rosterStatus: g.rosterStatus,
    rosterError: g.rosterError,
  }
}

// Light game context stamped onto a leg so it knows which game it belongs to.
function gameContextFor(match: Match): Leg['game'] {
  return {
    sport: match.sport,
    provider: match.provider,
    competition: match.competition,
    homeCode: match.homeCode,
    awayCode: match.awayCode,
  }
}

// Bind a leg to a specific game: stamps the fixtureId, game context, and (for
// player props) the tracking fixtureId so resolution can route it correctly.
function stampLegGame(leg: Leg, match: Match): Leg {
  const fixtureId = match.fixtureId ?? null
  return {
    ...leg,
    fixtureId,
    game: gameContextFor(match),
    tracking: leg.tracking ? { ...leg.tracking, fixtureId } : leg.tracking,
  }
}

function normalizeTeam(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

// Best-effort auto-detect of which game a parsed leg belongs to, by matching the
// leg's matchup hint / text / team fields against each game's team names + codes.
function matchLegToGame(leg: Leg, games: Match[]): Match | null {
  const hay = normalizeTeam([leg.matchup, leg.text, leg.teamName, leg.teamCode].filter(Boolean).join(' '))
  if (!hay) return null
  let best: Match | null = null
  let bestScore = 0
  for (const g of games) {
    const tokens = [g.homeName, g.awayName, g.homeCode, g.awayCode].filter(Boolean).map(normalizeTeam).filter(t => t.length >= 3)
    let score = 0
    for (const t of tokens) if (hay.includes(t)) score += 1
    if (score > bestScore) { bestScore = score; best = g }
  }
  return bestScore > 0 ? best : null
}

interface ParsedSlip {
  sportsbook: string
  betType: string
  wager: number | null
  legs: Leg[]
  totalOdds: string | null
  potentialPayout: number | null
  diagnostics?: ParseDiagnostics
  ocrProvider?: string
}

interface UploadBetProps {
  match: Match
  roomGames: Match[]
  onSubmit: (slip: { legs: Leg[]; wager: number; notes: string; mult: number; sportsbook?: string; games?: Match[] }) => Promise<void>
  onBack: () => void
  /** Rendered inside AddSlipShell — the shell owns the header/back button. */
  embedded?: boolean
  /** Prediction mode: no betslip to upload, so hide the OCR dropzone and build
   *  legs by hand from the full market palette. Submits as a free prediction. */
  manualOnly?: boolean
  /** Editing an existing slip: seed the builder with its legs/wager so the user
   *  tweaks rather than re-enters. Submitting replaces the slip. */
  initialLegs?: Leg[]
  initialWager?: number
}

const SOCCER_MARKET_OPTIONS: { value: TrackableMarket; label: string; helper: string }[] = [
  { value: 'shots', label: 'Shots', helper: 'Total shots' },
  { value: 'shots_on_goal', label: 'Shots on Goal', helper: 'Shots on target' },
  { value: 'saves', label: 'Saves', helper: 'Goalkeeper saves' },
  { value: 'goals', label: 'Goals', helper: 'Goals scored' },
  { value: 'assists', label: 'Assists', helper: 'Assists' },
  { value: 'to_score_or_assist', label: 'To Score or Assist', helper: 'Goal or assist' },
  { value: 'yellow_cards', label: 'Yellow Card', helper: 'Yellow cards' },
  { value: 'red_cards', label: 'Red Card', helper: 'Red cards' },
  { value: 'cards', label: 'Cards (Any)', helper: 'Yellow + red cards' },
  { value: 'fouls_committed', label: 'Fouls Given', helper: 'Fouls committed' },
  { value: 'fouls_drawn', label: 'Fouls Received', helper: 'Fouls drawn' },
  { value: 'tackles', label: 'Tackles', helper: 'Total tackles' },
  { value: 'passes', label: 'Passes', helper: 'Total passes' },
  { value: 'offsides', label: 'Offsides', helper: 'Times offside' },
  { value: 'custom', label: 'Custom', helper: 'Track manually' },
]

const BASKETBALL_MARKET_OPTIONS: { value: TrackableMarket; label: string; helper: string }[] = [
  { value: 'points', label: 'Points', helper: 'Points scored' },
  { value: 'rebounds', label: 'Rebounds', helper: 'Total rebounds' },
  { value: 'assists', label: 'Assists', helper: 'Assists' },
  { value: 'threes', label: '3-Pointers Made', helper: '3PM' },
  { value: 'blocks', label: 'Blocks', helper: 'Blocked shots' },
  { value: 'steals', label: 'Steals', helper: 'Steals' },
  { value: 'turnovers', label: 'Turnovers', helper: 'Turnovers' },
  { value: 'pra', label: 'Pts + Reb + Ast', helper: 'Combined PRA' },
  { value: 'points_rebounds', label: 'Pts + Reb', helper: 'Points + rebounds' },
  { value: 'points_assists', label: 'Pts + Ast', helper: 'Points + assists' },
  { value: 'rebounds_assists', label: 'Reb + Ast', helper: 'Rebounds + assists' },
  { value: 'steals_blocks', label: 'Stl + Blk', helper: 'Steals + blocks' },
  { value: 'double_double', label: 'Double-Double', helper: '10+ in two categories' },
  { value: 'triple_double', label: 'Triple-Double', helper: '10+ in three categories' },
  { value: 'custom', label: 'Custom', helper: 'Track manually' },
]

type TargetKind = 'none' | 'over_under' | 'handicap' | 'ht_ft' | 'yes_no' | 'odd_even' | 'milestone' | 'custom'

const SOCCER_TEAM_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'match_result', label: 'Match Result', targetKind: 'none' },
  { value: 'double_chance', label: 'Double Chance (Team or Draw)', targetKind: 'none' },
  { value: 'draw_no_bet', label: 'Draw No Bet', targetKind: 'none' },
  { value: 'asian_handicap', label: 'Asian Handicap', targetKind: 'handicap' },
  { value: 'half_time_full_time', label: 'Half-Time/Full-Time', targetKind: 'ht_ft' },
  { value: 'half_time_result', label: 'Half-Time Result', targetKind: 'none' },
  { value: 'team_total_goals', label: 'Team Total Goals', targetKind: 'over_under' },
  { value: 'team_goals_odd_even', label: 'Team Goals Odd/Even', targetKind: 'odd_even' },
  { value: 'team_total_shots', label: 'Team Total Shots', targetKind: 'over_under' },
  { value: 'team_total_shots_on_target', label: 'Team Total Shots on Target', targetKind: 'over_under' },
  { value: 'team_total_corners', label: 'Team Total Corners', targetKind: 'over_under' },
  { value: 'team_total_cards', label: 'Team Total Cards', targetKind: 'over_under' },
  { value: 'team_total_fouls', label: 'Team Total Fouls', targetKind: 'over_under' },
  { value: 'team_to_score_first', label: 'Team to Score First', targetKind: 'none' },
  { value: 'team_to_score_last', label: 'Team to Score Last', targetKind: 'none' },
  { value: 'win_either_half', label: 'To Win Either Half', targetKind: 'none' },
  { value: 'win_both_halves', label: 'To Win Both Halves', targetKind: 'yes_no' },
  { value: 'clean_sheet', label: 'Clean Sheet', targetKind: 'yes_no' },
  { value: 'win_to_nil', label: 'Win to Nil', targetKind: 'yes_no' },
  { value: 'score_both_halves', label: 'To Score in Both Halves', targetKind: 'yes_no' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
]

const BASKETBALL_TEAM_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'match_winner', label: 'Moneyline (Win)', targetKind: 'none' },
  { value: 'point_spread', label: 'Point Spread (ATS)', targetKind: 'handicap' },
  { value: 'team_total_points', label: 'Team Total Points', targetKind: 'over_under' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
]

const SOCCER_GAME_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'total_goals', label: 'Total Goals', targetKind: 'over_under' },
  { value: 'total_goals_odd_even', label: 'Total Goals Odd/Even', targetKind: 'odd_even' },
  { value: 'first_half_goals', label: 'First Half Goals', targetKind: 'over_under' },
  { value: 'second_half_goals', label: 'Second Half Goals', targetKind: 'over_under' },
  { value: 'both_teams_to_score', label: 'Both Teams to Score', targetKind: 'yes_no' },
  { value: 'btts_both_halves', label: 'BTTS in Both Halves', targetKind: 'yes_no' },
  { value: 'goal_both_halves', label: 'Goal in Both Halves', targetKind: 'yes_no' },
  { value: 'total_corners', label: 'Total Corners', targetKind: 'over_under' },
  { value: 'total_cards', label: 'Total Cards', targetKind: 'over_under' },
  { value: 'total_fouls', label: 'Total Fouls', targetKind: 'over_under' },
  { value: 'total_shots', label: 'Total Shots', targetKind: 'over_under' },
  { value: 'total_shots_on_target', label: 'Total Shots on Target', targetKind: 'over_under' },
  { value: 'total_offsides', label: 'Total Offsides', targetKind: 'over_under' },
  { value: 'total_throw_ins', label: 'Total Throw-ins', targetKind: 'over_under' },
  { value: 'penalty_awarded', label: 'Penalty Awarded', targetKind: 'yes_no' },
  { value: 'red_card_shown', label: 'Red Card Shown', targetKind: 'yes_no' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
]

const BASKETBALL_GAME_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'total_points', label: 'Total Points (O/U)', targetKind: 'over_under' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
]

// Soccer lines
const SOCCER_PLAYER_LINES = [0.5, 1.5, 2.5]
const GAME_TOTAL_GOAL_LINES = [0.5, 1.5, 2.5, 3.5, 4.5]
const CORNER_LINES = [7.5, 8.5, 9.5, 10.5, 11.5]
const CARD_LINES = [2.5, 3.5, 4.5, 5.5]
const SOCCER_HANDICAP_LINES = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]
// Extra soccer market lines
const HALF_GOAL_LINES = [0.5, 1.5, 2.5, 3.5]
const TOTAL_SHOTS_LINES = [16.5, 18.5, 20.5, 22.5, 24.5, 26.5, 28.5]
const TOTAL_SOT_LINES = [5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5]
const OFFSIDE_LINES = [1.5, 2.5, 3.5, 4.5, 5.5]
const THROW_IN_LINES = [25.5, 30.5, 35.5, 40.5]
const TOTAL_FOULS_LINES = [18.5, 20.5, 21.5, 22.5, 24.5, 26.5, 28.5]
const TEAM_GOAL_LINES = [0.5, 1.5, 2.5, 3.5]
const TEAM_CORNER_LINES = [3.5, 4.5, 5.5, 6.5, 7.5]
const TEAM_CARD_LINES = [0.5, 1.5, 2.5, 3.5]
const TEAM_SHOTS_LINES = [3.5, 4.5, 5.5, 6.5, 7.5, 8.5]
const TEAM_SOT_LINES = [1.5, 2.5, 3.5, 4.5, 5.5]
const TEAM_FOULS_LINES = [7.5, 8.5, 9.5, 10.5, 11.5, 12.5]

// Maps an over/under action value to its target lines.
const SOCCER_OU_LINES: Record<string, number[]> = {
  // game markets
  total_goals: GAME_TOTAL_GOAL_LINES,
  total_corners: CORNER_LINES,
  total_cards: CARD_LINES,
  first_half_goals: HALF_GOAL_LINES,
  second_half_goals: HALF_GOAL_LINES,
  total_shots: TOTAL_SHOTS_LINES,
  total_shots_on_target: TOTAL_SOT_LINES,
  total_offsides: OFFSIDE_LINES,
  total_throw_ins: THROW_IN_LINES,
  total_fouls: TOTAL_FOULS_LINES,
  // team markets
  team_total_goals: TEAM_GOAL_LINES,
  team_total_corners: TEAM_CORNER_LINES,
  team_total_cards: TEAM_CARD_LINES,
  team_total_shots: TEAM_SHOTS_LINES,
  team_total_shots_on_target: TEAM_SOT_LINES,
  team_total_fouls: TEAM_FOULS_LINES,
}

// Basketball lines
const BASKETBALL_PLAYER_LINES = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 9.5, 14.5, 19.5, 24.5, 29.5, 34.5, 39.5, 49.5]
const BASKETBALL_COMBINED_LINES = [4.5, 9.5, 14.5, 19.5, 24.5, 29.5, 34.5, 39.5, 44.5, 49.5, 54.5]
const BASKETBALL_GAME_TOTAL_LINES = [200.5, 205.5, 210.5, 215.5, 220.5, 225.5, 230.5, 235.5, 240.5, 245.5]
const BASKETBALL_TEAM_TOTAL_LINES = [95.5, 100.5, 105.5, 110.5, 115.5, 120.5, 125.5]
const BASKETBALL_SPREAD_LINES = [-14.5, -11.5, -9.5, -7.5, -5.5, -4.5, -3.5, -2.5, -1.5, 1.5, 2.5, 3.5, 4.5, 5.5, 7.5, 9.5, 11.5, 14.5]

const MILESTONE_MARKETS: TrackableMarket[] = ['double_double', 'triple_double']

const BASKETBALL_CHIP_GROUPS: { label: string; markets: { value: TrackableMarket; chip: string }[] }[] = [
  {
    label: 'SINGLE STATS',
    markets: [
      { value: 'points', chip: 'PTS' },
      { value: 'rebounds', chip: 'REB' },
      { value: 'assists', chip: 'AST' },
      { value: 'threes', chip: '3PM' },
      { value: 'blocks', chip: 'BLK' },
      { value: 'steals', chip: 'STL' },
      { value: 'turnovers', chip: 'TO' },
    ],
  },
  {
    label: 'COMBINED',
    markets: [
      { value: 'pra', chip: 'PRA' },
      { value: 'points_rebounds', chip: 'PTS+REB' },
      { value: 'points_assists', chip: 'PTS+AST' },
      { value: 'rebounds_assists', chip: 'REB+AST' },
      { value: 'steals_blocks', chip: 'STL+BLK' },
    ],
  },
  {
    label: 'MILESTONES',
    markets: [
      { value: 'double_double', chip: 'DBL-DBL' },
      { value: 'triple_double', chip: 'TRP-DBL' },
      { value: 'custom', chip: 'CUSTOM' },
    ],
  },
]

const COMBINED_PARTS: Partial<Record<TrackableMarket, { key: string; label: string }[]>> = {
  pra: [{ key: 'pts', label: 'PTS' }, { key: 'reb', label: 'REB' }, { key: 'ast', label: 'AST' }],
  points_rebounds: [{ key: 'pts', label: 'PTS' }, { key: 'reb', label: 'REB' }],
  points_assists: [{ key: 'pts', label: 'PTS' }, { key: 'ast', label: 'AST' }],
  rebounds_assists: [{ key: 'reb', label: 'REB' }, { key: 'ast', label: 'AST' }],
  steals_blocks: [{ key: 'stl', label: 'STL' }, { key: 'blk', label: 'BLK' }],
}

function BasketballMarketPicker({ value, onChange }: { value: TrackableMarket; onChange: (m: TrackableMarket) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {BASKETBALL_CHIP_GROUPS.map(group => (
        <div key={group.label}>
          <div style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '0.8px', color: C.mutedAlt, marginBottom: 6 }}>
            {group.label}
          </div>
          <div style={{ display: group.label === 'MILESTONES' ? 'flex' : 'grid', gridTemplateColumns: group.label === 'SINGLE STATS' ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)', gap: 6 }}>
            {group.markets.map(({ value: mkt, chip }) => {
              const selected = value === mkt
              return (
                <button
                  key={mkt}
                  type="button"
                  onClick={() => onChange(mkt)}
                  style={{
                    background: selected ? C.lime : C.surface2,
                    border: `1px solid ${selected ? C.lime : C.borderAccent}`,
                    borderRadius: 4,
                    padding: '8px 10px',
                    fontFamily: SF,
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.8px',
                    color: selected ? C.limeDark : C.mutedAlt,
                    cursor: 'pointer',
                    transition: 'background 120ms, border-color 120ms, color 120ms',
                  }}
                >
                  {chip}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

const POSITION_ORDER: Record<string, number> = {
  FW: 0,
  'DF/MF': 1,
  MF: 1,
  DF: 2,
  GK: 3,
}

function getPositionOrder(position?: string | null): number {
  return POSITION_ORDER[position ?? ''] ?? 4
}

function getOverUnderLabel(value: LegOverUnder): string {
  return value === 'over' ? 'Over' : 'Under'
}

const ALL_MARKET_OPTIONS = [...SOCCER_MARKET_OPTIONS, ...BASKETBALL_MARKET_OPTIONS]

function getActionLabel(market: TrackableMarket, customAction: string): string {
  if (market === 'custom') return customAction.trim()
  return ALL_MARKET_OPTIONS.find(o => o.value === market)?.label ?? market
}

function getTeamActionLabel(teamAction: string, customAction: string, isBasketball: boolean): string {
  if (teamAction === 'custom') return customAction.trim()
  const opts = isBasketball ? BASKETBALL_TEAM_ACTION_OPTIONS : SOCCER_TEAM_ACTION_OPTIONS
  return opts.find(o => o.value === teamAction)?.label ?? teamAction
}

function getGameActionLabel(gameAction: string, customAction: string, isBasketball: boolean): string {
  if (gameAction === 'custom') return customAction.trim()
  const opts = isBasketball ? BASKETBALL_GAME_ACTION_OPTIONS : SOCCER_GAME_ACTION_OPTIONS
  return opts.find(o => o.value === gameAction)?.label ?? gameAction
}

function getTeamTargetKind(teamAction: string, isBasketball: boolean): TargetKind {
  const opts = isBasketball ? BASKETBALL_TEAM_ACTION_OPTIONS : SOCCER_TEAM_ACTION_OPTIONS
  return opts.find(o => o.value === teamAction)?.targetKind ?? 'none'
}

function getGameTargetKind(gameAction: string, isBasketball: boolean): TargetKind {
  const opts = isBasketball ? BASKETBALL_GAME_ACTION_OPTIONS : SOCCER_GAME_ACTION_OPTIONS
  return opts.find(o => o.value === gameAction)?.targetKind ?? 'none'
}

function getPlayerTargetLines(market: TrackableMarket, isBasketball: boolean): number[] {
  if (!isBasketball) return SOCCER_PLAYER_LINES
  if (['pra', 'points_rebounds', 'points_assists', 'rebounds_assists', 'steals_blocks'].includes(market)) {
    return BASKETBALL_COMBINED_LINES
  }
  return BASKETBALL_PLAYER_LINES
}

function getGameTargetLines(gameAction: string, isBasketball: boolean): number[] {
  if (isBasketball) return gameAction === 'team_total_points' ? BASKETBALL_TEAM_TOTAL_LINES : BASKETBALL_GAME_TOTAL_LINES
  return SOCCER_OU_LINES[gameAction] ?? GAME_TOTAL_GOAL_LINES
}

function getHandicapLines(isBasketball: boolean): number[] {
  return isBasketball ? BASKETBALL_SPREAD_LINES : SOCCER_HANDICAP_LINES
}

function normalizeOddsInput(raw: string): string {
  const value = raw.trim()
  if (!value || /^n\/a$/i.test(value)) return 'N/A'

  const fractional = value.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractional) {
    const num = Number.parseFloat(fractional[1])
    const den = Number.parseFloat(fractional[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const decimal = num / den + 1
      const american = decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1)
      return `${american >= 0 ? '+' : ''}${Math.round(american)}`
    }
  }

  // Signed american: +40 / -150 (sign required for 2-digit values)
  const americanSigned = value.match(/^([+-])(\d{2,6})$/)
  if (americanSigned) {
    const n = Number.parseInt(americanSigned[2], 10)
    if (Number.isFinite(n) && n > 0) {
      const signed = americanSigned[1] === '-' ? -n : n
      return `${signed >= 0 ? '+' : ''}${signed}`
    }
  }
  // Unsigned american: must be 3+ digits (≥100) to avoid treating decimal odds like "40" as american
  const americanUnsigned = value.match(/^(\d{3,6})$/)
  if (americanUnsigned) {
    const n = Number.parseInt(americanUnsigned[1], 10)
    if (Number.isFinite(n) && n >= 100) {
      return `+${n}`
    }
  }

  const decimal = Number.parseFloat(value)
  if (Number.isFinite(decimal) && decimal >= 1.01) {
    const americanValue = decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1)
    return `${americanValue >= 0 ? '+' : ''}${Math.round(americanValue)}`
  }

  return value
}

function oddsToMultiplier(raw: string): number | null {
  const normalized = raw.trim()
  if (!normalized || /^n\/a$/i.test(normalized)) return 1

  const fractionalMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractionalMatch) {
    const num = Number.parseFloat(fractionalMatch[1])
    const den = Number.parseFloat(fractionalMatch[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den + 1
  }

  const americanSigned = normalized.match(/^([+-])(\d{2,6})$/)
  if (americanSigned) {
    const n = Number.parseInt(normalized, 10)
    if (Number.isFinite(n) && n !== 0) {
      return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
    }
  }

  if (/^\d{3,6}$/.test(normalized)) {
    const n = Number.parseInt(normalized, 10)
    if (n >= 100) return n / 100 + 1
  }

  const decimal = Number.parseFloat(normalized)
  if (Number.isFinite(decimal) && decimal >= 1.01) return decimal

  return null
}

function formatLegPreviewDetail(leg: Leg): string | null {
  if (leg.tracking) {
    const label = leg.tracking.market.replace(/_/g, ' ')
    const ou = leg.tracking.overUnder ? `${getOverUnderLabel(leg.tracking.overUnder)} ` : ''
    return `${ou}${leg.tracking.target} ${label} · ${leg.tracking.current ?? 0} current`
  }
  if (leg.action) {
    const action = leg.action.replace(/_/g, ' ')
    const target = leg.target != null
      ? leg.overUnder
        ? `${getOverUnderLabel(leg.overUnder)} ${leg.target}`
        : String(leg.target)
      : ''
    const outcome = leg.outcome ?? ''
    return [action, target, outcome].filter(Boolean).join(' · ')
  }
  return null
}

function ParseSpinner() {
  return (
    <div
      style={{
        width: 48,
        height: 48,
        border: `3px solid ${C.surface2}`,
        borderTop: `3px solid ${C.lime}`,
        borderRadius: '50%',
        margin: '0 auto',
        animation: 'spin 1s linear infinite',
      }}
    />
  )
}

interface BasketballPlayerInputProps {
  playerName: string
  playerId: string
  players: { id: string | number; name: string; teamCode?: string; teamSide?: string }[]
  onChange: (name: string, id: string, teamSide?: string) => void
}

function BasketballPlayerInput({ playerName, playerId, players, onChange }: BasketballPlayerInputProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const filtered = playerName.trim().length > 0
    ? players.filter(p => p.name.toLowerCase().includes(playerName.toLowerCase()))
    : players
  const showDropdown = open && players.length > 0

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const keyHandler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', keyHandler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', keyHandler)
    }
  }, [open])

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <input
        type="text"
        value={playerName}
        onChange={e => onChange(e.target.value, '')}
        onFocus={() => setOpen(true)}
        placeholder="e.g. LeBron James"
        autoComplete="off"
        style={{
          width: '100%',
          background: C.card,
          border: `1px solid ${open && players.length > 0 ? C.lime : C.border}`,
          borderRadius: showDropdown ? '4px 4px 0 0' : 4,
          padding: '10px 12px',
          fontFamily: SF,
          fontSize: 14,
          fontWeight: 700,
          color: C.white,
          outline: 'none',
          boxSizing: 'border-box',
          transition: 'border-color 120ms',
        }}
      />
      {showDropdown && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0, right: 0,
            zIndex: 200,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderTop: 'none',
            borderRadius: '0 0 4px 4px',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '12px 14px', fontFamily: SF, fontSize: 14, color: C.placeholder }}>
                No players found — name will be used as typed
              </div>
            ) : (
              filtered.map((player, idx) => {
                const isSelected = String(player.id) === playerId
                return (
                  <button
                    key={player.id}
                    type="button"
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => {
                      onChange(player.name, String(player.id), player.teamSide as string | undefined)
                      setOpen(false)
                    }}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: isSelected ? C.limeDarker : 'transparent',
                      border: 'none',
                      borderBottom: idx < filtered.length - 1 ? `1px solid ${C.border}` : 'none',
                      fontFamily: SF,
                      fontSize: 14,
                      color: isSelected ? C.lime : C.white,
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span>{player.name}</span>
                    {player.teamCode && (
                      <span style={{ fontSize: 12, color: C.mutedAlt, fontWeight: 700 }}>{player.teamCode}</span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function UploadBet({ match: anchorMatch, roomGames, onSubmit, onBack, embedded = false, manualOnly = false, initialLegs, initialWager }: UploadBetProps) {
  // The game the leg being built belongs to. Defaults to the room's anchor; the
  // game selector switches it to any in-room or league game. Every `match.`
  // reference below follows this selection.
  const [activeGame, setActiveGame] = useState<Match>(anchorMatch)
  const [otherGames, setOtherGames] = useState<Match[]>([])
  const match = activeGame
  const isBasketball = match.sport === 'basketball'
  const MARKET_OPTIONS = isBasketball ? BASKETBALL_MARKET_OPTIONS : SOCCER_MARKET_OPTIONS
  const TEAM_ACTION_OPTIONS = isBasketball ? BASKETBALL_TEAM_ACTION_OPTIONS : SOCCER_TEAM_ACTION_OPTIONS
  const GAME_ACTION_OPTIONS = isBasketball ? BASKETBALL_GAME_ACTION_OPTIONS : SOCCER_GAME_ACTION_OPTIONS

  const [phase, setPhase] = useState<'idle' | 'parsing' | 'review' | 'error'>('idle')
  const [preview, setPreview] = useState<string | null>(null)
  const [parsed, setParsed] = useState<ParsedSlip | null>(null)
  const isPrizePicks = parsed?.sportsbook === 'PrizePicks'
  const [legs, setLegs] = useState<Leg[]>(initialLegs ?? [])
  // Legs already committed on the slip being edited (by reference). You can add
  // and delete freely, but a committed leg can't be removed once its game is
  // underway or it has settled — only newly-added, not-yet-started legs go.
  const committedLegsRef = useRef<Set<Leg>>(new Set(initialLegs ?? []))
  const [wager, setWager] = useState(initialWager != null ? String(initialWager) : '')
  const [finalOdds, setFinalOdds] = useState('')
  const [addingLeg, setAddingLeg] = useState(false)
  const [comboParts, setComboParts] = useState<Record<string, string>>({})
  const [newLeg, setNewLeg] = useState({
    pickType: 'game' as LegPickType,
    teamSide: 'home' as MatchTeamSide,
    text: '',
    odds: '',
    playerId: '',
    playerName: '',
    market: (isBasketball ? 'points' : 'shots') as TrackableMarket,
    teamAction: isBasketball ? 'match_winner' : 'match_result',
    gameAction: isBasketball ? 'total_points' : 'total_goals',
    customAction: '',
    overUnder: 'over' as LegOverUnder,
    target: '',
    outcome: '',
  })
  const [errorMsg, setErrorMsg] = useState('')
  const [parseWarnings, setParseWarnings] = useState<string[]>([])
  // Index of the leg being edited in place, with its draft fields.
  const [editingLeg, setEditingLeg] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState({ text: '', odds: '', target: '' })
  const [manualError, setManualError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [rosterLoading, setRosterLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Games a leg can reference: in-room games first, then the live/upcoming league
  // list. Deduped by fixtureId.
  const availableGames: Match[] = (() => {
    const byFx = new Map<string, Match>()
    for (const g of [...roomGames, ...otherGames]) {
      const fx = String(g.fixtureId ?? '')
      if (fx && !byFx.has(fx)) byFx.set(fx, g)
    }
    return Array.from(byFx.values())
  })()

  // A committed leg is locked (can't be edited/removed) once its game has kicked
  // off or it has settled. Newly-added legs are always free to remove.
  const legLocked = (leg: Leg): boolean => {
    if (!committedLegsRef.current.has(leg)) return false
    if (leg.status === 'hit' || leg.status === 'miss') return true
    const g = availableGames.find(gm => String(gm.fixtureId ?? '') === String(leg.fixtureId ?? ''))
    return !!g && g.time !== 0
  }

  // Fetch the league game list once so legs can reference games not yet in the room.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/games')
        if (!res.ok || cancelled) return
        const games = (await res.json()) as Game[]
        const inRoom = new Set(roomGames.map(g => String(g.fixtureId ?? '')))
        setOtherGames(games.filter(g => g.fixtureId && !inRoom.has(String(g.fixtureId))).map(gameToMatch))
      } catch { /* ignore */ }
    })()
    return () => { cancelled = true }
  }, [roomGames])

  // Load the selected game's roster (for player picks) when it isn't loaded yet.
  useEffect(() => {
    const g = activeGame
    if (!g.fixtureId) return
    if (g.sport === 'basketball') return // NBA rosters arrive live; free-text entry handles it
    if ((g.players?.length ?? 0) > 0 && g.rosterStatus === 'ready') return
    let cancelled = false
    void (async () => {
      setRosterLoading(true)
      try {
        const params = new URLSearchParams({ homeName: g.homeName, homeCode: g.homeCode, awayName: g.awayName, awayCode: g.awayCode })
        const url = g.provider === 'espn'
          ? `/api/live-stats/world-cup/${encodeURIComponent(g.fixtureId ?? '')}`
          : `/api/live-stats/fixture/${encodeURIComponent(g.fixtureId ?? '')}?${params.toString()}`
        const res = await fetch(url)
        if (!res.ok || cancelled) return
        const payload = (await res.json()) as { roster?: { players?: Match['players']; rosterStatus?: Match['rosterStatus']; rosterError?: string | null } | null }
        if (payload.roster?.players?.length) {
          const players = payload.roster.players
          const rosterStatus = payload.roster.rosterStatus ?? 'ready'
          const rosterError = payload.roster.rosterError ?? null
          setActiveGame(prev => prev.fixtureId === g.fixtureId ? { ...prev, players, rosterStatus, rosterError } : prev)
          setOtherGames(prev => prev.map(o => o.fixtureId === g.fixtureId ? { ...o, players, rosterStatus, rosterError } : o))
        }
      } catch { /* ignore */ } finally {
        if (!cancelled) setRosterLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [activeGame.fixtureId]) // eslint-disable-line react-hooks/exhaustive-deps
  const normalizedFinalOdds = finalOdds.trim() ? normalizeOddsInput(finalOdds) : ''
  const finalOddsMultiplier = normalizedFinalOdds ? oddsToMultiplier(normalizedFinalOdds) : null
  const wagerNum = parseFloat(wager)
  const payoutMult = parsed?.potentialPayout && Number.isFinite(wagerNum) && wagerNum > 0
    ? parsed.potentialPayout / wagerNum
    : null
  const mult = finalOddsMultiplier ?? payoutMult ?? calcMultiplier(legs)
  const needsReviewCount = legs.filter(leg => leg.needsReview).length
  // A leg is "unresolved" when it can't be tracked live: flagged for review, or a
  // custom market with no tracking payload. The user opting to keep it untracked
  // clears the flag. Never blocks submit — just surfaced as an optional fix.
  const legUnresolved = (leg: Leg): boolean =>
    !leg.keptUntracked && (Boolean(leg.needsReview) || (leg.action === 'custom' && !leg.tracking))
  const unresolvedCount = legs.filter(legUnresolved).length
  const canSubmit = legs.length > 0
  const rosterPlayers = match.players ?? []
  const teamPlayers = rosterPlayers
    .filter(player => player.teamSide === newLeg.teamSide)
    .sort((a, b) => {
      const byPosition = getPositionOrder(a.position) - getPositionOrder(b.position)
      if (byPosition !== 0) return byPosition
      return a.name.localeCompare(b.name)
    })
  // Basketball: all players from both teams, home first then away, alpha within each
  const basketballPlayers = rosterPlayers
    .slice()
    .sort((a, b) => {
      if (a.teamSide !== b.teamSide) return a.teamSide === 'home' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  const selectedPlayer = isBasketball
    ? basketballPlayers.find(player => String(player.id) === newLeg.playerId)
    : teamPlayers.find(player => String(player.id) === newLeg.playerId)
  const playerRosterReady = match.rosterStatus === 'ready' && rosterPlayers.length > 0
  const basketballRosterReady = isBasketball && basketballPlayers.length > 0
  // Basketball rosters arrive via live-stats polling, not pregame — always allow free-text entry
  const playerPickBlocked = newLeg.pickType === 'player' && !playerRosterReady && !isBasketball
  const playerRosterMessage = match.rosterError ||
    (match.rosterStatus === 'pending'
      ? 'Players are still pending for this match. Team picks can be added now.'
      : 'Players are unavailable for this match. Team picks can be added now.')

  const handleFileSelect = async (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return
    setPreview(URL.createObjectURL(file))
    setPhase('parsing')
    setErrorMsg('')
    let parseFailureMessage = ''
    try {
      // Resize to ≤1568px (Claude Vision's optimal long edge — smaller loses the
      // fine print on dense multi-leg slips) and compress to JPEG. If the payload
      // still comes out oversized, step down to 1200px.
      const { base64, mediaType: uploadMediaType } = await new Promise<{ base64: string; mediaType: string }>((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
          URL.revokeObjectURL(objectUrl)
          const encode = (max: number): string | null => {
            const scale = Math.min(1, max / Math.max(img.width, img.height))
            const canvas = document.createElement('canvas')
            canvas.width = Math.round(img.width * scale)
            canvas.height = Math.round(img.height * scale)
            const ctx = canvas.getContext('2d')
            if (!ctx) return null
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
          }
          let b64 = encode(1568)
          // ~6M base64 chars ≈ 4.5MB binary — over the comfortable request size
          if (b64 && b64.length > 6_000_000) b64 = encode(1200)
          if (!b64) { reject(new Error('Canvas not available')); return }
          resolve({ base64: b64, mediaType: 'image/jpeg' })
        }
        img.onerror = reject
        img.src = objectUrl
      })
      const res = await fetch('/api/parse-slip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64, mediaType: uploadMediaType, match }),
      })
      const result = await res.json()
      if (!res.ok) {
        const confidence = (result as { diagnostics?: { confidence?: ParseConfidence } })?.diagnostics?.confidence
        parseFailureMessage = `${result.error ?? 'Parse failed'}${confidence ? ` (${confidence} confidence)` : ''}`
        throw new Error(result.error ?? 'Parse failed')
      }
      if (!Array.isArray(result.legs) || result.legs.length === 0) {
        parseFailureMessage = result.error ?? 'No legs found'
        throw new Error(result.error ?? 'No legs found')
      }
      setParsed(result as ParsedSlip)
      setParseWarnings(Array.isArray(result.warnings) ? (result.warnings as string[]) : [])
      // Auto-assign each parsed leg to its game by matching team names. Legs that
      // can't be matched stay unstamped and surface a warning in the review list.
      setLegs((result.legs as Leg[]).map(leg => {
        if (leg.fixtureId) return leg
        const g = matchLegToGame(leg, availableGames)
        return g ? stampLegGame(leg, g) : leg
      }))
      if (result.wager) setWager(String(result.wager))
      if (result.totalOdds) {
        setFinalOdds(result.totalOdds)
      } else if (result.potentialPayout && result.wager && result.wager > 0) {
        // Derive decimal odds from payout ÷ stake and pre-fill the odds field
        const derived = (result.potentialPayout / result.wager).toFixed(2)
        setFinalOdds(derived)
      }
      setPhase('review')
    } catch (err) {
      const details = err instanceof Error ? err.message : ''
      const message = (parseFailureMessage || details)
        ? `${parseFailureMessage || details}. Add legs manually or edit suggested legs below.`
        : "Couldn't parse this slip. Add your legs manually below."
      setErrorMsg(message)
      setPhase('error')
    }
  }

  const handleAddLeg = () => {
    setManualError('')
    const target = parseFloat(newLeg.target)
    const isPlayerPick = newLeg.pickType === 'player'
    const isTeamPick = newLeg.pickType === 'team'
    const isGamePick = newLeg.pickType === 'game'
    // For basketball, allow free-text player name when no roster (NBA rosters arrive live)
    const playerName = selectedPlayer?.name ?? (isBasketball ? newLeg.playerName.trim() : '')
    const hasPlayerName = playerName.length > 0
    const actionLabel = isPlayerPick
      ? getActionLabel(newLeg.market, newLeg.customAction)
      : isTeamPick
        ? getTeamActionLabel(newLeg.teamAction, newLeg.customAction, isBasketball)
        : getGameActionLabel(newLeg.gameAction, newLeg.customAction, isBasketball)
    const isMilestone = isPlayerPick && MILESTONE_MARKETS.includes(newLeg.market)
    const targetKind: TargetKind = isTeamPick
      ? getTeamTargetKind(newLeg.teamAction, isBasketball)
      : isGamePick
        ? getGameTargetKind(newLeg.gameAction, isBasketball)
        : isMilestone
          ? 'milestone'
          : 'over_under'
    const needsTarget = targetKind === 'over_under' || targetKind === 'handicap'
    const needsOutcome = targetKind === 'ht_ft' || targetKind === 'yes_no' || targetKind === 'odd_even'
    // Milestone bets (double-double, triple-double) are Yes/No with no explicit target
    const isMilestoneLeg = targetKind === 'milestone'
    const hasTarget = isMilestoneLeg || (Number.isFinite(target) && (targetKind === 'handicap' ? target !== 0 : target > 0))
    const hasAction = actionLabel.length > 0
    const hasTracking = isPlayerPick && (Boolean(selectedPlayer) || (isBasketball && hasPlayerName)) && hasAction && (hasTarget || isMilestoneLeg)
    const selectedTeam = newLeg.teamSide === 'home'
      ? { side: 'home' as const, name: match.homeName, code: match.homeCode }
      : { side: 'away' as const, name: match.awayName, code: match.awayCode }
    const text = newLeg.text.trim() ||
      (hasTracking && !isMilestoneLeg
        ? `${playerName} ${getOverUnderLabel(newLeg.overUnder)} ${target} ${actionLabel}`
        : hasTracking && isMilestoneLeg
        ? `${playerName} ${actionLabel}`
        : isTeamPick
          ? [
              selectedTeam.name,
              actionLabel,
              needsTarget
                ? targetKind === 'handicap'
                  ? `${target > 0 ? '+' : ''}${target}`
                  : `${getOverUnderLabel(newLeg.overUnder)} ${target}`
                : '',
              needsOutcome ? newLeg.outcome : '',
            ].filter(Boolean).join(' ')
          : [
              actionLabel,
              needsTarget ? `${getOverUnderLabel(newLeg.overUnder)} ${target}` : '',
              needsOutcome ? newLeg.outcome : '',
            ].filter(Boolean).join(' '))

    if (isPlayerPick && !playerRosterReady && !isBasketball) {
      setManualError(playerRosterMessage)
      return
    }
    if (isPlayerPick && !selectedPlayer && !isBasketball) {
      setManualError('Select a player before adding this leg.')
      return
    }
    if (isPlayerPick && isBasketball && !hasPlayerName) {
      setManualError('Enter the player name.')
      return
    }
    if (!hasAction) {
      setManualError('Choose an action for this leg.')
      return
    }
    if (needsTarget && !hasTarget) {
      setManualError(targetKind === 'handicap' ? 'Select a handicap value.' : 'Select an over/under target.')
      return
    }
    if (needsOutcome && !newLeg.outcome) {
      setManualError('Select an outcome to continue.')
      return
    }
    if (!text) {
      setManualError('Enter leg text or select enough details to auto-build it.')
      return
    }
    setLegs(prev => [
      ...prev,
      {
        text,
        odds: normalizeOddsInput(newLeg.odds),
        status: 'pending',
        pickType: newLeg.pickType,
        // Stamp the leg with the game active when it was built (cross-game parlays).
        fixtureId: match.fixtureId ?? null,
        game: {
          sport: match.sport,
          provider: match.provider,
          competition: match.competition,
          homeCode: match.homeCode,
          awayCode: match.awayCode,
        },
        teamSide: isPlayerPick && isBasketball && !selectedPlayer ? undefined : selectedTeam.side,
        teamName: isPlayerPick && isBasketball && !selectedPlayer ? undefined : selectedTeam.name,
        teamCode: isPlayerPick && isBasketball && !selectedPlayer ? undefined : selectedTeam.code,
        source: 'manual',
        locked: true,
        lockedAt: new Date().toISOString(),
        action: isPlayerPick ? newLeg.market : isTeamPick ? newLeg.teamAction : newLeg.gameAction,
        overUnder: needsTarget ? newLeg.overUnder : isMilestoneLeg ? 'over' : undefined,
        target: needsTarget ? target : isMilestoneLeg ? 0.5 : undefined,
        outcome: needsOutcome ? newLeg.outcome : undefined,
        customMarket: (isPlayerPick && newLeg.market === 'custom') ||
          (isTeamPick && newLeg.teamAction === 'custom') ||
          (isGamePick && newLeg.gameAction === 'custom')
          ? actionLabel
          : undefined,
        tracking: hasTracking
          ? {
              playerId: selectedPlayer?.id ?? null,
              playerName,
              market: newLeg.market,
              customMarket: newLeg.market === 'custom' ? actionLabel : undefined,
              overUnder: isMilestoneLeg ? 'over' : newLeg.overUnder,
              target: isMilestoneLeg ? 0.5 : target,
              teamSide: selectedPlayer?.teamSide ?? undefined,
              teamName: selectedPlayer?.teamName ?? undefined,
              teamCode: selectedPlayer?.teamCode ?? undefined,
              current: null,
              fixtureId: match.fixtureId ?? null,
              hit: false,
            }
          : null,
      },
    ])
    setNewLeg({ pickType: 'game', teamSide: 'home', text: '', odds: '', playerId: '', playerName: '', market: isBasketball ? 'points' : 'shots', teamAction: isBasketball ? 'match_winner' : 'match_result', gameAction: isBasketball ? 'total_points' : 'total_goals', customAction: '', overUnder: 'over', target: '', outcome: '' })
    setComboParts({})
    setAddingLeg(false)
  }

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return
    const wagerAmount = wager.trim() ? parseFloat(wager) : 0
    setSubmitError('')
    if (finalOdds.trim() && finalOddsMultiplier === null) {
      setSubmitError('Final parlay odds format is invalid. Use +/-, fractional, or decimal.')
      return
    }

    // Per-leg odds are kept as parsed — the typed final combined odds already
    // travels as slip.mult (every reader prefers slip.mult over recomputing
    // from legs), and intact leg odds are what make legs tailable by others.

    // Bind each leg to the game it actually belongs to. On a cross-game parlay
    // this stamps each leg with its own fixture (or leaves it un-resolvable when
    // its game can't be identified) instead of blanket-stamping the anchor —
    // which is what made legs for other matches tick off against the live game.
    const { legs: legsForSubmit, referencedGames: matchedGames } = assignLegGames(legs, availableGames, anchorMatch)
    const referencedFx = new Set(matchedGames.map(g => String(g.fixtureId)))
    const referencedGames = availableGames.filter(g => g.fixtureId && referencedFx.has(String(g.fixtureId)))

    setSubmitting(true)
    try {
      await onSubmit({ legs: legsForSubmit, wager: Number.isFinite(wagerAmount) ? wagerAmount : 0, notes: '', mult, sportsbook: parsed?.sportsbook, games: referencedGames })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit slip. Please try again.'
      setSubmitError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ minHeight: embedded ? '100%' : '100vh', background: C.bg, paddingBottom: 96 }}>

      {/* Header (the AddSlipShell owns it when embedded) */}
      {!embedded && (
        <div
          style={{
            height: 56,
            display: 'flex',
            alignItems: 'center',
            padding: '0 16px',
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <button
            onClick={onBack}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '8px 8px 8px 0' }}
          >
            ←
          </button>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>
            UPLOAD BETSLIP
          </span>
        </div>
      )}

      {/* Drop zone — hidden in prediction (manual-only) mode, where there's no
          real betslip to scan and legs are built by hand. */}
      {!manualOnly && (
      <div
        onClick={() => { if (phase === 'idle') { fileInputRef.current?.click() } }}
        style={{
          margin: '16px 24px 0',
          background: C.surface,
          border: `2px dashed ${phase === 'parsing' ? C.lime : phase === 'error' ? C.red : '${C.border}'}`,
          borderRadius: 4,
          minHeight: 200,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: phase === 'idle' ? 'pointer' : 'default',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="slip"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: phase === 'parsing' ? 0.3 : 0.15,
            }}
          />
        )}

        {phase === 'idle' && (
          <div style={{ position: 'relative', textAlign: 'center', padding: '0 24px' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, marginBottom: 12 }}>+</div>
            <h3 style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white, margin: '0 0 8px' }}>
              Tap to Upload Screenshot
            </h3>
            <p style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, margin: 0 }}>
              Show the full slip — all legs and wager visible
            </p>
          </div>
        )}

        {phase === 'parsing' && (
          <div style={{ position: 'relative', textAlign: 'center', padding: '0 24px' }}>
            <div style={{ marginBottom: 16 }}>
              <ParseSpinner />
            </div>
            <h3 style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.lime, margin: '0 0 8px' }}>
              Reading Your Slip...
            </h3>
            <p style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>
              Detecting bets, odds, and wager amount
            </p>
          </div>
        )}

        {(phase === 'review' || phase === 'error') && preview && (
          <div
            style={{
              position: 'relative',
              width: '100%',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Label style={{ color: phase === 'review' ? C.lime : C.red }}>
              {phase === 'review' ? '✓ Slip parsed' : '⚠ Parse failed'}
            </Label>
            <button
              onClick={() => { setPhase('idle'); setPreview(null); setParsed(null); setLegs([]); setWager('') }}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '6px 12px',
                cursor: 'pointer',
                fontFamily: SF,
                fontSize: 12,
                color: C.muted,
                letterSpacing: '0.8px',
              }}
            >
              RE-UPLOAD
            </button>
          </div>
        )}
      </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={e => handleFileSelect(e.target.files?.[0] ?? null)}
      />

      {errorMsg && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.redDark,
            border: `1px solid ${C.red}`,
            borderRadius: 4,
            padding: '10px 14px',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 14, color: C.red }}>{errorMsg}</span>
        </div>
      )}

      {phase === 'review' && parsed && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.successDark,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>
            {parsed.betType} · {legs.length} legs{parsed.totalOdds ? ` · ${parsed.totalOdds}` : ''}
          </span>
          {parsed.potentialPayout && (
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.lime }}>
              To win ${parsed.potentialPayout.toFixed(2)}
            </span>
          )}
        </div>
      )}
      {phase === 'review' && parsed?.diagnostics && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.bg,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 14px',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt }}>
            Parser confidence: {parsed.diagnostics.confidence.toUpperCase()} · {parsed.diagnostics.reason}
          </span>
        </div>
      )}
      {(unresolvedCount > 0 || parseWarnings.length > 0) && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.warningDark,
            border: `1px solid ${C.warningBorder}`,
            borderRadius: 4,
            padding: '10px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {unresolvedCount > 0 && (
            <span style={{ fontFamily: SF, fontSize: 12, color: C.warning }}>
              {unresolvedCount} leg{unresolvedCount === 1 ? '' : 's'} won&apos;t track live (leg{unresolvedCount === 1 ? '' : 's'}{' '}
              {legs.reduce<number[]>((acc, l, idx) => (legUnresolved(l) ? [...acc, idx + 1] : acc), []).join(', ')}).
              You can still post — tap EDIT to define {unresolvedCount === 1 ? 'it' : 'them'}, or leave as-is.
            </span>
          )}
          {parseWarnings.map((w, i) => (
            <span key={i} style={{ fontFamily: SF, fontSize: 12, color: C.warning }}>{w}</span>
          ))}
        </div>
      )}

      {/* Legs */}
      <div style={{ margin: '20px 24px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label>LEGS ({legs.length})</Label>
        <button
          onClick={() => {
            setNewLeg(p => ({
              ...p,
              pickType: 'game',
              market: isBasketball ? 'points' : 'shots',
              teamAction: isBasketball ? 'match_winner' : 'match_result',
              gameAction: isBasketball ? 'total_points' : 'total_goals',
              target: '',
              outcome: '',
              customAction: '',
            }))
            setComboParts({})
            setAddingLeg(true)
          }}
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <Label style={{ color: C.lime }}>+ ADD MANUALLY</Label>
        </button>
      </div>

      {addingLeg && (
        <div
          style={{
            margin: '0 24px 8px',
            background: C.surface,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, margin: 0 }}>
              Choose player, team-specific, or game-wide picks.
            </p>
            <button
              type="button"
              onClick={() => setAddingLeg(false)}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '6px 10px',
                cursor: 'pointer',
                fontFamily: SF,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.8px',
                color: C.mutedAlt,
                textTransform: 'uppercase',
              }}
            >
              CLOSE
            </button>
          </div>
          {availableGames.length > 1 && (
            <div>
              <Label style={{ display: 'block', marginBottom: 6 }}>Game</Label>
              <SelectDropdown
                value={String(activeGame.fixtureId ?? '')}
                onChange={(value) => {
                  const g = availableGames.find(x => String(x.fixtureId ?? '') === value)
                  if (!g) return
                  const sportChanged = (g.sport === 'basketball') !== (activeGame.sport === 'basketball')
                  setActiveGame(g)
                  if (sportChanged) {
                    const bb = g.sport === 'basketball'
                    setNewLeg(p => ({
                      ...p,
                      playerId: '', playerName: '',
                      market: (bb ? 'points' : 'shots') as TrackableMarket,
                      teamAction: bb ? 'match_winner' : 'match_result',
                      gameAction: bb ? 'total_points' : 'total_goals',
                      target: '', outcome: '',
                    }))
                  } else {
                    setNewLeg(p => ({ ...p, playerId: '', playerName: '' }))
                  }
                }}
                options={availableGames.map(g => {
                  const inRoom = roomGames.some(r => String(r.fixtureId ?? '') === String(g.fixtureId ?? ''))
                  return {
                    value: String(g.fixtureId ?? ''),
                    label: `${g.homeCode} v ${g.awayCode} · ${g.competition}${inRoom ? '' : ' (+)'}`,
                  }
                })}
              />
              {rosterLoading && (
                <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, margin: '6px 0 0' }}>Loading players…</p>
              )}
            </div>
          )}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              background: C.card,
              borderRadius: 4,
              border: `1px solid ${C.border}`,
              overflow: 'hidden',
            }}
          >
            {(['game', 'team', 'player'] as LegPickType[]).map((type, index) => {
              const active = newLeg.pickType === type
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setNewLeg(p => ({
                    ...p,
                    pickType: type,
                    target: '',
                    outcome: '',
                    customAction: '',
                  }))}
                  style={{
                    padding: '10px 12px',
                    background: active ? C.lime : 'transparent',
                    border: 'none',
                    borderRight: index < 2 ? `1px solid ${C.border}` : 'none',
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 12,
                    letterSpacing: '0.8px',
                    color: active ? C.limeDark : C.mutedAlt,
                    textTransform: 'uppercase',
                  }}
                >
                  {type} pick
                </button>
              )
            })}
          </div>
          {newLeg.pickType !== 'game' && !(isBasketball && newLeg.pickType === 'player') && (
            <div>
              <Label style={{ display: 'block', marginBottom: 6 }}>
                Team from {match.homeCode} vs {match.awayCode}
              </Label>
              <SelectDropdown
                value={newLeg.teamSide}
                onChange={value => setNewLeg(p => ({
                  ...p,
                  teamSide: value as MatchTeamSide,
                  playerId: '',
                  playerName: '',
                }))}
                options={[
                  { value: 'home', label: `${match.homeName} (${match.homeCode})` },
                  { value: 'away', label: `${match.awayName} (${match.awayCode})` },
                ]}
              />
            </div>
          )}
          {newLeg.pickType === 'player' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Player</Label>
                {isBasketball ? (
                  <BasketballPlayerInput
                    playerName={newLeg.playerName}
                    playerId={newLeg.playerId}
                    players={basketballPlayers.map(p => ({ id: p.id, name: p.name, teamCode: p.teamCode, teamSide: p.teamSide }))}
                    onChange={(name, id, teamSide) => setNewLeg(p => ({
                      ...p,
                      playerName: name,
                      playerId: id,
                      teamSide: (teamSide as MatchTeamSide | undefined) ?? p.teamSide,
                    }))}
                  />
                ) : (
                  <ComboBox
                    value={newLeg.playerId}
                    onChange={value => {
                      const player = teamPlayers.find(candidate => String(candidate.id) === value)
                      setNewLeg(p => ({
                        ...p,
                        playerId: value,
                        playerName: player?.name ?? '',
                      }))
                    }}
                    disabled={!playerRosterReady}
                    placeholder={playerRosterReady
                      ? `Search ${newLeg.teamSide === 'home' ? match.homeCode : match.awayCode} players…`
                      : 'Players unavailable'}
                    hint={playerRosterReady
                      ? `${newLeg.teamSide === 'home' ? match.homeCode : match.awayCode} players — type to filter`
                      : undefined}
                    options={teamPlayers.map(player => ({
                      value: String(player.id),
                      label: `${player.name}${player.position ? ` — ${player.position}` : ''}`,
                    }))}
                  />
                )}
              </div>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Stat</Label>
                {isBasketball ? (
                  <BasketballMarketPicker
                    value={newLeg.market}
                    onChange={mkt => { setNewLeg(p => ({ ...p, market: mkt, target: '', outcome: '' })); setComboParts({}) }}
                  />
                ) : (
                  <SelectDropdown
                    value={newLeg.market}
                    onChange={value => setNewLeg(p => ({ ...p, market: value as TrackableMarket, target: '', outcome: '' }))}
                    options={MARKET_OPTIONS.map(option => ({
                      value: option.value,
                      label: `${option.label} — ${option.helper}`,
                    }))}
                  />
                )}
              </div>
              {newLeg.market === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. tackles, offsides, passes"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      fontWeight: 700,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {playerPickBlocked && (
                <p style={{ fontFamily: SF, fontSize: 12, lineHeight: 1.4, color: C.mutedAlt, margin: '-2px 0 0' }}>
                  {playerRosterMessage}
                </p>
              )}
              {!playerPickBlocked && playerRosterReady && match.rosterError && (
                <p style={{ fontFamily: SF, fontSize: 12, lineHeight: 1.4, color: C.mutedAlt, margin: '-2px 0 0' }}>
                  {match.rosterError}
                </p>
              )}
              {COMBINED_PARTS[newLeg.market] && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>COMPONENT STATS</Label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {COMBINED_PARTS[newLeg.market]!.map((part, idx) => (
                      <div key={part.key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {idx > 0 && <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt }}>+</span>}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '0.8px', color: C.mutedAlt }}>{part.label}</span>
                          <input
                            type="number"
                            min={0}
                            value={comboParts[part.key] ?? ''}
                            onChange={e => {
                              const next = { ...comboParts, [part.key]: e.target.value }
                              setComboParts(next)
                              const parts = COMBINED_PARTS[newLeg.market]!
                              const allFilled = parts.every(p => next[p.key] !== undefined && next[p.key] !== '')
                              if (allFilled) {
                                const sum = parts.reduce((acc, p) => acc + (parseFloat(next[p.key]) || 0), 0)
                                setNewLeg(prev => ({ ...prev, target: String(sum) }))
                              }
                            }}
                            placeholder="0"
                            style={{
                              width: 52,
                              background: C.card,
                              border: `1px solid ${C.border}`,
                              borderRadius: 4,
                              padding: '8px 10px',
                              fontFamily: SF,
                              fontSize: 14,
                              fontWeight: 700,
                              color: C.white,
                              outline: 'none',
                              textAlign: 'center',
                              boxSizing: 'border-box',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    {COMBINED_PARTS[newLeg.market]!.every(p => comboParts[p.key]) && (
                      <span style={{ fontFamily: SF, fontSize: 12, color: C.lime, marginLeft: 4 }}>
                        = {COMBINED_PARTS[newLeg.market]!.reduce((acc, p) => acc + (parseFloat(comboParts[p.key]) || 0), 0)} combined
                      </span>
                    )}
                  </div>
                </div>
              )}
              {!MILESTONE_MARKETS.includes(newLeg.market) && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Target</Label>
                  {isBasketball && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        background: C.card,
                        borderRadius: 4,
                        border: `1px solid ${C.border}`,
                        overflow: 'hidden',
                        marginBottom: 6,
                      }}
                    >
                      {(['over', 'under'] as LegOverUnder[]).map((dir, idx) => {
                        const active = newLeg.overUnder === dir
                        return (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => setNewLeg(p => ({ ...p, overUnder: dir }))}
                            style={{
                              padding: '8px 12px',
                              background: active ? C.lime : 'transparent',
                              border: 'none',
                              borderRight: idx === 0 ? `1px solid ${C.border}` : 'none',
                              cursor: 'pointer',
                              fontFamily: SF,
                              fontWeight: 700,
                              fontSize: 12,
                              letterSpacing: '0.8px',
                              color: active ? C.limeDark : C.mutedAlt,
                              textTransform: 'uppercase',
                            }}
                          >
                            {dir}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <SelectDropdown
                    value={newLeg.target ? `${newLeg.overUnder}:${newLeg.target}` : ''}
                    onChange={value => {
                      if (!value) { setNewLeg(p => ({ ...p, target: '' })); setComboParts({}); return }
                      const [overUnder, target] = value.split(':')
                      setNewLeg(p => ({ ...p, overUnder: overUnder as LegOverUnder, target }))
                      setComboParts({})
                    }}
                    options={isBasketball ? [
                      { value: '', label: 'Select target line' },
                      ...getPlayerTargetLines(newLeg.market, true).map(line => ({
                        value: `${newLeg.overUnder}:${line}`,
                        label: String(line),
                      })),
                    ] : [
                      { value: '', label: 'Select over/under target' },
                      ...((['over', 'under'] as LegOverUnder[])).flatMap(overUnder =>
                        getPlayerTargetLines(newLeg.market, false).map(line => ({
                          value: `${overUnder}:${line}`,
                          label: `${getOverUnderLabel(overUnder)} ${line}`,
                        }))
                      ),
                    ]}
                  />
                </div>
              )}
              {MILESTONE_MARKETS.includes(newLeg.market) && (
                <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, margin: 0 }}>
                  This is a Yes/No milestone — no target needed.
                </p>
              )}
            </>
          )}
          {newLeg.pickType === 'team' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Team Action</Label>
                <SelectDropdown
                  value={newLeg.teamAction}
                  onChange={value => setNewLeg(p => ({
                    ...p,
                    teamAction: value,
                    customAction: '',
                    target: '',
                    outcome: '',
                  }))}
                  options={TEAM_ACTION_OPTIONS.map(option => ({
                    value: option.value,
                    label: option.label,
                  }))}
                />
              </div>
              {newLeg.teamAction === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Team Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. throw-ins, offsides"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      fontWeight: 700,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction, isBasketball) === 'over_under' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Team Target</Label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      background: C.card,
                      borderRadius: 4,
                      border: `1px solid ${C.border}`,
                      overflow: 'hidden',
                      marginBottom: 6,
                    }}
                  >
                    {(['over', 'under'] as LegOverUnder[]).map((dir, idx) => {
                      const active = newLeg.overUnder === dir
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => setNewLeg(p => ({ ...p, overUnder: dir }))}
                          style={{
                            padding: '8px 12px',
                            background: active ? C.lime : 'transparent',
                            border: 'none',
                            borderRight: idx === 0 ? `1px solid ${C.border}` : 'none',
                            cursor: 'pointer',
                            fontFamily: SF,
                            fontWeight: 700,
                            fontSize: 12,
                            letterSpacing: '0.8px',
                            color: active ? C.limeDark : C.mutedAlt,
                            textTransform: 'uppercase',
                          }}
                        >
                          {dir}
                        </button>
                      )
                    })}
                  </div>
                  <SelectDropdown
                    value={newLeg.target || ''}
                    onChange={value => setNewLeg(p => ({ ...p, target: value }))}
                    options={[
                      { value: '', label: 'Select target line' },
                      ...getGameTargetLines(newLeg.teamAction, isBasketball).map(line => ({
                        value: String(line),
                        label: String(line),
                      })),
                    ]}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction, isBasketball) === 'handicap' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>{isBasketball ? 'Spread' : 'Handicap'}</Label>
                  <SelectDropdown
                    value={newLeg.target}
                    onChange={value => setNewLeg(p => ({ ...p, target: value, overUnder: 'over' }))}
                    options={[
                      { value: '', label: isBasketball ? 'Select spread' : 'Select handicap' },
                      ...getHandicapLines(isBasketball).map(line => ({
                        value: String(line),
                        label: line > 0 ? `+${line}` : String(line),
                      })),
                    ]}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction, isBasketball) === 'ht_ft' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>HT / FT Outcome</Label>
                  <SelectDropdown
                    value={newLeg.outcome}
                    onChange={value => setNewLeg(p => ({ ...p, outcome: value }))}
                    options={(() => {
                      const team = newLeg.teamSide === 'home' ? match.homeName : match.awayName
                      return [
                        { value: '', label: 'Select HT / FT' },
                        { value: `Draw / ${team}`, label: `Draw / ${team}` },
                        { value: `${team} / ${team}`, label: `${team} / ${team}` },
                        { value: `${team} / Draw`, label: `${team} / Draw` },
                      ]
                    })()}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction, isBasketball) === 'yes_no' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Outcome</Label>
                  <SelectDropdown
                    value={newLeg.outcome}
                    onChange={value => setNewLeg(p => ({ ...p, outcome: value }))}
                    options={[
                      { value: '', label: 'Select outcome' },
                      { value: 'Yes', label: 'Yes' },
                      { value: 'No', label: 'No' },
                    ]}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction, isBasketball) === 'odd_even' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Outcome</Label>
                  <SelectDropdown
                    value={newLeg.outcome}
                    onChange={value => setNewLeg(p => ({ ...p, outcome: value }))}
                    options={[
                      { value: '', label: 'Select outcome' },
                      { value: 'Odd', label: 'Odd' },
                      { value: 'Even', label: 'Even' },
                    ]}
                  />
                </div>
              )}
            </>
          )}
          {newLeg.pickType === 'game' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Game Action</Label>
                <SelectDropdown
                  value={newLeg.gameAction}
                  onChange={value => setNewLeg(p => ({
                    ...p,
                    gameAction: value,
                    customAction: '',
                    target: '',
                    outcome: '',
                  }))}
                  options={GAME_ACTION_OPTIONS.map(option => ({
                    value: option.value,
                    label: option.label,
                  }))}
                />
              </div>
              {newLeg.gameAction === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Game Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. offsides, throw-ins"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      fontWeight: 700,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {getGameTargetKind(newLeg.gameAction, isBasketball) === 'over_under' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Game Target</Label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      background: C.card,
                      borderRadius: 4,
                      border: `1px solid ${C.border}`,
                      overflow: 'hidden',
                      marginBottom: 6,
                    }}
                  >
                    {(['over', 'under'] as LegOverUnder[]).map((dir, idx) => {
                      const active = newLeg.overUnder === dir
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => setNewLeg(p => ({ ...p, overUnder: dir }))}
                          style={{
                            padding: '8px 12px',
                            background: active ? C.lime : 'transparent',
                            border: 'none',
                            borderRight: idx === 0 ? `1px solid ${C.border}` : 'none',
                            cursor: 'pointer',
                            fontFamily: SF,
                            fontWeight: 700,
                            fontSize: 12,
                            letterSpacing: '0.8px',
                            color: active ? C.limeDark : C.mutedAlt,
                            textTransform: 'uppercase',
                          }}
                        >
                          {dir}
                        </button>
                      )
                    })}
                  </div>
                  <SelectDropdown
                    value={newLeg.target || ''}
                    onChange={value => setNewLeg(p => ({ ...p, target: value }))}
                    options={[
                      { value: '', label: 'Select target line' },
                      ...getGameTargetLines(newLeg.gameAction, isBasketball).map(line => ({
                        value: String(line),
                        label: String(line),
                      })),
                    ]}
                  />
                </div>
              )}
              {getGameTargetKind(newLeg.gameAction, isBasketball) === 'yes_no' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Outcome</Label>
                  <SelectDropdown
                    value={newLeg.outcome}
                    onChange={value => setNewLeg(p => ({ ...p, outcome: value }))}
                    options={[
                      { value: '', label: 'Select outcome' },
                      { value: 'Yes', label: 'Yes' },
                      { value: 'No', label: 'No' },
                    ]}
                  />
                </div>
              )}
              {getGameTargetKind(newLeg.gameAction, isBasketball) === 'odd_even' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Outcome</Label>
                  <SelectDropdown
                    value={newLeg.outcome}
                    onChange={value => setNewLeg(p => ({ ...p, outcome: value }))}
                    options={[
                      { value: '', label: 'Select outcome' },
                      { value: 'Odd', label: 'Odd' },
                      { value: 'Even', label: 'Even' },
                    ]}
                  />
                </div>
              )}
            </>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={newLeg.odds}
              onChange={e => setNewLeg(p => ({ ...p, odds: e.target.value }))}
              placeholder="Odds optional (e.g. +150, 5/2, 2.50)"
              style={{
                flex: 1,
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '10px 12px',
                fontFamily: SF,
                fontSize: 14,
                fontWeight: 700,
                color: C.white,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            <button
              onClick={handleAddLeg}
              disabled={playerPickBlocked}
              style={{
                padding: '10px 16px',
                background: playerPickBlocked ? C.surface2 : C.lime,
                border: 'none',
                borderRadius: 4,
                cursor: playerPickBlocked ? 'not-allowed' : 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                color: playerPickBlocked ? C.mutedAlt : C.limeDark,
                letterSpacing: '0.8px',
              }}
            >
              ADD
            </button>
          </div>
          {manualError && (
            <div
              style={{
                background: C.redDark,
                border: `1px solid ${C.red}`,
                borderRadius: 4,
                padding: '8px 10px',
              }}
            >
              <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{manualError}</span>
            </div>
          )}
          <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt }}>
            Add the leg first, then edit odds below anytime.
          </span>
        </div>
      )}

      <div style={{ margin: '0 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {legs.length === 0 && !addingLeg && phase !== 'parsing' && (
          <div
            style={{
              background: C.surface,
              border: `1px dashed ${C.border}`,
              borderRadius: 4,
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontSize: 14, color: C.placeholder }}>
              No legs yet
            </span>
          </div>
        )}

        {(() => {
          // Group legs by game with one header each (multi-game rooms only), so
          // the game is assigned once per group instead of a dropdown on every leg.
          const isMulti = availableGames.length > 1
          const items = legs.map((leg, i) => ({ leg, i }))
          if (isMulti) items.sort((a, b) => String(a.leg.fixtureId ?? '~').localeCompare(String(b.leg.fixtureId ?? '~')))
          const rows: ReactNode[] = []
          let lastKey: string | null = null
          for (const { leg, i } of items) {
            const grpKey = String(leg.fixtureId ?? '')
            if (isMulti && grpKey !== lastKey) {
              lastKey = grpKey
              const g = availableGames.find(gm => String(gm.fixtureId ?? '') === grpKey)
              rows.push(
                <div key={`hdr-${grpKey || 'none'}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
                  <Label style={{ color: g ? C.limeOutline : C.red }}>{g ? `${g.homeCode || g.homeName} v ${g.awayCode || g.awayName}` : 'UNASSIGNED'}</Label>
                  {!g && (
                    <div style={{ minWidth: 150 }}>
                      <SelectDropdown
                        value=""
                        onChange={(fx) => {
                          const gm = availableGames.find(x => String(x.fixtureId ?? '') === fx)
                          if (!gm) return
                          setLegs(prev => prev.map(l => l.fixtureId ? l : stampLegGame(l, gm)))
                        }}
                        options={[{ value: '', label: 'Assign game…' }, ...availableGames.map(x => ({ value: String(x.fixtureId ?? ''), label: `${x.homeCode || x.homeName} v ${x.awayCode || x.awayName}` }))]}
                      />
                    </div>
                  )}
                </div>
              )
            }
            rows.push(
          <div
            key={i}
            style={{
              background: C.surface,
              border: `1px solid ${legUnresolved(leg) ? C.warningBorder : C.border}`,
              borderRadius: 4,
              padding: '12px 14px',
              display: 'flex',
              alignItems: editingLeg === i ? 'flex-start' : 'center',
              gap: 8,
            }}
          >
            {editingLeg === i ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Label style={{ color: C.lime }}>EDIT LEG</Label>
                <input
                  value={editDraft.text}
                  onChange={e => setEditDraft(d => ({ ...d, text: e.target.value }))}
                  placeholder="Bet description"
                  style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '10px 12px', fontFamily: SF, fontSize: 14, color: C.white, outline: 'none', width: '100%', boxSizing: 'border-box' }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <Label style={{ color: C.mutedAlt, display: 'block', marginBottom: 4 }}>ODDS</Label>
                    <input
                      value={editDraft.odds}
                      onChange={e => setEditDraft(d => ({ ...d, odds: e.target.value }))}
                      placeholder="+150 / 2.50 / 3/1"
                      style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '10px 12px', fontFamily: SF, fontSize: 14, color: C.white, outline: 'none', width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                  {(leg.target != null || leg.tracking) && (
                    <div style={{ flex: 1 }}>
                      <Label style={{ color: C.mutedAlt, display: 'block', marginBottom: 4 }}>LINE / TARGET</Label>
                      <input
                        value={editDraft.target}
                        onChange={e => setEditDraft(d => ({ ...d, target: e.target.value.replace(/[^0-9.\-]/g, '') }))}
                        inputMode="decimal"
                        placeholder="2.5"
                        style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '10px 12px', fontFamily: SF, fontSize: 14, color: C.white, outline: 'none', width: '100%', boxSizing: 'border-box' }}
                      />
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const text = editDraft.text.trim()
                      if (!text) return
                      const odds = editDraft.odds.trim() ? normalizeOddsInput(editDraft.odds) : leg.odds
                      const target = editDraft.target.trim() ? parseFloat(editDraft.target) : undefined
                      setLegs(prev => prev.map((l, idx) => {
                        if (idx !== i) return l
                        const next: Leg = { ...l, text, odds, needsReview: false, reviewReason: null }
                        if (target != null && Number.isFinite(target)) {
                          next.target = target
                          if (next.tracking) next.tracking = { ...next.tracking, target }
                        }
                        return next
                      }))
                      setEditingLeg(null)
                    }}
                    style={{ flex: 1, padding: '10px 0', background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.limeDark, textTransform: 'uppercase' }}
                  >
                    SAVE
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingLeg(null)}
                    style={{ flex: 1, padding: '10px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}
                  >
                    CANCEL
                  </button>
                </div>
              </div>
            ) : (
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, letterSpacing: '0.4px', marginBottom: 4 }}>
                {(leg.pickType ?? (leg.tracking ? 'player' : 'team')).charAt(0).toUpperCase() + (leg.pickType ?? (leg.tracking ? 'player' : 'team')).slice(1)}
              </div>
              <div style={{ fontFamily: SF, fontSize: 16, color: C.white, fontWeight: 400, marginBottom: 4 }}>{leg.text}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {(() => {
                  const detail = formatLegPreviewDetail(leg)
                  return detail ? <Label style={{ color: C.mutedAlt }}>{detail}</Label> : null
                })()}
                {leg.teamCode && <Label style={{ color: C.mutedAlt }}>{leg.teamCode}</Label>}
                {leg.needsReview && <Label style={{ color: C.red }}>REVIEW</Label>}
                {!leg.needsReview && leg.action === 'custom' && !leg.tracking && !leg.keptUntracked && (
                  <Label style={{ color: C.warning }}>UNTRACKED</Label>
                )}
                {leg.keptUntracked && <Label style={{ color: C.mutedAlt }}>MANUAL SETTLE</Label>}
                {availableGames.length > 1 && !leg.fixtureId && <Label style={{ color: C.red }}>NO GAME</Label>}
              </div>
              {legUnresolved(leg) && (
                <button
                  type="button"
                  onClick={() => setLegs(prev => prev.map((l, idx) => idx === i
                    ? { ...l, keptUntracked: true, needsReview: false, reviewReason: null }
                    : l))}
                  style={{ marginTop: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                >
                  <Label style={{ color: C.mutedAlt, borderBottom: `1px dashed ${C.border}` }}>Keep as untracked</Label>
                </button>
              )}
            </div>
            )}
            {editingLeg !== i && (
              legLocked(leg) ? (
                <div title="Underway or settled — can't be changed" style={{ display: 'flex', alignItems: 'center' }}>
                  <Label style={{ color: C.mutedAlt }}>LOCKED</Label>
                </div>
              ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
                <button
                  onClick={() => setLegs(prev => prev.filter((_, idx) => idx !== i))}
                  aria-label="Delete leg"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.red, fontSize: 14 }}
                >
                  ✕
                </button>
                <button
                  onClick={() => {
                    setEditDraft({
                      text: leg.text,
                      odds: leg.odds && leg.odds !== 'N/A' ? leg.odds : '',
                      target: leg.target != null ? String(leg.target) : leg.tracking?.target != null ? String(leg.tracking.target) : '',
                    })
                    setEditingLeg(i)
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  <Label style={{ color: C.lime }}>EDIT</Label>
                </button>
              </div>
              )
            )}
          </div>
            )
          }
          return rows
        })()}

        {legs.length > 0 && (
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              height: 52,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 16px',
            }}
          >
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>{legs.length}-leg parlay</span>
            <input
              value={finalOdds}
              onChange={e => setFinalOdds(e.target.value)}
              onBlur={() => { if (finalOdds.trim()) setFinalOdds(normalizeOddsInput(finalOdds)) }}
              placeholder={formatMult(calcMultiplier(legs))}
              inputMode="decimal"
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 24,
                color: C.lime,
                textAlign: 'right',
                width: 100,
                boxSizing: 'border-box',
              }}
            />
          </div>
        )}
      </div>

      {/* Wager */}
      <div style={{ margin: '16px 24px 0' }}>
        <Label style={{ display: 'block', marginBottom: 8 }}>WAGER (OPTIONAL)</Label>
        <div
          style={{
            background: C.card,
            border: `1px solid ${wager ? C.borderAccent : C.border}`,
            borderRadius: 4,
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: wager ? C.limeDark : C.placeholder, flexShrink: 0 }}>$</span>
          <input
            value={wager}
            onChange={e => setWager(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0.00"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 20,
              color: C.white,
              boxSizing: 'border-box',
            }}
          />
        </div>
        {wager && legs.length > 0 && (
          <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, marginTop: 6 }}>
            Potential return:{' '}
            <span style={{ color: C.lime }}>${(parseFloat(wager) * mult).toFixed(2)}</span>
          </p>
        )}
      </div>


      {/* Submit */}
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
          {submitError && (
            <div
              style={{
                marginBottom: 10,
                background: C.redDark,
                border: `1px solid ${C.red}`,
                borderRadius: 4,
                padding: '8px 10px',
              }}
            >
              <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{submitError}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            style={{
              width: '100%',
              height: 48,
              background: canSubmit ? C.lime : C.surface2,
              border: 'none',
              borderRadius: 4,
              cursor: canSubmit ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.8px',
              color: canSubmit ? C.limeDark : C.mutedAlt,
              textTransform: 'uppercase',
              opacity: submitting ? 0.6 : 1,
              transition: 'background 150ms ease, color 150ms ease, opacity 150ms ease',
            }}
          >
            {submitting ? 'SUBMITTING…' : manualOnly ? 'SUBMIT PREDICTION →' : 'SUBMIT SLIP →'}
          </button>
        </div>
      </div>
    </div>
  )
}
