import {
  fetchFixtureSummary,
  getPlayerMatchStats,
  getMatchStats,
  getRosterFromLineups,
  getRosterFromSummary,
  getRosterFromTeamSquads,
  getCurrentScore,
  extractHalfTimeScore,
  extractFirstScoringSide,
  getElapsedMinutes,
  isFinalState,
  isNotStartedState,
} from '@/lib/sportmonks'
import { getFallbackMatchPlayers } from '@/lib/rosters/fallbackSoccerRosters'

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
    const homeProviderId = searchParams.get('homeProviderId') ?? ''
    const awayProviderId = searchParams.get('awayProviderId') ?? ''

    const fixture = await fetchFixtureSummary(fixtureId)
    if (!fixture) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const stateStr = fixture.state?.state ?? 'NS'
    const final = isFinalState(stateStr)
    const notStarted = isNotStartedState(stateStr)
    const elapsed = getElapsedMinutes(fixture)
    const matchTime = final ? -1 : (elapsed ?? (notStarted ? 0 : 1))

    const score = getCurrentScore(fixture)
    const halfTime = extractHalfTimeScore(fixture)
    const firstScoringSide = extractFirstScoringSide(fixture)

    const matchPatch = {
      time: matchTime,
      homeScore: score.home,
      halfTimeHomeScore: halfTime.home,
      awayScore: score.away,
      halfTimeAwayScore: halfTime.away,
      firstScoringSide,
      stats: getMatchStats(fixture),
    }

    const players =
      homeName && homeCode && awayName && awayCode
        ? getPlayerMatchStats(fixture, homeName, homeCode, awayName, awayCode)
        : []

    const rosterFromLineups =
      homeName && homeCode && awayName && awayCode
        ? getRosterFromLineups(fixture, homeName, homeCode, awayName, awayCode)
        : null

    const rosterFromSummary =
      homeName && homeCode && awayName && awayCode
        ? getRosterFromSummary(fixture, homeName, homeCode, awayName, awayCode)
        : null

    const rosterFromLineupOrSummary =
      rosterFromLineups?.rosterStatus === 'ready' ? rosterFromLineups : rosterFromSummary

    let roster = rosterFromLineupOrSummary
    if ((!roster || roster.rosterStatus !== 'ready') && homeName && homeCode && awayName && awayCode) {
      // Try live squad from Sportmonks team profiles
      if (homeProviderId && awayProviderId) {
        const squadRoster = await getRosterFromTeamSquads(
          homeProviderId, awayProviderId, homeName, homeCode, awayName, awayCode
        )
        if (squadRoster.rosterStatus === 'ready') {
          roster = squadRoster
        }
      }

      // Last resort: static fallback
      if (!roster || roster.rosterStatus !== 'ready') {
        const fallbackPlayers = getFallbackMatchPlayers({ homeName, homeCode, awayName, awayCode })
        if (fallbackPlayers.length > 0) {
          roster = {
            players: fallbackPlayers,
            rosterStatus: 'ready',
            rosterError: 'Using squad list — official lineup not yet confirmed.',
          }
        }
      }
    }

    return Response.json({ matchPatch, players, roster })
  } catch (err) {
    console.error('sportmonks fixture stats error:', err)
    return Response.json({ error: 'Failed to load fixture stats' }, { status: 500 })
  }
}
