import { fetchFixtureById, fetchFixturePlayers, fetchFixtureStatistics, fetchMatchRoster } from '@/lib/apiFootball'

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
    const [fixture, statistics, players] = await Promise.all([
      fetchFixtureById(id),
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

    const homeStats = statistics[0]?.statistics ?? []
    const awayStats = statistics[1]?.statistics ?? []
    const normalizeType = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
    const readStat = (types: string[]): [string, string] | null => {
      const normalizedTypes = types.map(normalizeType)
      const home = homeStats.find((entry) => normalizedTypes.includes(normalizeType(entry.type)))?.value
      const away = awayStats.find((entry) => normalizedTypes.includes(normalizeType(entry.type)))?.value
      if (home == null && away == null) return null
      return [String(home ?? '—'), String(away ?? '—')]
    }
    const formatPair = (pair: [string, string] | null) => (pair ? `${pair[0]} - ${pair[1]}` : '—')

    const possession = readStat(['Ball Possession'])
    const shotsOnTarget = readStat(['Shots on Goal', 'Shots on Target'])
    const totalShots = readStat(['Total Shots'])
    const corners = readStat(['Corner Kicks'])
    const expectedGoals = readStat(['Expected Goals', 'xG', 'expected_goals'])
    const bigChances = readStat(['Big Chances'])
    const goalkeeperSaves = readStat(['Goalkeeper Saves', 'Saves'])
    const fouls = readStat(['Fouls'])
    const passes = readStat(['Passes Accurate', 'Passes %', 'Passes'])
    const tackles = readStat(['Tackles'])
    const freeKicks = readStat(['Free Kicks'])
    const yellowCards = readStat(['Yellow Cards'])

    const normalizedStats: [string, string][] = [
      ['POSS', formatPair(possession)],
      ['SOT', formatPair(shotsOnTarget)],
      ['SHOTS', formatPair(totalShots)],
      ['CORNERS', formatPair(corners)],
      ['Expected goals (xG)', formatPair(expectedGoals)],
      ['Big chances', formatPair(bigChances)],
      ['Goalkeeper saves', formatPair(goalkeeperSaves)],
      ['Fouls', formatPair(fouls)],
      ['Passes', formatPair(passes)],
      ['Tackles', formatPair(tackles)],
      ['Free kicks', formatPair(freeKicks)],
      ['Yellow cards', formatPair(yellowCards)],
    ]

    const statusShort = fixture?.fixture.status.short ?? ''
    const elapsed = fixture?.fixture.status.elapsed
    const isFinal = ['FT', 'AET', 'PEN'].includes(statusShort)
    const matchTime = isFinal ? -1 : typeof elapsed === 'number' ? elapsed : fixture ? 1 : 0
    const matchPatch = fixture
      ? {
          time: matchTime,
          homeScore: fixture.goals.home ?? 0,
          awayScore: fixture.goals.away ?? 0,
          stats: normalizedStats,
        }
      : null

    return Response.json({ fixtureId: id, fixture, statistics, players, roster, matchPatch })
  } catch (err) {
    console.error('api-football fixture stats error:', err)
    return Response.json({ error: 'Failed to load fixture stats' }, { status: 500 })
  }
}
