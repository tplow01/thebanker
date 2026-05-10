import Anthropic from '@anthropic-ai/sdk'
import type { Leg, Match, MatchPlayer } from '@/types'
import type { ParsedSlipPayload } from './parser'

const ALL_ACTIONS = [
  'shots', 'shots_on_goal', 'saves', 'goals', 'assists', 'cards',
  'fouls_committed', 'fouls_drawn', 'both_teams_to_score', 'total_goals',
  'total_corners', 'total_cards', 'draw_no_bet', 'double_chance',
  'match_result', 'team_total_goals', 'correct_score', 'asian_handicap',
  'european_handicap', 'half_time_full_time', 'win_either_half',
  'team_to_score_first', 'winning_margin', 'multi_goals', 'booking_points',
  'team_clean_sheet', 'team_score_in_both_halves', 'team_highest_scoring_half',
  'first_scorer', 'last_scorer', 'score_or_assist', 'passes', 'tackles',
  'clearances', 'custom',
] as const

const SYSTEM_PROMPT = `You are a betslip extraction specialist. You read screenshots of sports betting slips from apps like DraftKings, FanDuel, Paddy Power, Sky Bet, Bet365, and extract structured data.

CRITICAL RULES:
- Extract ONLY legs that are clearly visible in the image. Never invent or guess legs.
- Mark parseConfidence 'low' if text is blurry, cut off, or ambiguous.
- For 'action', choose the closest match from the exact list below. Use 'custom' ONLY if nothing fits.

VALID ACTIONS:
shots, shots_on_goal, saves, goals, assists, cards, fouls_committed, fouls_drawn,
both_teams_to_score, total_goals, total_corners, total_cards, draw_no_bet, double_chance,
match_result, team_total_goals, correct_score, asian_handicap, european_handicap,
half_time_full_time, win_either_half, team_to_score_first, winning_margin, multi_goals,
booking_points, team_clean_sheet, team_score_in_both_halves, team_highest_scoring_half,
first_scorer, last_scorer, score_or_assist, passes, tackles, clearances, custom

ACTION GUIDE (common cases):
- match_result → 1X2, To Win, Moneyline, Full Time Result, Match Odds, "[TeamName] - Match Odds"
- goals → Anytime Goalscorer, Player To Score, To Score A Goal, Scorer
- first_scorer → First Goalscorer, First Scorer, To Score First, Opening Scorer
- shots → Total Shots, Player Shots, Shots Attempted
- shots_on_goal → Shots On Target, SOT, On Target, "Player Shots on Target N or More"
- both_teams_to_score → BTTS, Both Teams To Score, G/G
- total_goals → Total Goals Over/Under, Match Goals, Goal Line
- total_corners → Total Corners, Corners Over/Under, "Over N Corners", "Corners Over/Under N"
- team_clean_sheet → Clean Sheet, Win To Nil, Keep A Clean Sheet
- correct_score → Correct Score, Exact Score, Scoreline
- half_time_full_time → HT/FT, Half Time Full Time
- asian_handicap → Asian Handicap, Asian Line, Asian H/Cap
- cards → To Be Carded, Yellow Cards, Bookings, To Be Booked, "Player Shown a Card", "Shown a Card"
- assists → To Assist, Player Assists
- saves → Goalkeeper Saves, GK Saves
- score_or_assist → To Score Or Assist, Goal Or Assist

PADDY POWER / BET BUILDER FORMAT — CRITICAL:
Paddy Power Bet Builder legs use the format "[Name] - [Market]". The name is a TEAM name if the market is
"Match Odds", "Clean Sheet", "To Score First", "Win Either Half", or other team/match markets.
The name is a PLAYER name if the market is a player stat (goals, shots, cards, assists, etc.).
EXAMPLE: "Barcelona - Match Odds" → action=match_result, pickType=team (NOT a player prop).
EXAMPLE: "Ferran Torres - Player Shots on Target 2 or More" → action=shots_on_goal, pickType=player, playerName="Ferran Torres", overUnder=over, target=2.
EXAMPLE: "Fermin Lopez - Player Shown a Card" → action=cards, pickType=player, playerName="Fermin Lopez".

ODDS FORMAT:
- american: includes sign, e.g. +150 or -110
- fractional: fraction with slash, e.g. 3/1 or 11/4
- decimal: decimal number ≥ 1.01, e.g. 2.50 or 1.83
- none: no odds shown (e.g. PrizePicks DFS style)

PRIZEPICKS FORMAT — CRITICAL:
PrizePicks is a DFS pick'em app. Always set sportsbook="PrizePicks", oddsFormat="none", betType="parlay".
Each player pick card shows three lines:
  1. Player full name (may include accented characters, e.g. "Fermín López")
  2. Team code • Position • #Jersey (e.g. "BAR • Midfielder • #28")
  3. A stat badge: [icon] [↑ or ↓] [line value] [stat label] (e.g. "↑ 0.5 Goals")
The ↑ (up arrow) means More = overUnder:"over". The ↓ (down arrow) means Less = overUnder:"under".
All picks are player props: pickType="player", odds="" (empty string).
Stat label → action:
  Goals → goals | SOT → shots_on_goal | Fouls → fouls_committed
  Goalie Saves → saves | Passes Attempted → passes | Assists → assists
  Shots → shots | Tackles → tackles | Clearances → clearances
For text field: format as "{Player Name} – {Over/Under} {target} {stat label}" — do NOT include team code, position, or jersey number.
EXAMPLES from a real slip:
  Card: "Antonio Rüdiger / BAR • Defender • #22 / ↑ 1.5 Fouls" → text="Antonio Rüdiger – Over 1.5 Fouls", playerName="Antonio Rüdiger", action=fouls_committed, overUnder=over, target=1.5, odds=""
  Card: "Fermín López / BAR • Midfielder • #28 / ↑ 0.5 Goals" → text="Fermín López – Over 0.5 Goals", playerName="Fermín López", action=goals, overUnder=over, target=0.5, odds=""
  Card: "Thibaut Courtois / BAR • Goalkeeper • #13 / ↑ 2.5 Goalie Saves" → text="Thibaut Courtois – Over 2.5 Goalie Saves", playerName="Thibaut Courtois", action=saves, overUnder=over, target=2.5, odds=""
  Card: "Trent Alexander-Arnold / BAR • Defender • #12 / ↑ 44.5 Passes Attempted" → text="Trent Alexander-Arnold – Over 44.5 Passes Attempted", playerName="Trent Alexander-Arnold", action=passes, overUnder=over, target=44.5, odds=""
The wager is shown in the header as "$X to pay $Y" — extract X as the wager.

FOR PLAYER PROPS: set pickType='player', include playerName as shown.
FOR TEAM BETS: set pickType='team', set teamSide='home' or 'away' if determinable from match context.
FOR GAME-LEVEL BETS (BTTS, total goals, correct score, corners, etc.): set pickType='game'.`

