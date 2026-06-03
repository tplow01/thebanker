'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { C, SF } from '@/lib/tokens'
import MessageBubble from './MessageBubble'
import type { Message, MessageReaction, Member } from '@/types'

interface GroupChatProps {
  messages: Message[]
  reactions: MessageReaction[]
  members: Member[]
  myMemberId: string
  onSendMessage: (content: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function GroupChat({ messages, reactions, members, myMemberId, onSendMessage, onToggleReaction }: GroupChatProps) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const groupMessages = useMemo(
    () => messages.filter(m => m.recipient_member_id === null),
    [messages]
  )

  const reactionsByMessageId = useMemo(() => {
    const map = new Map<string, MessageReaction[]>()
    for (const r of reactions) {
      const list = map.get(r.message_id) ?? []
      list.push(r)
      map.set(r.message_id, list)
    }
    return map
  }, [reactions])

  const membersById = useMemo(() => {
    const map = new Map<string, Member>()
    for (const m of members) map.set(m.id, m)
    return map
  }, [members])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [groupMessages.length])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return
    setSendError(null)
    setSending(true)
    try {
      await onSendMessage(text)
      setInput('')
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {groupMessages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ fontFamily: SF, fontSize: 28, marginBottom: 8 }}>🦗</div>
            <div style={{ fontFamily: SF, fontSize: 15, color: C.white, fontWeight: 700, marginBottom: 4 }}>Dead silent in here</div>
            <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Say something to your squad.</div>
          </div>
        )}
        {groupMessages.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            sender={membersById.get(msg.sender_member_id)}
            isMe={msg.sender_member_id === myMemberId}
            reactions={reactionsByMessageId.get(msg.id) ?? []}
            myMemberId={myMemberId}
            onToggleReaction={onToggleReaction}
          />
        ))}
        <div ref={bottomRef} />
      </div>
      {sendError && (
        <div style={{ padding: '6px 16px', background: '#3a1a1a', borderTop: `1px solid #7a2a2a` }}>
          <span style={{ fontFamily: SF, fontSize: 12, color: '#ff6b6b' }}>{sendError}</span>
        </div>
      )}
      <div style={{ padding: '8px 16px 12px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder="Message group…"
          maxLength={500}
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '9px 12px', fontFamily: SF, fontSize: 16, color: C.text, outline: 'none' }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim() || sending}
          aria-label="Send message"
          style={{ width: 36, height: 36, background: (input.trim() && !sending) ? C.lime : C.surface, border: 'none', borderRadius: 8, cursor: (input.trim() && !sending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, transition: 'background 120ms' }}
        >
          ↑
        </button>
      </div>
    </div>
  )
}
