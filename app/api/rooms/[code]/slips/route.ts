import { createAuthenticatedClient } from '@/lib/supabase/authenticated'
import type { Leg } from '@/types'

interface Props {
  params: Promise<{ code: string }>
}

export async function POST(request: Request, { params }: Props) {
  try {
    const { code } = await params
    const { memberId, wager, notes, sportsbook, legs } = (await request.json()) as {
      memberId?: string
      wager?: number
      notes?: string
      sportsbook?: string | null
      legs?: Leg[]
    }

    if (typeof wager !== 'number' || !Array.isArray(legs)) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const { error: authError, supabase, user } = await createAuthenticatedClient(request)
    if (authError || !supabase || !user) {
      return Response.json({ error: authError ?? 'Unauthorized' }, { status: 401 })
    }

    const cleanedCode = code.replace(/\D/g, '').slice(0, 6)
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', cleanedCode)
      .single()

    if (roomError || !room) {
      return Response.json({ error: 'Room not found' }, { status: 404 })
    }

    let memberQuery = supabase
      .from('members')
      .select('*')
      .eq('room_id', room.id)
      .eq('user_id', user.id)

    memberQuery = memberId ? memberQuery.eq('id', memberId) : memberQuery.eq('is_host', false)

    let { data: member, error: memberError } = await memberQuery
      .limit(1)
      .maybeSingle()

    if (!memberId && !member && !memberError) {
      const fallback = await supabase
        .from('members')
        .select('*')
        .eq('room_id', room.id)
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle()

      member = fallback.data
      memberError = fallback.error
    }

    if (memberError || !member) {
      return Response.json({ error: 'Member not found' }, { status: 404 })
    }

    const { data: saved, error: saveError } = await supabase
      .from('slips')
      .upsert(
        {
          room_id: room.id,
          member_id: member.id,
          wager,
          notes: notes ?? '',
          sportsbook: sportsbook ?? null,
          legs,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'room_id,member_id' }
      )
      .select('*')
      .single()

    if (saveError || !saved) {
      return Response.json({ error: 'Failed to save slip' }, { status: 500 })
    }

    return Response.json({ slip: saved })
  } catch (err) {
    console.error('rooms/[code]/slips error:', err)
    return Response.json({ error: 'Failed to save slip' }, { status: 500 })
  }
}
