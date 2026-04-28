import {
  fetchSportradarSummary,
  getPlayerMatchStats,
  getMatchStats,
  getRosterFromSummary,
} from '@/lib/sportradar'

interface RouteContext {
  params: Promise<{ fixtureId: string }>
}

export async function GET(request: Request, context: RouteContext) {
  const { fixtureId } = await context.params

  if (!fixtureId) {
    return Response.json({ error: 'Missing fixture ID' }, { status: 400 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const homeName = searchParams.get('homeName') ?? ''
    const homeCode = searchParams.get('homeCode') ?? ''
    const awayName = searchParams.get('awayName') ?? ''
    const awayCode = searchParams.get('awayCode') ?? ''

    const summary = await fetchSportradarSummary(fixtureId)
    if (!summary) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const status = summary.sport_event_status
    const isFinal =
      status.status === 'closed' ||
      status.match_status === 'ended' ||
      status.match_status === 'aet' ||
      status.match_status === 'ap'

    const clockStr = status.clock?.played
    const elapsed = clockStr ? parseInt(clockStr.split(':')[0], 10) : null
    const matchTime = isFinal ? -1 : (elapsed ?? 0)

    const matchPatch = {
      time: matchTime,
      homeScore: status.home_score,
      awayScore: status.away_score,
      stats: getMatchStats(summary),
    }

    const players =
      homeName && homeCode && awayName && awayCode
        ? getPlayerMatchStats(summary, homeName, homeCode, awayName, awayCode)
        : []

    const roster =
      homeName && homeCode && awayName && awayCode
        ? getRosterFromSummary(summary, homeName, homeCode, awayName, awayCode)
        : null

    return Response.json({ matchPatch, players, roster })
  } catch (err) {
    console.error('sportradar fixture stats error:', err)
    return Response.json({ error: 'Failed to load fixture stats' }, { status: 500 })
  }
}
