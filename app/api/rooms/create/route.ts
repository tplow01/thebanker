import { generateCode } from '@/lib/helpers'
import {
  resolveFixtureForMatch,
  fetchFixtureLineups,
  getRosterFromLineups,
  fetchFixtureSummary,
  getRosterFromSummary,
  getRosterFromTeamSquads,
} from '@/lib/sportmonks'
import { getFallbackMatchPlayers } from '@/lib/rosters/fallbackSoccerRosters'
import { createAuthenticatedClient } from '@/lib/supabase/authenticated'
import { randomUUID } from 'crypto'
import type { MatchPlayer, RosterStatus } from '@/types'
import { isRegistrySport } from '@/lib/sports/registry'

interface GamePayload {
  id: string
  sport: string
  competition: string
  provider?: string | null
  fixtureId?: string | null
  homeProviderId?: string | null
  awayProviderId?: string | null
  startDate?: string
  homeCode: string
  homeName: string
  awayCode: string
  awayName: string
  live: boolean
  homeScore: number
  awayScore: number
  stats: [string, string][]
  players?: MatchPlayer[]
  rosterStatus?: RosterStatus
  rosterError?: string | null
}

export async function POST(request: Request) {
  try {
    const { game: singleGame, games: gameList, name, roomName } = (await request.json()) as {
      game?: GamePayload
      games?: GamePayload[]
      name?: string
      roomName?: string
    }

    // Multi-game create: games[0] is the anchor (it gets the full roster
    // pipeline below); the rest are tracked as-is, exactly like games that
    // join a room via a member's slip.
    const game = gameList?.[0] ?? singleGame
    const extraGames = gameList?.slice(1) ?? []

    if (!game || !roomName?.trim()) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const { error: authError, supabase, user } = await createAuthenticatedClient(request)
    if (authError || !supabase || !user) {
      return Response.json({ error: authError ?? 'Unauthorized' }, { status: 401 })
    }

    const isBasketball = game.sport === 'basketball'
    // ESPN-native soccer (e.g. World Cup): the ESPN event id is the fixture id and
    // lineups/stats come free from /api/live-stats/world-cup — no paid provider.
    const isEspnSoccer = !isBasketball && game.provider === 'espn'

    let fixtureId = isBasketball ? game.id : (game.fixtureId ?? null)
    let homeProviderId = game.homeProviderId ?? null
    let awayProviderId = game.awayProviderId ?? null
    let players = game.players ?? []
    let rosterStatus: RosterStatus = isBasketball ? 'unavailable' : (game.rosterStatus ?? (players.length > 0 ? 'ready' : 'pending'))
    let rosterError: string | null = isBasketball ? null : (game.rosterError ?? null)

    if (!isBasketball && !isEspnSoccer) {
      // Resolve fixture ID if not already set (fallback for any edge cases)
      if (!fixtureId) {
        try {
          const fixture = await resolveFixtureForMatch({
            startDate: game.startDate,
            homeName: game.homeName,
            awayName: game.awayName,
          })

          if (fixture) {
            fixtureId = fixture.fixtureId
            homeProviderId = fixture.homeProviderId
            awayProviderId = fixture.awayProviderId
            rosterStatus = 'pending'
            rosterError = null
          }
        } catch (err) {
          rosterStatus = 'unavailable'
          rosterError = err instanceof Error ? err.message : 'Roster provider unavailable'
        }
      }

      // Fetch squad and lineups in parallel so rooms created before lineup
      // announcement always have players available immediately.
      if (players.length === 0) {
        const [squadRoster, lineupFixture] = await Promise.all([
          homeProviderId && awayProviderId
            ? getRosterFromTeamSquads(homeProviderId, awayProviderId, game.homeName, game.homeCode, game.awayName, game.awayCode)
            : null,
          fixtureId ? fetchFixtureLineups(fixtureId) : null,
        ])

        // Use full squad as baseline
        if (squadRoster && squadRoster.players.length > 0) {
          players = squadRoster.players
          rosterStatus = squadRoster.rosterStatus
          rosterError = squadRoster.rosterError ?? null
        }

        // Override with confirmed lineup if already announced
        if (lineupFixture) {
          const lineupRoster = getRosterFromLineups(lineupFixture, game.homeName, game.homeCode, game.awayName, game.awayCode)
          if (lineupRoster.players.length > 0) {
            players = lineupRoster.players
            rosterStatus = lineupRoster.rosterStatus
            rosterError = lineupRoster.rosterError ?? null
          } else if (players.length === 0) {
            // No lineup yet and no squad — try summary (live/post-match)
            const summaryFixture = await fetchFixtureSummary(fixtureId!)
            if (summaryFixture) {
              const summaryRoster = getRosterFromSummary(summaryFixture, game.homeName, game.homeCode, game.awayName, game.awayCode)
              if (summaryRoster.players.length > 0) {
                players = summaryRoster.players
                rosterStatus = summaryRoster.rosterStatus
                rosterError = summaryRoster.rosterError ?? null
              }
            }
          }
        }
      }

      // Last resort: static fallback squad
      if (players.length === 0) {
        const fallbackPlayers = getFallbackMatchPlayers({
          homeName: game.homeName,
          homeCode: game.homeCode,
          awayName: game.awayName,
          awayCode: game.awayCode,
        })

        if (fallbackPlayers.length > 0) {
          players = fallbackPlayers
          rosterStatus = 'ready'
          rosterError = 'Using fallback squad list while live roster provider is unavailable.'
        }
      }
    }

    const match = {
      sport: game.sport,
      competition: game.competition,
      provider: isRegistrySport(game.sport)
        ? ('espn' as const)
        : isBasketball ? ('api-football' as const) : isEspnSoccer ? ('espn' as const) : ('thestatsapi' as const),
      fixtureId,
      homeProviderId,
      awayProviderId,
      startDate: game.startDate,
      time: game.live ? 1 : 0,
      homeName: game.homeName,
      homeCode: game.homeCode,
      homeScore: game.homeScore,
      awayName: game.awayName,
      awayCode: game.awayCode,
      awayScore: game.awayScore,
      stats: game.stats,
      players,
      rosterStatus,
      rosterError,
    }

    const providerFor = (g: GamePayload) =>
      isRegistrySport(g.sport)
        ? ('espn' as const)
        : g.sport === 'basketball'
          ? ('api-football' as const)
          : g.provider === 'espn' ? ('espn' as const) : ('thestatsapi' as const)

    const extraMatches = extraGames.map(g => ({
      sport: g.sport,
      competition: g.competition,
      provider: providerFor(g),
      fixtureId: g.sport === 'basketball' ? g.id : (g.fixtureId ?? null),
      homeProviderId: g.homeProviderId ?? null,
      awayProviderId: g.awayProviderId ?? null,
      startDate: g.startDate,
      time: g.live ? 1 : 0,
      homeName: g.homeName,
      homeCode: g.homeCode,
      homeScore: g.homeScore,
      awayName: g.awayName,
      awayCode: g.awayCode,
      awayScore: g.awayScore,
      stats: g.stats,
      players: g.players ?? [],
      rosterStatus: (g.rosterStatus ?? 'pending') as RosterStatus,
      rosterError: g.rosterError ?? null,
    }))

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const roomId = randomUUID()
      const code = generateCode()

      const { error: roomError } = await supabase
        .from('rooms')
        .insert({
          id: roomId,
          code,
          name: roomName.trim().slice(0, 48),
          match,
          games: [match, ...extraMatches], // anchor first; more join as members' slips reference them
          host_user_id: user.id,
        })

      if (roomError) {
        console.error('room insert error:', JSON.stringify(roomError))
        if (attempt === 4) {
          return Response.json({ error: `Room insert failed: ${roomError.message} (code: ${roomError.code})` }, { status: 500 })
        }
        continue
      }

      const { error: memberError } = await supabase
        .from('members')
        .insert({
          room_id: roomId,
          name: (name || 'You').trim() || 'You',
          is_host: true,
          user_id: user.id,
        })

      if (memberError) {
        console.error('member insert error:', JSON.stringify(memberError))
        return Response.json({ error: `Member insert failed: ${memberError.message} (code: ${memberError.code})` }, { status: 500 })
      }

      const { data: me, error: meFetchError } = await supabase
        .from('members')
        .select('*')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .single()

      if (meFetchError || !me) {
        console.error('me fetch error:', JSON.stringify(meFetchError))
        return Response.json({ error: `Member fetch failed: ${meFetchError?.message}` }, { status: 500 })
      }

      const { data: newRoom, error: fetchError } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single()

      if (fetchError || !newRoom) {
        console.error('room fetch error:', JSON.stringify(fetchError))
        return Response.json({ error: `Room fetch failed: ${fetchError?.message} (code: ${fetchError?.code})` }, { status: 500 })
      }

      return Response.json({ room: newRoom, members: [me], slips: [], me })
    }

    return Response.json({ error: 'Failed to create room' }, { status: 500 })
  } catch (err) {
    console.error('rooms/create error:', err)
    return Response.json({ error: 'Failed to create room' }, { status: 500 })
  }
}
