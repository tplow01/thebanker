import { createAuthenticatedClient } from '@/lib/supabase/authenticated'

export async function POST(request: Request) {
  try {
    const { code, name } = (await request.json()) as {
      code?: string
      name?: string
    }

    if (!code) {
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

    const { error: memberError } = await supabase
      .from('members')
      .insert({
        room_id: room.id,
        name: (name || 'You').trim() || 'You',
        is_host: false,
        user_id: user.id,
      })

    if (memberError) {
      console.error('join member insert error:', JSON.stringify(memberError))
      const isDuplicateUser = memberError?.code === '23505'
      return Response.json(
        {
          error: isDuplicateUser
            ? 'Database still has the old one-player-per-user constraint. Run the latest Supabase schema migration, then try again.'
            : `Failed to join room: ${memberError?.message ?? 'Unknown database error'}`,
        },
        { status: 500 }
      )
    }

    // Fetch after the insert commits: member SELECT RLS depends on the caller
    // already being a room member.
    const { data: joinedMember, error: memberFetchError } = await supabase
      .from('members')
      .select('*')
      .eq('room_id', room.id)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (memberFetchError || !joinedMember) {
      console.error('join member fetch error:', JSON.stringify(memberFetchError))
      return Response.json(
        { error: `Failed to join room: ${memberFetchError?.message ?? 'Could not load member'}` },
        { status: 500 }
      )
    }

    const [{ data: members }, { data: slips }] = await Promise.all([
      supabase.from('members').select('*').eq('room_id', room.id).order('created_at', { ascending: true }),
      supabase.from('slips').select('*').eq('room_id', room.id),
    ])

    return Response.json({ room, members: members ?? [], slips: slips ?? [], me: joinedMember })
  } catch (err) {
    console.error('rooms/join error:', err)
    return Response.json({ error: 'Failed to join room' }, { status: 500 })
  }
}
