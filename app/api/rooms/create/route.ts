import { generateCode } from '@/lib/helpers'
import { fetchMatchRoster, resolveFixtureForMatch } from '@/lib/apiFootball'
import { getFallbackMatchPlayers } from '@/lib/rosters/fallbackSoccerRosters'
import { createAuthenticatedClient } from '@/lib/supabase/authenticated'
import { randomUUID } from 'crypto'
import type { MatchPlayer, RosterStatus } from '@/types'

interface GamePayload {
  competition: string
  fixtureId?: number | null
  homeProviderId?: number | null
  awayProviderId?: number | null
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
    const { game, name, roomName } = (await request.json()) as {
      game?: GamePayload
      name?: string
      roomName?: string
    }

    if (!game || !roomName?.trim()) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const { error: authError, supabase, user } = await createAuthenticatedClient(request)
    if (authError || !supabase || !user) {
      return Response.json({ error: authError ?? 'Unauthorized' }, { status: 401 })
    }

    let fixtureId = game.fixtureId ?? null
    let homeProviderId = game.homeProviderId ?? null
    let awayProviderId = game.awayProviderId ?? null
    let players = game.players ?? []
    let rosterStatus: RosterStatus = game.rosterStatus ?? (players.length > 0 ? 'ready' : 'pending')
    let rosterError = game.rosterError ?? null

    if (!fixtureId) {
      try {
        const fixture = await resolveFixtureForMatch({
          competition: game.competition,
          startDate: game.startDate,
          live: game.live,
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

    if (fixtureId && players.length === 0) {
      const roster = await fetchMatchRoster({
        fixtureId,
        homeName: game.homeName,
        homeCode: game.homeCode,
        awayName: game.awayName,
        awayCode: game.awayCode,
        homeProviderId,
        awayProviderId,
      })

      players = roster.players
      rosterStatus = roster.rosterStatus
      rosterError = roster.rosterError ?? null
    }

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

    const match = {
      competition: game.competition,
      provider: 'api-football',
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

    // Pre-generate the room ID so we can insert the member before reading the
    // room — the room SELECT RLS requires membership, so the order matters.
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

      // Fetch the member row separately — SELECT RLS requires membership,
      // which now passes since the INSERT above committed first.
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

      // User is now a member so the SELECT RLS policy passes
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
