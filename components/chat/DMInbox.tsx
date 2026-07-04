'use client'

import { useMemo } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import type { Message, Member } from '@/types'

interface DMInboxProps {
  members: Member[]
  myMemberId: string
  messages: Message[]
  lastReadAt?: Date
  onOpenThread: (memberId: string) => void
}

export default function DMInbox({ members, myMemberId, messages, lastReadAt, onOpenThread }: DMInboxProps) {
  const others = members.filter(m => m.id !== myMemberId)

  const dmsByPartner = useMemo(() => {
    const map = new Map<string, Message[]>()
    for (const m of messages) {
      if (m.recipient_member_id === null) continue
      const partnerId = m.sender_member_id === myMemberId
        ? m.recipient_member_id
        : m.sender_member_id
      const list = map.get(partnerId) ?? []
      list.push(m)
      map.set(partnerId, list)
    }
    return map
  }, [messages, myMemberId])

  return (
    <div style={{ overflowY: 'auto', flex: 1 }}>
      {others.map(member => {
        const thread = dmsByPartner.get(member.id) ?? []
        const last = thread[thread.length - 1]
        const cutoff = lastReadAt ?? new Date(0)
        const hasUnread = thread.some(
          m => m.sender_member_id === member.id && new Date(m.created_at) > cutoff
        )
        const color = memberColor(member.id)

        return (
          <button
            key={member.id}
            type="button"
            onClick={() => onOpenThread(member.id)}
            style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: `1px solid ${C.border}` }}
          >
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.bg, flexShrink: 0 }}>
              {member.name[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontFamily: SF, fontSize: 14, fontWeight: 700, color: C.text }}>{member.name}</div>
              <div style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2, opacity: last ? 1 : 0.5 }}>
                {last ? last.content : 'No messages yet'}
              </div>
            </div>
            {hasUnread && (
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.lime, flexShrink: 0 }} />
            )}
          </button>
        )
      })}
    </div>
  )
}
