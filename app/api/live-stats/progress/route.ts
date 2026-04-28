import { fetchSportradarSummary, getPlayerMatchStats, findPlayerMatchStats, getStatValue } from '@/lib/sportradar'
import type { TrackableMarket } from '@/types'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const fixtureId = searchParams.get('fixtureId')
  const player = searchParams.get('player')
  const market = searchParams.get('market') as TrackableMarket | null
  const target = Number(searchParams.get('target'))
  const homeName = searchParams.get('homeName') ?? ''
  const homeCode = searchParams.get('homeCode') ?? ''
  const awayName = searchParams.get('awayName') ?? ''
  const awayCode = searchParams.get('awayCode') ?? ''

  if (!fixtureId || !player || !market || !Number.isFinite(target)) {
    return Response.json(
      { error: 'fixtureId, player, market, and target are required' },
      { status: 400 }
    )
  }

  try {
    const summary = await fetchSportradarSummary(fixtureId)
    if (!summary) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const players = getPlayerMatchStats(summary, homeName, homeCode, awayName, awayCode)
    const match = findPlayerMatchStats(players, player)

    if (!match) {
      return Response.json({ error: 'Player not found for fixture' }, { status: 404 })
    }

    const current = getStatValue(match, market)
    if (current == null) {
      return Response.json({ error: 'Stat market not available for player' }, { status: 404 })
    }

    return Response.json({
      fixtureId,
      player: { name: match.name, id: match.id },
      team: { name: match.teamName, side: match.teamSide },
      market,
      current,
      target,
      hit: current >= target,
      progress: `${current}/${target}`,
    })
  } catch (err) {
    console.error('sportradar progress error:', err)
    return Response.json({ error: 'Failed to load player stat progress' }, { status: 500 })
  }
}
