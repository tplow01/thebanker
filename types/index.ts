export type LegStatus = 'pending' | 'hit' | 'miss'
export type LegSource = 'ocr' | 'manual'
export type LegPickType = 'team' | 'player' | 'game'
export type MatchTeamSide = 'home' | 'away'
export type LegOverUnder = 'over' | 'under'
export type ParseConfidence = 'high' | 'medium' | 'low'

export type TrackableMarket =
  | 'shots'
  | 'shots_on_goal'
  | 'saves'
  | 'goals'
  | 'assists'
  | 'to_score_or_assist'
  | 'cards'
  | 'yellow_cards'
  | 'red_cards'
  | 'fouls_committed'
  | 'fouls_drawn'
  | 'passes'
  | 'tackles'
  | 'offsides'
  // NBA player props
  | 'points'
  | 'rebounds'
  | 'threes'
  | 'blocks'
  | 'steals'
  | 'turnovers'
  // NBA combined props
  | 'pra'
  | 'points_rebounds'
  | 'points_assists'
  | 'rebounds_assists'
  | 'steals_blocks'
  // NBA milestones
  | 'double_double'
  | 'triple_double'
  // NFL player props
  | 'passing_yards'
  | 'passing_tds'
  | 'interceptions_thrown'
  | 'rushing_yards'
  | 'receiving_yards'
  | 'receptions'
  | 'anytime_td'
  | 'kicking_points'
  // MLB player props
  | 'hits'
  | 'total_bases'
  | 'home_runs'
  | 'rbis'
  | 'runs_scored'
  | 'stolen_bases'
  | 'pitcher_strikeouts'
  | 'outs_recorded'
  | 'hits_allowed'
  | 'walks_allowed'
  | 'custom'

export interface LegTracking {
  playerId?: string | number | null
  playerName: string
  market: TrackableMarket
  customMarket?: string
  overUnder?: LegOverUnder
  target: number
  teamSide?: MatchTeamSide
  teamName?: string
  teamCode?: string
  current?: number | null
  fixtureId?: string | null
  hit?: boolean
}

export type RosterStatus = 'ready' | 'pending' | 'unavailable'
export type MatchProvider = 'api-football' | 'sportradar' | 'sportmonks' | 'thestatsapi' | 'espn'

export interface MatchPlayer {
  id: string | number
  name: string
  teamSide: MatchTeamSide
  teamName: string
  teamCode: string
  aliases?: string[]
  position?: string | null
  shirtNumber?: number | null
}

// Light game context carried on every leg so a leg knows which game it belongs
// to (for multi-game/cross-game parlays). fixtureId is the key used to resolve a
// leg against its own game's live data.
export interface LegGameContext {
  sport?: string
  provider?: MatchProvider
  competition?: string
  homeCode?: string
  awayCode?: string
  // Team names exactly as read off the slip for THIS leg's match. Used to map a
  // leg to its own fixture on cross-game (multi-match) parlays before fixture
  // codes are known.
  homeTeam?: string
  awayTeam?: string
}

export interface Leg {
  text: string
  odds: string
  status: LegStatus
  pickType?: LegPickType
  fixtureId?: string | null
  game?: LegGameContext
  teamSide?: MatchTeamSide
  teamName?: string
  teamCode?: string
  /** OCR hint: the two team names shown near this leg, used to auto-assign its game. */
  matchup?: string
  source?: LegSource
  locked?: boolean
  lockedAt?: string
  needsReview?: boolean
  reviewReason?: string | null
  /** User explicitly chose to keep this leg as-is without live tracking. */
  keptUntracked?: boolean
  action?: string
  overUnder?: LegOverUnder
  target?: number
  outcome?: string
  customMarket?: string
  parseConfidence?: ParseConfidence
  tracking?: LegTracking | null
  /** Difficulty points this pick is worth on an unpriced prediction. */
  points?: number
  /** Live running total for a match-level over/under leg (goals, corners, cards…),
   *  so every numeric leg can show the same 0→target progress bar as player props. */
  liveCurrent?: number | null
}

