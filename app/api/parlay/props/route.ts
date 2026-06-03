import { fetchParlayProps } from '@/lib/parlay'

const SOCCER_MARKETS = 'player_goals,player_shots_on_goal,player_assists,player_cards'
const BASKETBALL_MARKETS = 'player_points,player_rebounds,player_assists,player_threes'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sportKey = searchParams.get('sportKey') ?? 'soccer_epl'
  const defaultMarkets = sportKey.startsWith('basketball_') ? BASKETBALL_MARKETS : SOCCER_MARKETS

  try {
    const props = await fetchParlayProps({
      sportKey,
      markets: searchParams.get('markets') ?? defaultMarkets,
      eventId: searchParams.get('eventId') ?? undefined,
      player: searchParams.get('player') ?? undefined,
      bookmakers: searchParams.get('bookmakers') ?? undefined,
      limit: Number(searchParams.get('limit') ?? 100),
    })

    return Response.json({ props })
  } catch (err) {
    console.error('parlay props error:', err)
    return Response.json({ error: 'Failed to load Parlay props' }, { status: 500 })
  }
}
