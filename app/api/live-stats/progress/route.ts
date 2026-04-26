import {
  fetchFixturePlayers,
  findPlayerStats,
  getPlayerStatValue,
} from '@/lib/apiFootball'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const fixtureId = Number(searchParams.get('fixtureId'))
  const player = searchParams.get('player')
  const market = searchParams.get('market')
  const target = Number(searchParams.get('target'))

  if (!Number.isFinite(fixtureId) || !player || !market || !Number.isFinite(target)) {
    return Response.json(
      { error: 'fixtureId, player, market, and target are required' },
      { status: 400 }
    )
  }

  try {
    const players = await fetchFixturePlayers(fixtureId)
    const match = findPlayerStats(players, player)

    if (!match) {
      return Response.json({ error: 'Player not found for fixture' }, { status: 404 })
    }

    const current = getPlayerStatValue(match.player.statistics[0], market)
    if (current == null) {
      return Response.json({ error: 'Stat market not available for player' }, { status: 404 })
    }

    return Response.json({
      fixtureId,
      player: match.player.player,
      team: match.team,
      market,
      current,
      target,
      hit: current >= target,
      progress: `${current}/${target}`,
    })
  } catch (err) {
    console.error('api-football progress error:', err)
    return Response.json({ error: 'Failed to load player stat progress' }, { status: 500 })
  }
}
