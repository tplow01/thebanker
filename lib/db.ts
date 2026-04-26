import { createClient } from './supabase/server'
import type { Room, Member, Slip } from '@/types'

export async function getRoomByCode(code: string): Promise<Room | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code)
    .single()
  return data
}

export async function getMembersForRoom(roomId: string): Promise<Member[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('members')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
  return data ?? []
}

export async function getSlipsForRoom(roomId: string): Promise<Slip[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('slips')
    .select('*')
    .eq('room_id', roomId)
  return data ?? []
}