const EXTRACT_BETSLIP_TOOL: Anthropic.Tool = {
  name: 'extract_betslip',
  description: 'Extract all structured bet leg data from the betslip screenshot.',
  input_schema: {
    type: 'object',
    properties: {
      sportsbook: {
        type: 'string',
        description: 'Name of the sportsbook (e.g. DraftKings, Paddy Power, Bet365). Empty string if unclear.',
      },
      betType: {
        type: 'string',
        enum: ['parlay', 'single', 'teaser', 'round robin', 'unknown'],
        description: 'Type of bet. Use "parlay" for multi-leg accumulator / SGP / Bet Builder.',
      },
      wager: {
        type: ['number', 'null'],
        description: 'Stake amount as a number (e.g. 10.00), or null if not visible.',
      },
      oddsFormat: {
        type: 'string',
        enum: ['american', 'fractional', 'decimal', 'none'],
        description: 'Format used for odds throughout the slip.',
      },
      legs: {
        type: 'array',
        description: 'One entry per visible bet leg.',
        items: {
          type: 'object',
          required: ['text', 'odds', 'action', 'pickType', 'parseConfidence'],
          properties: {
            text: {
              type: 'string',
              description: 'The raw bet description exactly as shown (e.g. "Mohamed Salah - Anytime Goalscorer").',
            },
            odds: {
              type: 'string',
              description: 'Raw odds string as shown (e.g. "+150", "3/1", "2.50"). Empty string if none.',
            },
            action: {
              type: 'string',
              enum: ALL_ACTIONS as unknown as string[],
              description: 'Market type. Must be one of the valid actions listed.',
            },
            pickType: {
              type: 'string',
              enum: ['player', 'team', 'game'],
            },
            playerName: {
              type: ['string', 'null'],
              description: 'Full player name for player props. Null otherwise.',
            },
            teamSide: {
              type: ['string', 'null'],
              enum: ['home', 'away', null],
              description: 'Home or away if determinable from context, else null.',
            },
            overUnder: {
              type: ['string', 'null'],
              enum: ['over', 'under', null],
              description: '"over" or "under" for line bets, null otherwise.',
            },
            target: {
              type: ['number', 'null'],
              description: 'Numeric line value (e.g. 2.5 for "Over 2.5 shots"). Null if not applicable.',
            },
            outcome: {
              type: ['string', 'null'],
              description: 'For yes/no markets (BTTS Yes/No) or HT/FT outcomes. Null otherwise.',
            },
            parseConfidence: {
              type: 'string',
              enum: ['high', 'medium', 'low'],
              description: '"high" if clearly readable, "medium" if somewhat ambiguous, "low" if guessed.',
            },
          },
        },
      },
    },
    required: ['sportsbook', 'betType', 'oddsFormat', 'legs'],
  },
}

