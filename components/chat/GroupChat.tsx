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
  /** When true, the input row is rendered externally (e.g. in a fixed bottom bar). */
  hideInput?: boolean
  input?: string
  onInputChange?: (val: string) => void
  onSend?: () => void
  sending?: boolean
  sendError?: string | null
}

export default function GroupChat({ messages, reactions, members, myMemberId, onSendMessage, onToggleReaction, hideInput, input: externalInput, onInputChange, onSend, sending: externalSending, sendError: externalSendError }: GroupChatProps) {
  const [internalInput, setInternalInput] = useState('')
  const [internalSending, setInternalSending] = useState(false)
  const [internalSendError, setInternalSendError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const input = hideInput ? (externalInput ?? '') : internalInput
  const setInput = hideInput ? (onInputChange ?? (() => {})) : setInternalInput
  const sending = hideInput ? (externalSending ?? false) : internalSending
  const sendError = hideInput ? (externalSendError ?? null) : internalSendError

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

  const handleSend = hideInput ? (onSend ?? (() => {})) : async () => {
    const text = internalInput.trim()
    if (!text || internalSending) return
    setInternalSendError(null)
    setInternalSending(true)
    try {
      await onSendMessage(text)
      setInternalInput('')
    } catch (err) {
      setInternalSendError(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setInternalSending(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {groupMessages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ fontFamily: SF, fontSize: 28, marginBottom: 8 }}>🦗</div>
            <div style={{ fontFamily: SF, fontSize: 16, color: C.white, fontWeight: 700, marginBottom: 4 }}>Dead silent in here</div>
            <div style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Say something to your squad.</div>
          </div>
        )}
        {groupMessages.map(msg => {
          if (msg.is_activity) {
            const sender = membersById.get(msg.sender_member_id)
            return (
              <div key={msg.id} style={{ textAlign: 'center', padding: '2px 0' }}>
                <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, background: C.surface, borderRadius: 4, padding: '3px 10px', display: 'inline-block' }}>
                  {sender?.name ?? 'Someone'} {msg.content}
                </span>
              </div>
            )
          }
          return (
            <MessageBubble
              key={msg.id}
              message={msg}
              sender={membersById.get(msg.sender_member_id)}
              isMe={msg.sender_member_id === myMemberId}
              reactions={reactionsByMessageId.get(msg.id) ?? []}
              myMemberId={myMemberId}
              onToggleReaction={onToggleReaction}
            />
          )
        })}
        <div ref={bottomRef} />
      </div>
      {!hideInput && sendError && (
        <div style={{ padding: '6px 16px', background: C.redDark, borderTop: `1px solid ${C.redBorder}` }}>
          <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{sendError}</span>
        </div>
      )}
      {!hideInput && (
        <div style={{ padding: '8px 16px 12px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void (handleSend as () => void)() } }}
            placeholder="Message group…"
            maxLength={500}
            style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: '9px 12px', fontFamily: SF, fontSize: 16, color: C.text, outline: 'none' }}
          />
          <button type="button" onClick={() => void (handleSend as () => void)()} disabled={!input.trim() || sending} aria-label="Send message"
            style={{ width: 36, height: 36, background: (input.trim() && !sending) ? C.lime : C.surface, border: 'none', borderRadius: 4, cursor: (input.trim() && !sending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, transition: 'background 120ms' }}>
            ↑
          </button>
        </div>
      )}
    </div>
  )
}
