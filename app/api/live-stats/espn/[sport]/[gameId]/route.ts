import { fetchEspnSummary, parseEspnMatchPatch, parseEspnPlayers } from '@/lib/espn'
import { getSportConfig } from '@/lib/sports/registry'

interface RouteContext {
  params: Promise<{ sport: string; gameId: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { sport, gameId } = await context.params
  const cfg = getSportConfig(sport)
  if (!cfg) return Response.json({ error: `Unknown sport: ${sport}` }, { status: 404 })
  if (!gameId) return Response.json({ error: 'Missing game ID' }, { status: 400 })

  try {
    const summary = await fetchEspnSummary(cfg.espnPath, gameId)
    if (!summary) return Response.json({ error: 'ESPN summary unavailable' }, { status: 502 })

    return Response.json({
      matchPatch: parseEspnMatchPatch(summary, cfg),
      players: parseEspnPlayers(summary, cfg),
    })
  } catch (err) {
    console.error(`ESPN live-stats error (${sport}):`, err)
    return Response.json({ error: 'Failed to fetch live stats' }, { status: 502 })
  }
}