interface ClaudeExtractedSlip {
  sportsbook: string
  betType: 'parlay' | 'single' | 'teaser' | 'round robin' | 'unknown'
  wager?: number | null
  oddsFormat: 'american' | 'fractional' | 'decimal' | 'none'
  legs: Array<{
    text: string
    odds: string
    action: string
    pickType: 'player' | 'team' | 'game'
    playerName?: string | null
    teamSide?: 'home' | 'away' | null
    overUnder?: 'over' | 'under' | null
    target?: number | null
    outcome?: string | null
    parseConfidence: 'high' | 'medium' | 'low'
  }>
}

import type { TrackableMarket } from '@/types'

function toTrackableMarket(action: string): TrackableMarket {
  switch (action) {
    case 'shots': return 'shots'
    case 'shots_on_goal': return 'shots_on_goal'
    case 'saves': return 'saves'
    case 'goals': case 'first_scorer': case 'last_scorer': return 'goals'
    case 'assists': case 'score_or_assist': return 'assists'
    case 'cards': return 'cards'
    case 'fouls_committed': return 'fouls_committed'
    case 'fouls_drawn': return 'fouls_drawn'
    case 'passes': return 'passes'
    case 'tackles': return 'tackles'
    default: return 'custom'
  }
}

const YES_NO_PLAYER_ACTIONS = new Set(['goals', 'first_scorer', 'last_scorer', 'score_or_assist', 'assists', 'cards'])

