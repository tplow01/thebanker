import type {
  Leg,
  LegOverUnder,
  Match,
  MatchPlayer,
  MatchTeamSide,
  ParseConfidence,
  ParseDiagnostics,
  ParseLegDiagnostic,
  TrackableMarket,
} from '@/types'
import { MARKET_SYNONYMS, SPORTSBOOK_FILTERS } from './marketSynonyms'

type Action =
  | 'both_teams_to_score'
  | 'total_goals'
  | 'total_corners'
  | 'total_cards'
  | 'match_result'
  | 'team_total_goals'
  | 'shots'
  | 'shots_on_goal'
  | 'saves'
  | 'goals'
  | 'assists'
  | 'cards'
  | 'fouls_committed'
  | 'fouls_drawn'
  // Match legs
  | 'correct_score'
  | 'asian_handicap'
  | 'european_handicap'
  | 'half_time_full_time'
  | 'winning_margin'
  | 'multi_goals'
  | 'booking_points'
  | 'draw_no_bet'
  | 'double_chance'
  // Team legs
  | 'team_clean_sheet'
  | 'team_score_in_both_halves'
  | 'team_highest_scoring_half'
  | 'win_either_half'
  | 'team_to_score_first'
  // Player props
  | 'first_scorer'
  | 'last_scorer'
  | 'score_or_assist'
  | 'passes'
  | 'tackles'
  | 'clearances'
  | 'offsides'
  | 'interceptions'
  | 'key_passes'
  | 'dribbles'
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
  | 'first_basket'
  | 'point_spread'
  // NBA game/team totals
  | 'total_points'
  | 'team_total_points'
  | 'match_winner'
  | 'custom'

type ParseLegResult = {
  leg: Leg | null
  diagnostic: ParseLegDiagnostic
}

export type ParsedSlipPayload = {
  sportsbook: string
  betType: 'parlay' | 'single' | 'teaser' | 'round robin'
  wager: number | null
  legs: Leg[]
  totalOdds: string | null
  potentialPayout: number | null
  diagnostics: ParseDiagnostics
}

export type SlipParserOptions = {
  sportsbookHint?: string | null
  enableExtendedMarkets?: boolean
}

type OddsFormat = 'american' | 'fractional' | 'decimal' | 'none'

