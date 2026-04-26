import { fetchFixturePlayers, fetchFixtureStatistics, fetchMatchRoster } from '@/lib/apiFootball'

interface RouteContext {
  params: Promise<{ fixtureId: string }>
}

export async function GET(request: Request, context: RouteContext) {
  const { fixtureId } = await context.params
  const id = Number(fixtureId)

  if (!Number.isFinite(id)) {
    return Response.json({ error: 'Invalid fixture ID' }, { status: 400 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const [statistics, players] = await Promise.all([
      fetchFixtureStatistics(id),
      fetchFixturePlayers(id),
    ])
    const homeName = searchParams.get('homeName')
    const homeCode = searchParams.get('homeCode')
    const awayName = searchParams.get('awayName')
    const awayCode = searchParams.get('awayCode')
    const homeProviderId = searchParams.get('homeProviderId')
    const awayProviderId = searchParams.get('awayProviderId')
    const roster = homeName && homeCode && awayName && awayCode
      ? await fetchMatchRoster({
          fixtureId: id,
          homeName,
          homeCode,
          awayName,
          awayCode,
          homeProviderId: homeProviderId ? Number(homeProviderId) : null,
          awayProviderId: awayProviderId ? Number(awayProviderId) : null,
        })
      : null

    return Response.json({ fixtureId: id, statistics, players, roster })
  } catch (err) {
    console.error('api-football fixture stats error:', err)
    return Response.json({ error: 'Failed to load fixture stats' }, { status: 500 })
  }
}
