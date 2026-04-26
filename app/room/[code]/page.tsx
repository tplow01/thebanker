import { notFound } from 'next/navigation'
import { getRoomByCode, getMembersForRoom, getSlipsForRoom } from '@/lib/db'
import RoomClient from '@/components/RoomClient'

interface Props {
  params: Promise<{ code: string }>
}

export default async function RoomPage({ params }: Props) {
  const { code } = await params
  const room = await getRoomByCode(code)
  if (!room) notFound()

  const [members, slips] = await Promise.all([
    getMembersForRoom(room.id),
    getSlipsForRoom(room.id),
  ])

  return (
    <div style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh' }}>
      <RoomClient initialRoom={room} initialMembers={members} initialSlips={slips} />
    </div>
  )
}