function compactText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function normalizeName(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

function toWordBoundaryPattern(value: string): string {
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
}

function isGameAction(action: Action): boolean {
  return [
    'both_teams_to_score', 'total_goals', 'total_corners', 'total_cards',
    'correct_score', 'half_time_full_time', 'winning_margin', 'multi_goals',
    'booking_points', 'asian_handicap', 'european_handicap',
    'total_points',
  ].includes(action)
}

function isTeamAction(action: Action): boolean {
  return [
    'match_result', 'draw_no_bet', 'double_chance',
    'team_total_goals', 'team_clean_sheet',
    'team_score_in_both_halves', 'team_highest_scoring_half',
    'win_either_half', 'team_to_score_first',
    'match_winner', 'team_total_points', 'point_spread',
  ].includes(action)
}

function toTrackableMarket(action: Action): TrackableMarket | null {
  switch (action) {
    case 'shots':
      return 'shots'
    case 'shots_on_goal':
      return 'shots_on_goal'
    case 'saves':
      return 'saves'
    case 'goals':
    case 'first_scorer':
    case 'last_scorer':
      return 'goals'
    case 'assists':
    case 'score_or_assist':
      return 'assists'
    case 'cards':
      return 'cards'
    case 'fouls_committed':
      return 'fouls_committed'
    case 'fouls_drawn':
      return 'fouls_drawn'
    case 'passes':
      return 'passes'
    case 'tackles':
      return 'tackles'
    case 'points':
      return 'points'
    case 'rebounds':
      return 'rebounds'
    case 'threes':
      return 'threes'
    case 'blocks':
      return 'blocks'
    case 'steals':
      return 'steals'
    case 'turnovers':
      return 'turnovers'
    case 'pra':
      return 'pra'
    case 'points_rebounds':
      return 'points_rebounds'
    case 'points_assists':
      return 'points_assists'
    case 'rebounds_assists':
      return 'rebounds_assists'
    case 'steals_blocks':
      return 'steals_blocks'
    case 'double_double':
      return 'double_double'
    case 'triple_double':
      return 'triple_double'
    default:
      return null
  }
}

function detectSportsbook(text: string): string {
  const source = text.toLowerCase()
  if (source.includes('draftkings')) return 'DraftKings'
  if (source.includes('fanduel')) return 'FanDuel'
  if (source.includes('betmgm')) return 'BetMGM'
  if (source.includes('caesars')) return 'Caesars'
  if (source.includes('pointsbet')) return 'PointsBet'
  if (source.includes('prizepicks') || /\b\d+-pick\s+power\s+play\b/i.test(source)) return 'PrizePicks'
  if (source.includes('paddy power') || source.includes('paddypower') || source.includes('pp.')) return 'PaddyPower'
  if (source.includes('bet365')) return 'Bet365'
  if (source.includes('sky bet') || source.includes('skybet')) return 'Sky Bet'
  if (source.includes('william hill') || source.includes('williamhill')) return 'William Hill'
  if (source.includes('betfair')) return 'Betfair'
  if (source.includes('ladbrokes')) return 'Ladbrokes'
  if (source.includes('coral')) return 'Coral'
  if (source.includes('betway')) return 'Betway'
  if (source.includes('unibet')) return 'Unibet'
  if (source.includes('888sport')) return '888Sport'
  if (source.includes('betfred')) return 'Betfred'
  if (source.includes('bwin')) return 'Bwin'
  if (source.includes('boylesports')) return 'BoyleSports'
  if (source.includes('betvictor') || source.includes('bet victor')) return 'BetVictor'
  // US books
  if (source.includes('espn bet') || source.includes('espnbet')) return 'ESPN Bet'
  if (source.includes('betrivers') || source.includes('bet rivers') || source.includes('sugarhouse')) return 'BetRivers'
  if (source.includes('hard rock bet') || source.includes('hardrock bet')) return 'Hard Rock Bet'
  if (source.includes('ballybet') || source.includes('bally bet')) return 'BallyBet'
  if (source.includes('wynnbet') || source.includes('wynn bet')) return 'WynnBET'
  if (source.includes('fliff')) return 'Fliff'
  if (source.includes('underdog')) return 'Underdog'
  // International / EU
  if (source.includes('novibet') || source.includes('novi bet')) return 'Novibet'
  if (source.includes('betano')) return 'Betano'
  if (source.includes('1xbet') || source.includes('1x bet') || source.includes('1хbet')) return '1xBet'
  if (source.includes('pinnacle')) return 'Pinnacle'
  if (source.includes('tipico')) return 'Tipico'
  if (source.includes('winamax')) return 'Winamax'
  if (source.includes('betsson')) return 'Betsson'
  if (source.includes('nordicbet') || source.includes('nordic bet')) return 'NordicBet'
  if (source.includes('marathonbet') || source.includes('marathon bet')) return 'MarathonBet'
  if (source.includes('livescore bet') || source.includes('livescorebet')) return 'LiveScore Bet'
  if (source.includes('superbets') || source.includes('superbet')) return 'Superbet'
  return 'Unknown'
}

function detectBetType(text: string): 'parlay' | 'single' | 'teaser' | 'round robin' {
  const source = text.toLowerCase()
  if (source.includes('same game parlay') || source.includes('parlay')) return 'parlay'
  if (source.includes('round robin')) return 'round robin'
  if (source.includes('teaser')) return 'teaser'
  // UK equivalents
  if (
    source.includes('acca') ||
    source.includes('accumulator') ||
    source.includes('bet builder') ||
    source.includes('build a bet') ||
    /\b(double|treble|fourfold|fivefold|sixfold|sevenfold|eightfold)\b/.test(source)
  ) return 'parlay'
  // UK system bets — treat as parlay (multiple selections, multiple bets)
  if (/\b(lucky\s*15|lucky\s*31|lucky\s*63|patent|heinz|super\s*heinz|goliath|canadian|yankee|trixie)\b/.test(source)) return 'parlay'
  return 'single'
}

function detectTotalOdds(text: string): string | null {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  for (let i = 0; i < lines.length; i++) {
    const lowered = lines[i].toLowerCase()
    if (!/(total odds|parlay odds|combined odds|total payout odds|overall odds|accumulator odds|acca odds)/.test(lowered)) continue
    // Odds may be on the same line or the next line
    const candidates = [lines[i], lines[i + 1]].filter(Boolean)
    for (const c of candidates) {
      const match = c.match(/([+-]\d{2,6}|\d{1,4}\/\d{1,4}|\d+\.\d{1,2})/)
      if (match) return match[1]
    }
  }
  return null
}

const PAYOUT_LABEL_RE = /potential payout|total payout|estimated payout|to win|potential winnings|potential return|max payout|total return|win amount|payout amount|you could win|profit|returns|winnings/

function detectPotentialPayout(text: string): number | null {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  for (let i = 0; i < lines.length; i++) {
    const lowered = lines[i].toLowerCase()
    if (!PAYOUT_LABEL_RE.test(lowered)) continue
    // Amount may be on the same line or the very next line
    const candidates = [lines[i], lines[i + 1]].filter(Boolean)
    for (const c of candidates) {
      const match = c.match(/[$£€]?\s*([0-9]{1,6}(?:[.,][0-9]{1,2})?)/)
      if (!match) continue
      const parsed = Number.parseFloat(match[1].replace(',', '.'))
      if (Number.isFinite(parsed) && parsed > 0) return parsed
    }
  }
  return null
}

const WAGER_LABEL_RE = /wager|stake|risk|bet amount|amount wagered|total stake|to risk|total bet|your stake|to pay|entry fee|entry|buy.?in/

function detectWager(text: string): number | null {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  for (let i = 0; i < lines.length; i++) {
    const lowered = lines[i].toLowerCase()
    if (!WAGER_LABEL_RE.test(lowered)) continue
    // Amount may be on the same line or the very next line
    const candidates = [lines[i], lines[i + 1]].filter(Boolean)
    for (const c of candidates) {
      const match = c.match(/[$£€]?\s*([0-9]{1,6}(?:[.,][0-9]{1,2})?)/)
      if (!match) continue
      const parsed = Number.parseFloat(match[1].replace(',', '.'))
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function getOddsFromText(text: string, format: OddsFormat): string | null {
  // EVENS / EVS (UK even money) — check before fractional since "1/1" may not appear
  if (/\b(evens?|evs|even money)\b/i.test(text)) return '+100'

  if (format === 'fractional') {
    const fractional = text.match(/\b\d+(?:\.\d+)?\/\d+\b/g)
    if (fractional?.length) return fractional[fractional.length - 1]
  }

  // Signed American odds take priority
  const american = text.match(/[+-]\d{2,4}/g)
  if (american?.length) return american[american.length - 1]

  if (format === 'decimal') {
    // Match decimal odds with 1-2 decimal places (e.g. 2.5, 1.80, 2.50)
    const decimal = text.match(/\b([1-9]\d*\.\d{1,2})\b/g)
    if (decimal?.length) return decimal[decimal.length - 1]
  }

  // Unsigned American odds: 3-4 digit integers (100–9999)
  if (format === 'american') {
    const unsigned = text.match(/\b(\d{3,4})\b/g)
    if (unsigned?.length) {
      const validOdds = unsigned.filter((n) => {
        const num = parseInt(n, 10)
        return num >= 100 && num <= 9999
      })
      if (validOdds.length) return `+${validOdds[validOdds.length - 1]}`
    }
  }

  if (format === 'none') return 'N/A'
  return null
}

const DECIMAL_ODDS_SPORTSBOOKS = new Set([
  'Bet365', 'Sky Bet', 'William Hill', 'Betfair', 'Ladbrokes',
  'Coral', 'Betway', 'Unibet', '888Sport', 'Betfred', 'Bwin',
  'BoyleSports', 'BetVictor',
])

function getOddsFormat(text: string, sportsbook: string): OddsFormat {
  if (sportsbook === 'PrizePicks') return 'none'
  // Bet Builder format has no per-leg odds — only a slip-level total
  if (sportsbook === 'PaddyPower' && /bet builder/i.test(text)) return 'none'
  if (sportsbook === 'PaddyPower') return 'fractional'
  if (/\b\d+(?:\.\d+)?\/\d+\b/.test(text)) return 'fractional'
  if (DECIMAL_ODDS_SPORTSBOOKS.has(sportsbook) || /\b[1-9]\d*\.\d{2}\b/.test(text)) return 'decimal'
  return 'american'
}

function getOverUnderAndTarget(text: string): { overUnder?: LegOverUnder; target?: number } {
  const ouMatch = text.match(/\b(over|under)\b[^0-9]{0,5}(\d+(?:\.\d+)?)/i)
  if (ouMatch) {
    return { overUnder: ouMatch[1].toLowerCase() as LegOverUnder, target: Number.parseFloat(ouMatch[2]) }
  }
  const shortMatch = text.match(/\b(o|u)\s*(\d+(?:\.\d+)?)/i)
  if (shortMatch) {
    return { overUnder: shortMatch[1].toLowerCase() === 'u' ? 'under' : 'over', target: Number.parseFloat(shortMatch[2]) }
  }

  const moreLessMatch = text.match(/\b(more|less)\b[^0-9]{0,5}(\d+(?:\.\d+)?)/i)
  if (moreLessMatch) {
    return { overUnder: moreLessMatch[1].toLowerCase() === 'less' ? 'under' : 'over', target: Number.parseFloat(moreLessMatch[2]) }
  }

  const orMoreMatch = text.match(/\b(\d+(?:\.\d+)?)\s+or\s+more\b/i)
  if (orMoreMatch) {
    const threshold = Number.parseFloat(orMoreMatch[1])
    if (Number.isFinite(threshold)) return { overUnder: 'over', target: Math.max(0, threshold - 0.5) }
  }

  const orLessMatch = text.match(/\b(\d+(?:\.\d+)?)\s+or\s+less\b/i)
  if (orLessMatch) {
    const threshold = Number.parseFloat(orLessMatch[1])
    if (Number.isFinite(threshold)) return { overUnder: 'under', target: Math.max(0, threshold + 0.5) }
  }
  return {}
}

function detectTeamSideFromText(text: string, match?: Match): MatchTeamSide | undefined {
  const lowered = text.toLowerCase()

  // Explicit directional phrases — no match object needed
  if (/\b(home win|home team to win|home side to win|home moneyline)\b/.test(lowered)) return 'home'
  if (/\b(away win|away team to win|away side to win|away moneyline)\b/.test(lowered)) return 'away'

  if (match) {
    const normalized = normalizeName(text)
    const homeTokens = [match.homeName, match.homeCode].map(normalizeName).filter(Boolean)
    const awayTokens = [match.awayName, match.awayCode].map(normalizeName).filter(Boolean)
    if (homeTokens.some((token) => normalized.includes(token))) return 'home'
    if (awayTokens.some((token) => normalized.includes(token))) return 'away'
  }

  // Generic "Home" / "Away" fallback (betting slips rarely use these words otherwise)
  if (/\bhome\b/.test(lowered)) return 'home'
  if (/\baway\b/.test(lowered)) return 'away'

  return undefined
}

function detectOutcome(text: string): string | undefined {
  const lowered = text.toLowerCase()
  // HT/FT combined outcome — must come before standalone 'draw'
  const htft = text.match(/\b(home|away|draw)\s*\/\s*(home|away|draw)\b/i)
  if (htft) {
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
    return `${cap(htft[1])}/${cap(htft[2])}`
  }
  if (/\bdraw\b/.test(lowered)) return 'Draw'
  if (/\byes\b/.test(lowered)) return 'Yes'
  if (/\bno\b/.test(lowered)) return 'No'
  if (/\b(home win|home team to win|home moneyline)\b/.test(lowered)) return 'Home Win'
  if (/\b(away win|away team to win|away moneyline)\b/.test(lowered)) return 'Away Win'
  return undefined
}

function detectAction(text: string, options?: SlipParserOptions): Action {
  const lowered = text.toLowerCase()
  const contains = (key: string) => MARKET_SYNONYMS[key]?.some((phrase) => lowered.includes(phrase)) ?? false
  // Most-specific checks first to avoid false matches on broad terms
  if (contains('half_time_full_time')) return 'half_time_full_time'
  if (contains('win_either_half')) return 'win_either_half'
  if (contains('asian_handicap')) return 'asian_handicap'
  if (contains('european_handicap')) return 'european_handicap'
  if (contains('correct_score')) return 'correct_score'
  if (contains('winning_margin')) return 'winning_margin'
  if (contains('booking_points')) return 'booking_points'
  if (contains('multi_goals')) return 'multi_goals'
  if (contains('both_teams_to_score')) return 'both_teams_to_score'
  if (contains('team_to_score_first')) return 'team_to_score_first'
  if (contains('team_clean_sheet')) return 'team_clean_sheet'
  if (contains('team_score_in_both_halves')) return 'team_score_in_both_halves'
  if (contains('team_highest_scoring_half')) return 'team_highest_scoring_half'
  if (contains('total_corners') || /\b(over|under)\s+\d+(?:\.\d+)?\s+corners?\b/i.test(lowered)) return 'total_corners'
  if (contains('total_cards') || /\b(over|under)\s+\d+(?:\.\d+)?\s+(cards?|bookings?)\b/i.test(lowered)) return 'total_cards'
  // Catch "Over 1.5 Goals" / "Over/Under 1.5 Goals" patterns not covered by synonyms
  if (contains('total_goals') || /\b(over|under)\s+\d+(?:\.\d+)?\s+goals?\b/i.test(lowered)) return 'total_goals'
  if (contains('team_total_goals')) return 'team_total_goals'
  if (contains('draw_no_bet')) return 'draw_no_bet'
  if (contains('double_chance')) return 'double_chance'
  if (contains('match_result')) return 'match_result'
  if (contains('offsides')) return 'offsides'
  if (contains('interceptions')) return 'interceptions'
  if (contains('key_passes')) return 'key_passes'
  if (contains('dribbles')) return 'dribbles'
  if (contains('shots_on_goal')) return 'shots_on_goal'
  if (contains('shots')) return 'shots'
  if (contains('saves')) return 'saves'
  if (contains('score_or_assist')) return 'score_or_assist'
  if (contains('first_scorer')) return 'first_scorer'
  if (contains('last_scorer')) return 'last_scorer'
  if (contains('goals')) return 'goals'
  if (contains('assists')) return 'assists'
  if (contains('cards')) return 'cards'
  if (contains('fouls_committed')) return 'fouls_committed'
  if (contains('fouls_drawn')) return 'fouls_drawn'
  if (contains('tackles')) return 'tackles'
  if (contains('clearances')) return 'clearances'
  if (contains('passes')) return 'passes'
  // NBA markets — combined props first (most specific), then singles
  if (contains('pra')) return 'pra'
  if (contains('steals_blocks')) return 'steals_blocks'
  if (contains('points_rebounds')) return 'points_rebounds'
  if (contains('points_assists')) return 'points_assists'
  if (contains('rebounds_assists')) return 'rebounds_assists'
  // NBA milestones
  if (contains('double_double')) return 'double_double'
  if (contains('triple_double')) return 'triple_double'
  if (contains('first_basket')) return 'first_basket'
  // NBA game markets
  if (contains('point_spread')) return 'point_spread'
  if (contains('total_points') || /\b(over|under)\s+\d+(?:\.\d+)?\s+total\s+points?\b/i.test(lowered)) return 'total_points'
  if (contains('match_winner')) return 'match_winner'
  if (contains('team_total_points')) return 'team_total_points'
  // NBA player singles
  if (contains('threes')) return 'threes'
  if (contains('rebounds')) return 'rebounds'
  if (contains('blocks')) return 'blocks'
  if (contains('steals')) return 'steals'
  if (contains('turnovers')) return 'turnovers'
  if (contains('points')) return 'points'
  return 'custom'
}

function isPlayerPhrase(text: string): boolean {
  return /\bplayer\b/i.test(text) || /\bmore\b/i.test(text) || /\bless\b/i.test(text)
}

// Stat/market words that signal the player name has ended
const PLAYER_STAT_KEYWORDS = /\b(over|under|more|less|player|shots?|goals?|goalscorer|assists?|saves?|cards?|fouls?|tackles?|clearances?|passes?|anytime|scorer|to score|hat.trick|brace|pts|points|reb|rebounds|3pm|threes|blocks?|blk|steals?|stl|turnovers?)\b/i

// Words that can start a team/game line but never a player name
const NON_NAME_LINE = /^(both|total|match|home|away|team|teams|draw|all|the|over|under|more|less|correct|first team|last team)\s/i

// Capitalised words that end a player name and begin the market portion
const NAME_STOP_WORDS = /^(Over|Under|More|Less|Total|Match|Home|Away|Team|Teams|Draw|Both|To|The|First|Last|Anytime|Score|Player|Shots|Goals|Assists|Cards|Fouls|Saves|Tackles|Passes|Clearances|Points|Rebounds|Threes|Blocks|Steals|Turnovers)\b/

function extractUnknownPlayerName(line: string): string | null {
  if (NON_NAME_LINE.test(line)) return null

  // "Name – Player …" or "Name Player …"
  const withPlayerWord = line.match(/^([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3})\s*[-–]?\s*Player\b/)
  if (withPlayerWord?.[1]) return withPlayerWord[1].trim()

  // "Name – Market keyword" (e.g. "M. Salah – Anytime Scorer")
  // Requires whitespace on both sides so it never splits a hyphenated name like "Calvert-Lewin"
  const dashMarket = line.match(/^([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3})\s+[-–]\s+(?=\S)/)
  if (dashMarket?.[1] && PLAYER_STAT_KEYWORDS.test(line.slice(dashMarket[0].length))) {
    return dashMarket[1].trim()
  }

  // "Firstname Lastname Over/Under …" — stop before any capitalised market word
  // Negative lookahead prevents capturing "Over", "Under", etc. as name parts
  const statLine = line.match(
    /^([A-Z][A-Za-z'.-]+(?:\s+(?!Over\b|Under\b|More\b|Less\b|Total\b|Match\b|Home\b|Away\b|Team\b|Draw\b|Both\b|To\b|The\b|Anytime\b|Score\b|First\b|Last\b)[A-Z][A-Za-z'.-]+){1,3})\s+/
  )
  if (statLine?.[1] && !NAME_STOP_WORDS.test(statLine[1]) && PLAYER_STAT_KEYWORDS.test(line.slice(statLine[0].length))) {
    return statLine[1].trim()
  }

  return null
}

function findPlayerInLine(line: string, match?: Match): MatchPlayer | null {
  const players = match?.players ?? []
  let best: MatchPlayer | null = null
  let bestLength = 0
  for (const player of players) {
    for (const name of [player.name, ...(player.aliases ?? [])]) {
      if (!name) continue
      const regex = new RegExp(`\\b${toWordBoundaryPattern(name)}\\b`, 'i')
      if (!regex.test(line)) continue
      if (name.length > bestLength) {
        best = player
        bestLength = name.length
      }
    }
  }
  return best
}

function buildContextualLegLines(lines: string[], match?: Match): string[] {
  const contextual: string[] = []
  let previousPlayerName: string | null = null
  let previousTeamLine: string | null = null

  const looksLikeNameLine = (value: string) => {
    if (/\b(player|over|under|more|less|corners?|goals?|cards?|fouls?|saves?|odds|score)\b/i.test(value)) return false
    return /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3}$/.test(value.trim())
  }

  // Returns true if the line is purely a team name with no market words
  const isStandaloneTeamLine = (value: string): boolean => {
    if (!match) return false
    if (/\b(match result|moneyline|to win|goals?|corners?|shots?|assists?|cards?|fouls?|saves?|over|under|btts|both teams)\b/i.test(value)) return false
    const normalized = normalizeName(value)
    const tokens = [match.homeName, match.homeCode, match.awayName, match.awayCode].map(normalizeName).filter(Boolean)
    return tokens.some((t) => normalized === t || (t.length > 3 && normalized.includes(t)))
  }

  const isTeamMarketLine = (value: string) =>
    /\b(match result|moneyline|to win|win|result|ft result|full time|1x2|draw no bet|double chance)\b/i.test(value)

  const clearContext = () => {
    previousPlayerName = null
    previousTeamLine = null
  }

  for (const line of lines) {
    const player = findPlayerInLine(line, match)
    if (player) {
      previousTeamLine = null
      // Single-line format (e.g. PP Bet Builder "Haaland - Player To Score"):
      // player name and market are on the same line separated by " - ".
      // Two-line format (e.g. DraftKings): player name alone, market on next line.
      const isSingleLine =
        / [-–] /.test(line) ||
        /\b(over|under|more|less|\d+(?:\.\d+)?\s+or\s+more)\b/i.test(line)
      if (isSingleLine) {
        contextual.push(line)
        previousPlayerName = null
      } else {
        previousPlayerName = player.name
      }
      continue
    }

    if (looksLikeNameLine(line)) {
      previousPlayerName = line.trim()
      continue
    }

    if (isStandaloneTeamLine(line)) {
      previousTeamLine = line.trim()
      continue
    }

    if (previousPlayerName && /\b(shots?|goals?|assists?|fouls?|cards?|saves?|shots on target|on target)\b/i.test(line)) {
      contextual.push(`${previousPlayerName} ${line}`)
      clearContext()
      continue
    }

    // Combine team name context with following market line
    if (previousTeamLine && isTeamMarketLine(line)) {
      contextual.push(`${previousTeamLine} ${line}`)
      clearContext()
      continue
    }

    contextual.push(line)
    if (/\b(stake|total|returns|bet builder|lineup)\b/i.test(line)) {
      clearContext()
    }
  }

  return contextual
}

// Bare alphanumeric reference codes (8-20 chars, no spaces) — receipt/bet IDs
const REFERENCE_CODE_RE = /^[A-Z0-9]{8,20}$/

function extractLegLines(text: string): string[] {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  return lines.filter((line) => {
    const lowered = line.toLowerCase()
    if (SPORTSBOOK_FILTERS.commonNoise.some((noise) => lowered.includes(noise))) return false
    if (REFERENCE_CODE_RE.test(line.trim())) return false
    // Pure fractional odds line with no surrounding context = slip-level total odds (e.g. "22.66/1")
    if (/^\d+(?:\.\d+)?\/\d+$/.test(line.trim())) return false
    // Match times like "14:30", "3:45 PM", "90:00"
    if (/^\d{1,2}:\d{2}(?::\d{2})?(\s*(am|pm))?$/i.test(line.trim())) return false
    if (/(potential payout|total payout|estimated payout|total odds|stake|wager|risk)/.test(lowered)) {
      return Boolean(line.match(/[+-]\d{2,4}/))
    }
    return true
  })
}

function confidenceFromScore(score: number): ParseConfidence {
  if (score >= 4) return 'high'
  if (score >= 2) return 'medium'
  return 'low'
}

function parseLegFromLine(
  line: string,
  match: Match | undefined,
  options: SlipParserOptions | undefined,
  oddsFormat: OddsFormat
): ParseLegResult {
  const odds = getOddsFromText(line, oddsFormat)
  const action = detectAction(line, options)
  const ouResult = getOverUnderAndTarget(line)
  let overUnder = ouResult.overUnder
  let target = ouResult.target
  // For yes/no player props (e.g. "Player To Score", "Player Shown a Card"),
  // infer over 0.5 so tracking can evaluate the leg correctly
  if (!overUnder && !Number.isFinite(target)) {
    const yesNoActions: Action[] = ['goals', 'first_scorer', 'last_scorer', 'score_or_assist', 'assists', 'cards']
    if (yesNoActions.includes(action)) {
      overUnder = 'over'
      target = 0.5
    }
  }
  const player = findPlayerInLine(line, match)
  const teamSide = player?.teamSide ?? detectTeamSideFromText(line, match)
  const outcome = detectOutcome(line)

  let score = 0
  if (odds && odds !== 'N/A') score += 1
  if (action !== 'custom') score += 1
  if (player || teamSide || isGameAction(action)) score += 1
  if (overUnder && Number.isFinite(target)) score += 1
  if (oddsFormat === 'none') score += 1

  const confidence = confidenceFromScore(score)
  const trimmed = compactText(line.replace(/[+-]\d{2,4}\b/g, ''))
  const parsedText = trimmed.slice(0, 60) || line.slice(0, 60)

  if (player) {
    const market = toTrackableMarket(action) ?? 'custom'
    const leg: Leg = {
      text: parsedText,
      odds: odds ?? (oddsFormat === 'fractional' ? '1/1' : '+100'),
      status: 'pending',
      pickType: 'player',
      teamSide: player.teamSide,
      teamName: player.teamName,
      teamCode: player.teamCode,
      source: 'ocr',
      locked: confidence === 'high',
      action,
      overUnder,
      target,
      parseConfidence: confidence,
      customMarket: action === 'custom' ? trimmed : undefined,
      needsReview: !(
        (odds || oddsFormat === 'none') &&
        overUnder &&
        Number.isFinite(target) &&
        market !== 'custom'
      ) || (market === 'double_double' && !player.name),
      reviewReason: !((odds || oddsFormat === 'none') && overUnder && Number.isFinite(target))
        ? 'Missing odds or target line for player prop.'
        : market === 'double_double' && !player.name
          ? 'Double double must be tied to a specific player.'
          : market === 'custom'
            ? 'Unknown player market wording.'
            : null,
      tracking: {
        playerId: player.id,
        playerName: player.name,
        market,
        customMarket: market === 'custom' ? trimmed : undefined,
        overUnder,
        target: target ?? 0,
        teamSide: player.teamSide,
        teamName: player.teamName,
        teamCode: player.teamCode,
        current: null,
        fixtureId: match?.fixtureId ?? null,
        hit: false,
      },
    }

    return {
      leg,
      diagnostic: {
        line,
        reason: leg.needsReview ? leg.reviewReason ?? 'Needs manual review.' : 'Parsed player prop.',
        confidence,
        parsed: true,
      },
    }
  }

  const unknownPlayerName = !player ? extractUnknownPlayerName(line) : null
  const preferPlayer = (!player && isPlayerPhrase(line) && !teamSide) || Boolean(unknownPlayerName)
  const pickType = player || preferPlayer
    ? 'player'
    : isGameAction(action)
      ? 'game'
      : isTeamAction(action)
        ? 'team'
        : teamSide
          ? 'team'
          : 'game'
  const needsTeam = pickType === 'team'
  const hasTeam = !needsTeam || Boolean(teamSide)
  const hasMarket = action !== 'custom'
  const hasOdds = oddsFormat === 'none' ? true : Boolean(odds)
  const hasTotals = ['total_goals', 'total_cards', 'total_corners', 'team_total_goals'].includes(action)
  const hasRequiredTarget = !hasTotals || Boolean(overUnder && Number.isFinite(target))
  const unresolved = !hasTeam || !hasMarket || !hasOdds || !hasRequiredTarget

  if (!hasMarket && !hasOdds && !teamSide) {
    return {
      leg: null,
      diagnostic: { line, reason: 'No recognizable market or odds token.', confidence: 'low', parsed: false },
    }
  }
  // In no-odds formats (PP Bet Builder, PrizePicks), hasOdds is always true so the check above
  // never fires. Require at least a market signal to avoid noise lines becoming custom legs.
  if (oddsFormat === 'none' && !hasMarket && !teamSide) {
    return {
      leg: null,
      diagnostic: { line, reason: 'No recognizable market or odds token.', confidence: 'low', parsed: false },
    }
  }

  const leg: Leg = {
    text: parsedText,
    odds: odds ?? (oddsFormat === 'fractional' ? '1/1' : oddsFormat === 'none' ? 'N/A' : '+100'),
    status: 'pending',
    pickType,
    teamSide: pickType === 'team' ? teamSide : undefined,
    teamName: pickType === 'team'
      ? (teamSide === 'home' ? match?.homeName : teamSide === 'away' ? match?.awayName : undefined)
      : undefined,
    teamCode: pickType === 'team'
      ? (teamSide === 'home' ? match?.homeCode : teamSide === 'away' ? match?.awayCode : undefined)
      : undefined,
    source: 'ocr',
    locked: !unresolved && confidence === 'high',
    action,
    overUnder,
    target,
    outcome,
    parseConfidence: confidence,
    needsReview: unresolved || confidence !== 'high',
    reviewReason: !hasTeam
      ? 'Team side could not be mapped to this match.'
      : !hasMarket
        ? 'Unknown market wording.'
        : !hasOdds
          ? 'Odds missing from line.'
          : !hasRequiredTarget
            ? 'Missing over/under target for total market.'
            : confidence !== 'high'
              ? 'Low parse confidence.'
              : null,
    customMarket: action === 'custom' ? trimmed : undefined,
    tracking: null,
  }

  if (pickType === 'player' && unknownPlayerName) {
    const market = toTrackableMarket(action) ?? 'custom'
    leg.teamSide = undefined
    leg.teamName = undefined
    leg.teamCode = undefined
    leg.needsReview = true
    leg.reviewReason = 'Player was not found on the selected match roster.'
    leg.locked = false
    leg.tracking = {
      playerId: null,
      playerName: unknownPlayerName,
      market,
      customMarket: market === 'custom' ? trimmed : undefined,
      overUnder,
      target: target ?? 0,
      teamSide: undefined,
      teamName: undefined,
      teamCode: undefined,
      current: null,
      fixtureId: match?.fixtureId ?? null,
      hit: false,
    }
  }

  return {
    leg,
    diagnostic: {
      line,
      reason: leg.needsReview ? leg.reviewReason ?? 'Needs manual review.' : 'Parsed leg.',
      confidence,
      parsed: true,
    },
  }
}

const CONFIDENCE_RANK: Record<string, number> = { high: 3, medium: 2, low: 1 }

function dedupeLegs(legs: Leg[]): Leg[] {
  const seen = new Set<string>()
  let matchResultSeen = false
  const deduped: Leg[] = []

  for (const leg of legs) {
    if (leg.action === 'match_result') {
      if (matchResultSeen) continue
      matchResultSeen = true
    }
    // Normalize text to catch casing/whitespace variants of the same leg
    const key = `${leg.text.toLowerCase().trim()}|${leg.action}|${leg.target ?? ''}|${leg.overUnder ?? ''}|${leg.pickType}`
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(leg)
  }

  // Secondary pass: dedupe by semantic identity, keeping the highest-confidence leg
  const semantic = new Map<string, number>() // key → index in result
  const result: Leg[] = []
  for (const leg of deduped) {
    const player = (leg.tracking?.playerName ?? '').toLowerCase().trim()
    // For game-level legs (no player), ignore action in the key so that
    // "Under 216.5 points" and "Over/under 216.5 (including overtime)" collapse
    const sKey = player
      ? `player|${player}|${leg.action}|${leg.target ?? ''}|${leg.overUnder ?? ''}`
      : `game|${leg.target ?? ''}|${leg.overUnder ?? ''}|${leg.pickType}`
    const existingIdx = semantic.get(sKey)
    if (existingIdx !== undefined) {
      const existing = result[existingIdx]
      if ((CONFIDENCE_RANK[leg.parseConfidence ?? 'low'] ?? 0) > (CONFIDENCE_RANK[existing.parseConfidence ?? 'low'] ?? 0)) {
        result[existingIdx] = leg
      }
      continue
    }
    semantic.set(sKey, result.length)
    result.push(leg)
  }

  return result
}

export function analyzeOcrTextQuality(
  ocrText: string,
  options?: SlipParserOptions
): { ok: boolean; reason: string; unmatchedLines: string[]; confidence: ParseConfidence } {
  const lines = ocrText.split('\n').map(compactText).filter(Boolean)
  const sportsbook = options?.sportsbookHint ?? detectSportsbook(ocrText)
  const oddsFormat = getOddsFormat(ocrText, sportsbook)
  const oddsLineCount = lines.filter(
    (line) =>
      /[+-]\d{2,4}/.test(line) ||
      /\b\d+(?:\.\d+)?\/\d+\b/.test(line) ||
      /\b[1-9]\d*\.\d{2}\b/.test(line) ||
      /\b(evens?|evs)\b/i.test(line)
  ).length
  const wordCount = lines.join(' ').split(/\s+/).filter(Boolean).length
  const hasMarketTokens = /(bet builder|both teams to score|corners|goals|shots|assists|cards|fouls|match odds|lineup|player)/i
    .test(ocrText)
  if (lines.length < 1 || wordCount < 5) {
    return { ok: false, reason: 'OCR output is too short to parse a slip.', unmatchedLines: lines, confidence: 'low' }
  }
  if (!hasMarketTokens && oddsLineCount < 1) {
    return { ok: false, reason: 'OCR text did not include recognizable betting markets.', unmatchedLines: lines.slice(0, 12), confidence: 'low' }
  }
  if (oddsFormat !== 'none' && oddsLineCount < 1 && !/prizepicks/i.test(sportsbook)) {
    return { ok: false, reason: 'No odds tokens were detected in OCR text.', unmatchedLines: lines.slice(0, 12), confidence: 'low' }
  }
  const confidence: ParseConfidence = oddsLineCount >= 2 || /prizepicks|paddypower/i.test(sportsbook) ? 'medium' : 'low'
  return { ok: true, reason: 'OCR text looks parseable.', unmatchedLines: [], confidence }
}

export function parseSlipFromOcrText(ocrText: string, match?: Match, options?: SlipParserOptions): ParsedSlipPayload {
  const sportsbook = options?.sportsbookHint ?? detectSportsbook(ocrText)
  const oddsFormat = getOddsFormat(ocrText, sportsbook)
  const legLines = buildContextualLegLines(extractLegLines(ocrText), match)
  const parsedResults = legLines.map((line) => parseLegFromLine(line, match, options, oddsFormat))
  const legs = dedupeLegs(parsedResults.map((entry) => entry.leg).filter((leg): leg is Leg => Boolean(leg)))
  const legDiagnostics = parsedResults.map((entry) => entry.diagnostic)
  const unmatchedLines = legDiagnostics.filter((entry) => !entry.parsed).map((entry) => entry.line)

  const high = legDiagnostics.filter((entry) => entry.confidence === 'high').length
  const medium = legDiagnostics.filter((entry) => entry.confidence === 'medium').length
  const confidence: ParseConfidence = high >= Math.max(1, medium) ? 'high' : medium > 0 ? 'medium' : 'low'

  return {
    sportsbook,
    betType: detectBetType(ocrText),
    wager: detectWager(ocrText),
    legs,
    totalOdds: detectTotalOdds(ocrText),
    potentialPayout: detectPotentialPayout(ocrText),
    diagnostics: {
      reason: legs.length > 0 ? 'Parsed slip with OCR-space deterministic parser.' : 'No candidate leg lines passed parser checks.',
      confidence,
      ocrPreview: ocrText.slice(0, 800),
      unmatchedLines: unmatchedLines.slice(0, 15),
      legDiagnostics,
      parsedLineCount: legs.length,
    },
  }
}