function normalizePlayerName(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

function findPlayerByName(name: string | null | undefined, match: Match | undefined): MatchPlayer | null {
  if (!name || !match?.players?.length) return null
  const needle = normalizePlayerName(name)
  return match.players.find(p => {
    const haystack = normalizePlayerName(p.name)
    return haystack.includes(needle) || needle.includes(haystack)
  }) ?? null
}

function mapToLeg(raw: ClaudeExtractedSlip['legs'][number], match: Match | undefined): Leg {
  const player = raw.pickType === 'player' ? findPlayerByName(raw.playerName, match) : null

  // For yes/no player props (no explicit over/under line), infer over 0.5 so tracking can resolve them
  let overUnder = raw.overUnder ?? undefined
  let target = raw.target ?? undefined
  if (raw.pickType === 'player' && !overUnder && target == null && YES_NO_PLAYER_ACTIONS.has(raw.action)) {
    overUnder = 'over'
    target = 0.5
  }

  const leg: Leg = {
    text: raw.text,
    odds: raw.odds || 'N/A',
    status: 'pending',
    source: 'ocr',
    action: raw.action,
    pickType: raw.pickType,
    parseConfidence: raw.parseConfidence,
    overUnder,
    target,
    outcome: raw.outcome ?? undefined,
    needsReview: raw.parseConfidence === 'low',
    reviewReason: raw.parseConfidence === 'low' ? 'Low confidence parse — please verify' : null,
  }

  if (raw.pickType === 'player') {
    if (player) {
      leg.teamSide = player.teamSide
      leg.teamName = player.teamName
      leg.teamCode = player.teamCode
    } else if (raw.playerName) {
      leg.needsReview = true
      leg.reviewReason = `Player "${raw.playerName}" not found in roster`
    }

    if (raw.playerName) {
      const market = toTrackableMarket(raw.action)
      leg.tracking = {
        playerId: player?.id ?? null,
        playerName: raw.playerName,
        market,
        customMarket: market === 'custom' ? raw.text : undefined,
        overUnder,
        target: target ?? 0,
        teamSide: player?.teamSide,
        teamName: player?.teamName,
        teamCode: player?.teamCode,
        current: null,
        fixtureId: match?.fixtureId ?? null,
        hit: false,
      }
    }
  } else if (raw.pickType === 'team') {
    const side = raw.teamSide ?? undefined
    if (side) {
      const team = side === 'home'
        ? { name: match?.homeName, code: match?.homeCode }
        : { name: match?.awayName, code: match?.awayCode }
      leg.teamSide = side
      leg.teamName = team.name
      leg.teamCode = team.code
    }
  }

  return leg
}

export async function parseSlipWithClaude(
  base64: string,
  mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
  match: Match | undefined,
  model: 'claude-sonnet-4-6' | 'claude-haiku-4-5-20251001',
  timeoutMs: number,
): Promise<ParsedSlipPayload & { ocrProvider: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY')

  const anthropic = new Anthropic({ apiKey })

  const matchContext = match
    ? `Match: ${match.homeName} vs ${match.awayName}`
    : null

  const response = await anthropic.messages.create(
    {
      model,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: [EXTRACT_BETSLIP_TOOL],
      tool_choice: { type: 'tool', name: 'extract_betslip' },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64 },
            },
            {
              type: 'text',
              text: matchContext
                ? `Extract all visible bet legs. ${matchContext}.`
                : 'Extract all visible bet legs from this betslip screenshot.',
            },
          ],
        },
      ],
    },
    { timeout: timeoutMs },
  )

  const toolUse = response.content.find(b => b.type === 'tool_use')
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error('Claude did not return a tool_use block')
  }

  const extracted = toolUse.input as ClaudeExtractedSlip

  if (!Array.isArray(extracted.legs) || extracted.legs.length === 0) {
    throw new Error('Claude extracted no legs from this image')
  }

  const legs = extracted.legs.map(raw => mapToLeg(raw, match))
  const lockedAt = new Date().toISOString()

  return {
    sportsbook: extracted.sportsbook || 'Unknown',
    betType: extracted.betType === 'unknown' ? 'parlay' : extracted.betType,
    wager: extracted.wager ?? null,
    legs: legs.map(leg => ({ ...leg, lockedAt })),
    totalOdds: null,
    potentialPayout: null,
    ocrProvider: model === 'claude-sonnet-4-6' ? 'claude-sonnet' : 'claude-haiku',
    diagnostics: {
      reason: 'Parsed via Claude Vision',
      confidence: legs.some(l => l.parseConfidence === 'low')
        ? 'medium'
        : legs.every(l => l.parseConfidence === 'high') ? 'high' : 'medium',
      unmatchedLines: [],
      legDiagnostics: [],
      parsedLineCount: legs.length,
    },
  }
}
