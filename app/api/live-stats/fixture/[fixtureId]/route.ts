import {
  fetchSportradarSummary,
  getPlayerMatchStats,
  getMatchStats,
  getRosterFromSummary,
} from '@/lib/sportradar'

interface RouteContext {
  params: Promise<{ fixtureId: string }>
}

function extractHalfTimeScore(summary: unknown): { home: number | null; away: number | null } {
  const status = (summary as { sport_event_status?: { period_scores?: unknown[] } })?.sport_event_status
  const scores = Array.isArray(status?.period_scores) ? status.period_scores : []
  for (const score of scores) {
    const row = score as { number?: number; type?: string; home_score?: number; away_score?: number }
    if (row.number === 1 || String(row.type ?? '').toLowerCase().includes('1st_half')) {
      return {
        home: typeof row.home_score === 'number' ? row.home_score : null,
        away: typeof row.away_score === 'number' ? row.away_score : null,
      }
    }
  }
  return { home: null, away: null }
}

function extractFirstScoringSide(summary: unknown): 'home' | 'away' | null {
  const root = summary as {
    sport_event?: { competitors?: Array<{ id: string; qualifier: 'home' | 'away' }> }
    timeline?: unknown[]
    sport_event_timeline?: { events?: unknown[] }
  }
  const homeId = root.sport_event?.competitors?.find((c) => c.qualifier === 'home')?.id
  const awayId = root.sport_event?.competitors?.find((c) => c.qualifier === 'away')?.id
  const timeline = Array.isArray(root.timeline)
    ? root.timeline
    : Array.isArray(root.sport_event_timeline?.events)
      ? root.sport_event_timeline?.events
      : []

  for (const event of timeline) {
    const row = event as {
      type?: string
      sport_event_status?: string
      competitor?: { id?: string; qualifier?: 'home' | 'away' }
      competitor_id?: string
    }
    const type = String(row.type ?? row.sport_event_status ?? '').toLowerCase()
    if (!type.includes('goal') || type.includes('owngoal')) continue
    const byQualifier = row.competitor?.qualifier
    if (byQualifier === 'home' || byQualifier === 'away') return byQualifier
    const byId = row.competitor?.id ?? row.competitor_id
    if (byId && byId === homeId) return 'home'
    if (byId && byId === awayId) return 'away'
  }
  return null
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
    const halfTime = extractHalfTimeScore(summary)
    const firstScoringSide = extractFirstScoringSide(summary)

    const matchPatch = {
      time: matchTime,
      homeScore: status.home_score,
      halfTimeHomeScore: halfTime.home,
      awayScore: status.away_score,
      halfTimeAwayScore: halfTime.away,
      firstScoringSide,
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
