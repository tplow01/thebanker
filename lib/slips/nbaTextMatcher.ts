import type { Leg, TrackableMarket } from '@/types'
import { NBA_PLAYERS_DATA } from './data/nbaPlayersData'
import { LABEL_TO_MARKET, SPORTSBOOK_SIGNATURES } from './nbaMarkets'

interface NbaPlayer {
  name: string
  aliases: string[]
  teamCode: string
}

const NBA_PLAYERS: NbaPlayer[] = NBA_PLAYERS_DATA as unknown as NbaPlayer[]

// Normalise text for matching: lowercase, remove punctuation, collapse spaces
function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim()
}

// Simple edit-distance (Levenshtein) for fuzzy matching
function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length
  if (m === 0) return n
  if (n === 0) return m
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= n; j++) {
      const temp = dp[j]
      dp[j] = a[i - 1] === b[j - 1]
        ? prev
        : 1 + Math.min(prev, dp[j], dp[j - 1])
      prev = temp
    }
  }
  return dp[n]
}

function similarity(a: string, b: string): number {
  const na = norm(a), nb = norm(b)
  if (na === nb) return 1
  if (na.includes(nb) || nb.includes(na)) return 0.95
  const maxLen = Math.max(na.length, nb.length)
  if (maxLen === 0) return 1
  return 1 - editDistance(na, nb) / maxLen
}

interface PlayerMatch {
  player: NbaPlayer
  score: number
  matchedAlias: string
}

function findPlayer(text: string): PlayerMatch | null {
  const normText = norm(text)
  let best: PlayerMatch | null = null

  for (const player of NBA_PLAYERS) {
    const candidates = [player.name, ...player.aliases]
    for (const alias of candidates) {
      const score = similarity(normText, alias)
      if (score > 0.8 && (!best || score > best.score)) {
        best = { player, score, matchedAlias: alias }
      }
    }
  }
  return best
}

function detectSportsbook(lines: string[]): string {
  const fullText = lines.join(' ')
  for (const [book, sigs] of Object.entries(SPORTSBOOK_SIGNATURES)) {
    if (sigs.some(sig => fullText.includes(sig))) return book
  }
  return 'unknown'
}

// Extract over/under direction and line number from text near a market label
function extractLine(text: string): { overUnder: 'over' | 'under' | null; line: number | null } {
  const overMatch = text.match(/\b(?:over|o|more than)\s*(\d+(?:\.\d+)?)/i)
  const underMatch = text.match(/\b(?:under|u|less than)\s*(\d+(?:\.\d+)?)/i)
  if (overMatch) return { overUnder: 'over', line: parseFloat(overMatch[1]) }
  if (underMatch) return { overUnder: 'under', line: parseFloat(underMatch[1]) }
  // Standalone number adjacent to market label (PrizePicks style: "Over 28.5")
  const numMatch = text.match(/(\d+(?:\.\d+)?)/)
  return { overUnder: null, line: numMatch ? parseFloat(numMatch[1]) : null }
}

function findMarket(text: string): string | null {
  const normText = norm(text)
  // Exact lookup first
  if (LABEL_TO_MARKET.has(normText)) return LABEL_TO_MARKET.get(normText)!
  // Substring lookup
  for (const [label, key] of LABEL_TO_MARKET) {
    if (normText.includes(label) || label.includes(normText)) return key
  }
  return null
}

export interface MatchedLeg {
  playerName: string
  teamCode: string
  market: string
  overUnder: 'over' | 'under' | null
  line: number | null
  confidence: 'high' | 'medium' | 'low'
  rawText: string
}

export interface NbaMatchResult {
  sportsbook: string
  legs: MatchedLeg[]
  unmatchedBlocks: string[]
  confidence: 'high' | 'medium' | 'low'
}

// ─── Main entry point ────────────────────────────────────────────────────────

export function matchNbaSlip(ocrText: string): NbaMatchResult | null {
  if (!ocrText || ocrText.trim().length < 20) return null

  const lines = ocrText.split(/\n+/).map(l => l.trim()).filter(Boolean)
  const sportsbook = detectSportsbook(lines)

  // Detect if this looks like an NBA slip at all
  const looksNba = lines.some(l => {
    const n = norm(l)
    return (
      NBA_PLAYERS.some(p => similarity(n, p.name) > 0.75) ||
      Array.from(LABEL_TO_MARKET.keys()).some(label => n.includes(label))
    )
  })
  if (!looksNba) return null

  const legs: MatchedLeg[] = []
  const unmatchedBlocks: string[] = []

  // Sliding window: try to group consecutive lines into (player, market, line) triples
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const playerMatch = findPlayer(line)

    if (playerMatch && playerMatch.score >= 0.85) {
      // Look ahead up to 3 lines for the market and line
      let market: string | null = null
      let lineInfo: { overUnder: 'over' | 'under' | null; line: number | null } = { overUnder: null, line: null }
      let windowEnd = i

      for (let j = i + 1; j <= Math.min(i + 3, lines.length - 1); j++) {
        const candidate = lines[j]
        const m = findMarket(candidate)
        if (m) {
          market = m
          lineInfo = extractLine(candidate)
          if (lineInfo.overUnder === null) {
            // Look one more line for the over/under info
            if (j + 1 < lines.length) {
              const extra = lines[j + 1]
              const extraInfo = extractLine(extra)
              if (extraInfo.overUnder !== null) {
                lineInfo = extraInfo
                windowEnd = j + 1
              } else {
                windowEnd = j
              }
            } else {
              windowEnd = j
            }
          } else {
            windowEnd = j
          }
          break
        }
      }

      if (market) {
        const confidence: 'high' | 'medium' | 'low' =
          playerMatch.score >= 0.95 && lineInfo.line !== null ? 'high'
            : playerMatch.score >= 0.85 ? 'medium'
            : 'low'

        legs.push({
          playerName: playerMatch.player.name,
          teamCode: playerMatch.player.teamCode,
          market,
          overUnder: lineInfo.overUnder,
          line: lineInfo.line,
          confidence,
          rawText: lines.slice(i, windowEnd + 1).join(' '),
        })
        i = windowEnd + 1
      } else {
        unmatchedBlocks.push(line)
        i++
      }
    } else {
      // Check if line contains a market label without a player (combo slips sometimes list market first)
      const market = findMarket(line)
      if (!market) unmatchedBlocks.push(line)
      i++
    }
  }

  if (legs.length === 0) return null

  const allHigh = legs.every(l => l.confidence === 'high')
  const anyLow = legs.some(l => l.confidence === 'low')
  const overallConfidence: 'high' | 'medium' | 'low' = allHigh ? 'high' : anyLow ? 'low' : 'medium'

  return { sportsbook, legs, unmatchedBlocks, confidence: overallConfidence }
}

// Convert NBA matched legs to the Leg type used by the rest of the app
export function nbaLegsToSlipLegs(matched: MatchedLeg[]): Leg[] {
  return matched.map(m => ({
    text: m.rawText,
    odds: '',
    action: m.market as TrackableMarket,
    pickType: 'player' as const,
    status: 'pending' as const,
    needsReview: m.confidence !== 'high',
    parseConfidence: m.confidence,
    tracking: {
      market: m.market as TrackableMarket,
      playerName: m.playerName,
      teamCode: m.teamCode,
      target: m.line ?? 0,
      overUnder: m.overUnder ?? 'over',
      current: null,
      hit: undefined,
    },
  }))
}
