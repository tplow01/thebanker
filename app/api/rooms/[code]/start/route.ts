import { createAuthenticatedClient } from '@/lib/supabase/authenticated'

interface Props {
  params: Promise<{ code: string }>
}

export async function POST(request: Request, { params }: Props) {
  try {
    const { code } = await params
    const { error: authError, supabase, user } = await createAuthenticatedClient(request)
    if (authError || !supabase || !user) {
      return Response.json({ error: authError ?? 'Unauthorized' }, { status: 401 })
    }

    const cleanedCode = code.replace(/\D/g, '').slice(0, 6)
    const { data: room, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', cleanedCode)
      .single()

    if (error || !room) {
      return Response.json({ error: 'Room not found' }, { status: 404 })
    }

    if (room.host_user_id !== user.id) {
      return Response.json({ error: 'Only host can start session' }, { status: 403 })
    }

    const { data: updatedRoom, error: updateError } = await supabase
      .from('rooms')
      .update({ status: 'live' })
      .eq('id', room.id)
      .select('*')
      .single()

    if (updateError || !updatedRoom) {
      return Response.json({ error: 'Failed to start session' }, { status: 500 })
    }

    return Response.json({ room: updatedRoom })
  } catch (err) {
    console.error('rooms/[code]/start error:', err)
    return Response.json({ error: 'Failed to start session' }, { status: 500 })
  }
}
