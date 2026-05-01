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
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function toWordBoundaryPattern(value: string): string {
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
}

function isGameAction(action: Action): boolean {
  return ['both_teams_to_score', 'total_goals', 'total_corners', 'total_cards'].includes(action)
}

function isTeamAction(action: Action): boolean {
  return ['match_result', 'team_total_goals'].includes(action)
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
      return 'goals'
    case 'assists':
      return 'assists'
    case 'cards':
      return 'cards'
    case 'fouls_committed':
      return 'fouls_committed'
    case 'fouls_drawn':
      return 'fouls_drawn'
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
  if (source.includes('prizepicks')) return 'PrizePicks'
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
    /\b(double|treble|fourfold|fivefold|sixfold|sevenfold|eightfold)\b/.test(source)
  ) return 'parlay'
  return 'single'
}

function detectWager(text: string): number | null {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  for (const line of lines) {
    const lowered = line.toLowerCase()
    if (!/(wager|stake|risk|bet amount|amount wagered|total stake|to risk)/.test(lowered)) continue
    const match = line.match(/[$£€]?\s*([0-9]+(?:[.,][0-9]{1,2})?)/)
    if (!match) continue
    const parsed = Number.parseFloat(match[1].replace(',', '.'))
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function getOddsFromText(text: string, format: OddsFormat): string | null {
  if (format === 'fractional') {
    const fractional = text.match(/\b\d+(?:\.\d+)?\/\d+\b/g)
    if (fractional?.length) return fractional[fractional.length - 1]
  }

  const american = text.match(/[+-]\d{2,4}/g)
  if (american?.length) return american[american.length - 1]

  if (format === 'decimal') {
    // Match decimal odds >= 1.01 with 2 decimal places — avoids .5 targets (1.5, 2.5)
    const decimal = text.match(/\b([1-9]\d*\.\d{2})\b/g)
    if (decimal?.length) return decimal[decimal.length - 1]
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
  if (!match) return undefined
  const normalized = normalizeName(text)
  const homeTokens = [match.homeName, match.homeCode].map(normalizeName).filter(Boolean)
  const awayTokens = [match.awayName, match.awayCode].map(normalizeName).filter(Boolean)
  if (homeTokens.some((token) => normalized.includes(token))) return 'home'
  if (awayTokens.some((token) => normalized.includes(token))) return 'away'
  return undefined
}

function detectOutcome(text: string): string | undefined {
  const lowered = text.toLowerCase()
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
  if (contains('both_teams_to_score')) return 'both_teams_to_score'
  if (contains('total_goals')) return 'total_goals'
  if (contains('total_corners')) return 'total_corners'
  if (contains('total_cards')) return 'total_cards'
  if (contains('team_total_goals')) return 'team_total_goals'
  if (contains('match_result')) return 'match_result'
  if (contains('shots_on_goal')) return 'shots_on_goal'
  if (contains('shots')) return 'shots'
  if (contains('saves')) return 'saves'
  if (contains('goals')) return 'goals'
  if (contains('assists')) return 'assists'
  if (contains('cards')) return 'cards'
  if (contains('fouls_committed')) return 'fouls_committed'
  if (contains('fouls_drawn')) return 'fouls_drawn'
  return 'custom'
}

function isPlayerPhrase(text: string): boolean {
  return /\bplayer\b/i.test(text) || /\bmore\b/i.test(text) || /\bless\b/i.test(text)
}

function extractUnknownPlayerName(line: string): string | null {
  const direct = line.match(/^([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3})\s*[-–]\s*Player\b/)
  if (direct?.[1]) return direct[1].trim()

  const split = line.match(/^([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3})\s+Player\b/)
  if (split?.[1]) return split[1].trim()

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
  const looksLikeNameLine = (value: string) => {
    if (/\b(player|over|under|more|less|corners?|goals?|cards?|fouls?|saves?|odds|score)\b/i.test(value)) return false
    return /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3}$/.test(value.trim())
  }

  for (const line of lines) {
    const player = findPlayerInLine(line, match)
    if (player) {
      previousPlayerName = player.name
      if (/\b(over|under|more|less|\d+(?:\.\d+)?\s+or\s+more)\b/i.test(line)) {
        contextual.push(line)
      }
      continue
    }

    if (looksLikeNameLine(line)) {
      previousPlayerName = line.trim()
      continue
    }

    if (previousPlayerName && /\b(shots?|goals?|assists?|fouls?|cards?|saves?|shots on target|on target)\b/i.test(line)) {
      contextual.push(`${previousPlayerName} ${line}`)
      previousPlayerName = null
      continue
    }

    contextual.push(line)
    if (/\bto win|stake|total|returns|bet builder|lineup\b/i.test(line)) {
      previousPlayerName = null
    }
  }

  return contextual
}

function extractLegLines(text: string): string[] {
  const lines = text.split('\n').map(compactText).filter(Boolean)
  return lines.filter((line) => {
    const lowered = line.toLowerCase()
    if (SPORTSBOOK_FILTERS.commonNoise.some((noise) => lowered.includes(noise))) return false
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
  const { overUnder, target } = getOverUnderAndTarget(line)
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
      ),
      reviewReason: !((odds || oddsFormat === 'none') && overUnder && Number.isFinite(target))
        ? 'Missing odds or target line for player prop.'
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

function dedupeLegs(legs: Leg[]): Leg[] {
  const seen = new Set<string>()
  const deduped: Leg[] = []
  for (const leg of legs) {
    const key = `${normalizeName(leg.text)}|${leg.odds}|${leg.pickType}|${leg.action}|${leg.target ?? ''}|${leg.overUnder ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(leg)
  }
  return deduped
}

export function analyzeOcrTextQuality(
  ocrText: string,
  options?: SlipParserOptions
): { ok: boolean; reason: string; unmatchedLines: string[]; confidence: ParseConfidence } {
  const lines = ocrText.split('\n').map(compactText).filter(Boolean)
  const sportsbook = options?.sportsbookHint ?? detectSportsbook(ocrText)
  const oddsFormat = getOddsFormat(ocrText, sportsbook)
  const oddsLineCount = lines.filter((line) => /[+-]\d{2,4}/.test(line) || /\b\d+(?:\.\d+)?\/\d+\b/.test(line)).length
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
    totalOdds: null,
    potentialPayout: null,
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
