import type { PricedOutcome } from '@/types'
import {
  fetchOddsApiEventMarkets,
  getSportKeyForCompetition,
  normalizeOddsTeamName,
  type ParlayOddsEvent,
} from '@/lib/parlay'

function price(p?: number): string {
  if (p == null) return ''
  return p > 0 ? `+${p}` : String(p)
}

function pickBookmakerMarket(event: ParlayOddsEvent, key: string) {
  const books = event.bookmakers ?? []
  const ordered = [
    books.find(b => b.key === 'pinnacle'),
    books.find(b => b.key === 'draftkings'),
    ...books,
  ]
  for (const book of ordered) {
    const market = book?.markets.find(m => m.key === key)
    if (market) return market
  }
  return undefined
}

/**
 * Extended priced outcomes (BTTS, Draw No Bet, Team Totals) for one fixture,
 * fetched lazily when the prediction builder opens — these markets cost odds-API
 * credits per event, so they never ride in the bulk /api/games sweep.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const competition = searchParams.get('competition') ?? ''
  const gameId = searchParams.get('gameId') ?? ''
  const homeName = searchParams.get('homeName') ?? ''
  const awayName = searchParams.get('awayName') ?? ''
  const homeCode = searchParams.get('homeCode') ?? ''
  const awayCode = searchParams.get('awayCode') ?? ''
  const sportKey = getSportKeyForCompetition(competition)
  if (!sportKey || !homeName || !awayName) return Response.json({ outcomes: [] })

  const isBasketball = !sportKey.startsWith('soccer_')
  const event = await fetchOddsApiEventMarkets(sportKey, homeName, awayName)
  if (!event) return Response.json({ outcomes: [] })

  const out: PricedOutcome[] = []

  if (!isBasketball) {
    const btts = pickBookmakerMarket(event, 'btts')
    const bttsYes = btts?.outcomes.find(o => o.name.toLowerCase() === 'yes')
    const bttsNo = btts?.outcomes.find(o => o.name.toLowerCase() === 'no')
    if (bttsYes) out.push({ id: `${gameId}:btts:yes`, action: 'both_teams_to_score', label: 'Both Teams To Score', odds: price(bttsYes.price), outcome: 'yes' })
    if (bttsNo) out.push({ id: `${gameId}:btts:no`, action: 'both_teams_to_score', label: 'BTTS — No', odds: price(bttsNo.price), outcome: 'no' })

    const dnb = pickBookmakerMarket(event, 'draw_no_bet')
    const dnbHome = dnb?.outcomes.find(o => normalizeOddsTeamName(o.name) === normalizeOddsTeamName(event.home_team))
    const dnbAway = dnb?.outcomes.find(o => normalizeOddsTeamName(o.name) === normalizeOddsTeamName(event.away_team))
    if (dnbHome) out.push({ id: `${gameId}:dnb:home`, action: 'draw_no_bet', label: `${homeCode || homeName} (Draw No Bet)`, odds: price(dnbHome.price), teamSide: 'home', teamName: homeName, teamCode: homeCode })
    if (dnbAway) out.push({ id: `${gameId}:dnb:away`, action: 'draw_no_bet', label: `${awayCode || awayName} (Draw No Bet)`, odds: price(dnbAway.price), teamSide: 'away', teamName: awayName, teamCode: awayCode })
  }

  const teamTotals = pickBookmakerMarket(event, 'team_totals')
  if (teamTotals) {
    const action = isBasketball ? 'team_total_points' : 'team_total_goals'
    const unit = isBasketball ? 'pts' : 'goals'
    for (const o of teamTotals.outcomes) {
      const raw = o as { name: string; price: number; point?: number; description?: string }
      const teamName = raw.description ?? ''
      const side = normalizeOddsTeamName(teamName) === normalizeOddsTeamName(event.home_team)
        ? 'home' as const
        : normalizeOddsTeamName(teamName) === normalizeOddsTeamName(event.away_team)
          ? 'away' as const
          : null
      const ou = raw.name.toLowerCase()
      if (!side || raw.point == null || (ou !== 'over' && ou !== 'under')) continue
      const code = side === 'home' ? (homeCode || homeName) : (awayCode || awayName)
      out.push({
        id: `${gameId}:tt:${side}:${ou}`,
        action,
        label: `${code} ${ou === 'over' ? 'Over' : 'Under'} ${raw.point} ${unit}`,
        odds: price(raw.price),
        teamSide: side,
        teamName: side === 'home' ? homeName : awayName,
        teamCode: code,
        overUnder: ou,
        target: raw.point,
      })
    }
  }

  return Response.json({ outcomes: out.filter(o => o.odds) })
}
