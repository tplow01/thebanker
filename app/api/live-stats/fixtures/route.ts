import {
  fetchFixturesByDate,
  fetchLiveFixtures,
  getLeagueIdForCompetition,
} from '@/lib/apiFootball'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const competition = searchParams.get('competition') ?? undefined
  const leagueId = competition ? getLeagueIdForCompetition(competition) : undefined
  const date = searchParams.get('date')
  const season = searchParams.get('season')

  try {
    const fixtures = date
      ? await fetchFixturesByDate({
          date,
          leagueId,
          season: season ? Number(season) : undefined,
        })
      : await fetchLiveFixtures(leagueId)

    return Response.json({ fixtures })
  } catch (err) {
    console.error('api-football fixtures error:', err)
    return Response.json({ error: 'Failed to load live soccer fixtures' }, { status: 500 })
  }
}
