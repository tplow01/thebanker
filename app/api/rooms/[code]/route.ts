import { createAuthenticatedClient } from '@/lib/supabase/authenticated'

interface Props {
  params: Promise<{ code: string }>
}

export async function GET(request: Request, { params }: Props) {
  try {
    const { code } = await params
    const { error: authError, supabase } = await createAuthenticatedClient(request)
    if (authError || !supabase) {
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

    const [{ data: members }, { data: slips }] = await Promise.all([
      supabase.from('members').select('*').eq('room_id', room.id).order('created_at', { ascending: true }),
      supabase.from('slips').select('*').eq('room_id', room.id),
    ])

    return Response.json({ room, members: members ?? [], slips: slips ?? [] })
  } catch (err) {
    console.error('rooms/[code] error:', err)
    return Response.json({ error: 'Failed to load room' }, { status: 500 })
  }
}
