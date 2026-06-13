import {
  fetchEspnSoccerSummary,
  parseEspnSoccerMatchPatch,
  parseEspnSoccerPlayers,
  parseEspnSoccerRoster,
} from '@/lib/espnSoccer'

interface RouteContext {
  params: Promise<{ gameId: string }>
}

// Free ESPN-backed live stats for World Cup (and any ESPN soccer league).
// The gameId is the ESPN event id (same one used by /api/games). No api key.
// Returns the same { matchPatch, players, roster } shape the client already
// consumes from the paid /api/live-stats/fixture/[fixtureId] route.
export async function GET(request: Request, context: RouteContext) {
  const { gameId } = await context.params
  if (!gameId) return Response.json({ error: 'Missing game ID' }, { status: 400 })

  try {
    const league = new URL(request.url).searchParams.get('league') ?? 'fifa.world'
    const summary = await fetchEspnSoccerSummary(gameId, league)
    if (!summary) return Response.json({ error: 'Event not found' }, { status: 404 })

    const matchPatch = parseEspnSoccerMatchPatch(summary)
    const players = parseEspnSoccerPlayers(summary)
    const roster = parseEspnSoccerRoster(summary)

    return Response.json({ matchPatch, players, roster })
  } catch (err) {
    console.error('ESPN world-cup live-stats error:', err)
    return Response.json({ error: 'Failed to load World Cup live stats' }, { status: 500 })
  }
}