export interface ParseLegDiagnostic {
  line: string
  reason: string
  confidence: ParseConfidence
  parsed?: boolean
}

export interface ParseDiagnostics {
  reason: string
  confidence: ParseConfidence
  ocrPreview?: string
  unmatchedLines: string[]
  legDiagnostics: ParseLegDiagnostic[]
  parsedLineCount: number
}

export interface Slip {
  id: string
  room_id: string
  member_id: string
  wager: number
  notes: string
  sportsbook: string | null
  legs: Leg[]
  mult: number | null
  /** A "shadow"/paper parlay a non-bettor built with real odds. Tracks live but is never money. */
  is_prediction?: boolean
  created_at: string
  updated_at: string
}

export interface Member {
  id: string
  room_id: string
  name: string
  is_host: boolean
  user_id: string
  created_at: string
}

export interface Match {
  sport?: string
  competition: string
  provider?: MatchProvider
  fixtureId?: string | null
  homeProviderId?: string | null
  awayProviderId?: string | null
  startDate?: string
  time: number
  quarter?: number | null
  timeDisplay?: string | null
  homeName: string
  homeCode: string
  homeScore: number
  halfTimeHomeScore?: number | null
  awayName: string
  awayCode: string
  awayScore: number
  halfTimeAwayScore?: number | null
  firstScoringSide?: MatchTeamSide | null
  stats: [string, string][]
  players?: MatchPlayer[]
  rosterStatus?: RosterStatus
  rosterError?: string | null
}

export type RoomStatus = 'pregame' | 'live' | 'settled'

export interface Room {
  id: string
  code: string
  name: string
  match: Match
  // A room tracks a set of games (1…N). Until extra games are persisted
  // (cross-game parlays), this is derived as [match] via roomGames(); match
  // remains the anchor (games[0]).
  games?: Match[]
  status: RoomStatus
  host_user_id: string
  created_at: string
}

/**
 * A single priced outcome a predictor can pick (moneyline side, total over/under,
 * spread, or player prop). Carries the real book odds plus the leg fields the live
 * resolver needs, so a prediction leg tracks identically to a real slip leg.
 */
export interface PricedOutcome {
  /** Stable id for de-duping selections in the builder. */
  id: string
  /** Market key understood by legTracking (e.g. 'match_result', 'total_goals', 'point_spread', or a player prop). */
  action: string
  /** Human label shown on the chip, e.g. "Arsenal win" or "Over 2.5 goals". */
  label: string
  /** Real book odds, american string (e.g. "+140", "-110"). */
  odds: string
  teamSide?: MatchTeamSide
  teamName?: string
  teamCode?: string
  overUnder?: LegOverUnder
  target?: number
  /** Discrete outcome token the resolver reads (e.g. 'draw' for match_result). */
  outcome?: string
  /** Player prop only. */
  player?: string
  market?: TrackableMarket
  /** Difficulty points for unpriced prediction outcomes (odds === ''). */
  points?: number
}

export interface Game {
  id: string
  sport: string
  competition: string
  provider?: MatchProvider
  fixtureId?: string | null
  homeProviderId?: string | null
  awayProviderId?: string | null
  startDate?: string
  homeCode: string
  homeName: string
  awayCode: string
  awayName: string
  time: string
  live: boolean
  homeScore: number
  awayScore: number
  stats: [string, string][]
  odds?: { home: string; draw: string; away: string }
  /** Structured priced outcomes for the prediction builder (moneyline/totals/spreads). */
  priceOutcomes?: PricedOutcome[]
  players?: MatchPlayer[]
  rosterStatus?: RosterStatus
  rosterError?: string | null
}

export interface Message {
  id: string
  room_id: string
  sender_member_id: string
  recipient_member_id: string | null
  content: string
  is_activity: boolean
  created_at: string
}

export interface MessageReaction {
  id: string
  message_id: string
  room_id: string
  member_id: string
  emoji: string
  created_at: string
}

export interface SlipReaction {
  id: string
  slip_id: string
  room_id: string
  member_id: string
  emoji: string
  created_at: string
}
