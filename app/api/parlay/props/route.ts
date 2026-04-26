import { fetchParlayProps } from '@/lib/parlay'

const DEFAULT_MARKETS = [
  'player_goals',
  'player_shots_on_goal',
  'player_assists',
  'player_cards',
].join(',')

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sportKey = searchParams.get('sportKey') ?? 'soccer_epl'

  try {
    const props = await fetchParlayProps({
      sportKey,
      markets: searchParams.get('markets') ?? DEFAULT_MARKETS,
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
