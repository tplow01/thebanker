'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import MessageBubble from './MessageBubble'
import type { Message, MessageReaction, Member } from '@/types'

interface DMThreadProps {
  partner: Member
  messages: Message[]
  reactions: MessageReaction[]
  myMemberId: string
  onSendMessage: (content: string, recipientMemberId: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
  onBack: () => void
}

export default function DMThread({ partner, messages, reactions, myMemberId, onSendMessage, onToggleReaction, onBack }: DMThreadProps) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const thread = useMemo(() => messages.filter(m =>
    m.recipient_member_id !== null && (
      (m.sender_member_id === myMemberId && m.recipient_member_id === partner.id) ||
      (m.sender_member_id === partner.id && m.recipient_member_id === myMemberId)
    )
  ), [messages, myMemberId, partner.id])

  const reactionsByMessageId = useMemo(() => {
    const map = new Map<string, MessageReaction[]>()
    for (const r of reactions) {
      const list = map.get(r.message_id) ?? []
      list.push(r)
      map.set(r.message_id, list)
    }
    return map
  }, [reactions])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [thread.length])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return
    setSendError(null)
    setSending(true)
    try {
      await onSendMessage(text, partner.id)
      setInput('')
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  const color = memberColor(partner.id)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: '8px 16px 10px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <button type="button" onClick={onBack} aria-label="Back to inbox" style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontSize: 18, color: C.mutedAlt, padding: 0, lineHeight: 1 }}>←</button>
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.bg }}>
          {partner.name[0].toUpperCase()}
        </div>
        <span style={{ fontFamily: SF, fontSize: 13, fontWeight: 700, color: C.text }}>{partner.name}</span>
        <span style={{ marginLeft: 'auto', fontFamily: SF, fontSize: 10, color: C.mutedAlt, letterSpacing: '0.6px', textTransform: 'uppercase' }}>private</span>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {thread.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Start a private conversation with {partner.name}.</span>
          </div>
        )}
        {thread.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            sender={msg.sender_member_id !== myMemberId ? partner : undefined}
            isMe={msg.sender_member_id === myMemberId}
            reactions={reactionsByMessageId.get(msg.id) ?? []}
            myMemberId={myMemberId}
            onToggleReaction={onToggleReaction}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div style={{ padding: '6px 16px', background: C.redDark, borderTop: `1px solid ${C.redBorder}` }}>
          <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{sendError}</span>
        </div>
      )}
      {/* Input */}
      <div style={{ padding: '8px 16px 12px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          aria-label={`Message ${partner.name}`}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder={`Reply to ${partner.name}…`}
          maxLength={500}
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: '9px 12px', fontFamily: SF, fontSize: 16, color: C.text, outline: 'none' }}
        />
        <button
          type="button"
          aria-label="Send message"
          onClick={handleSend}
          disabled={!input.trim() || sending}
          style={{ width: 36, height: 36, background: (input.trim() && !sending) ? C.lime : C.surface, border: 'none', borderRadius: 4, cursor: (input.trim() && !sending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, transition: 'background 120ms' }}
        >
          ↑
        </button>
      </div>
    </div>
  )
}
