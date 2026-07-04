'use client'

import { useRef, useState } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import ReactionPicker from './ReactionPicker'
import type { Message, MessageReaction, Member } from '@/types'

interface MessageBubbleProps {
  message: Message
  sender: Member | undefined
  isMe: boolean
  reactions: MessageReaction[]
  myMemberId: string
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function MessageBubble({ message, sender, isMe, reactions, myMemberId, onToggleReaction }: MessageBubbleProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleTouchStart = () => { pressTimer.current = setTimeout(() => setPickerOpen(true), 420) }
  const handleTouchEnd = () => { if (pressTimer.current) clearTimeout(pressTimer.current) }

  // Group reactions by emoji: emoji → list of member IDs who reacted
  const groups: Record<string, string[]> = {}
  for (const r of reactions) {
    if (!groups[r.emoji]) groups[r.emoji] = []
    groups[r.emoji].push(r.member_id)
  }

  const color = sender ? memberColor(sender.id) : C.muted

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: 2 }}>
      {!isMe && sender && (
        <span style={{ fontFamily: SF, fontSize: 10, color, letterSpacing: '0.4px', paddingLeft: 4 }}>
          {sender.name}
        </span>
      )}
      <div style={{ position: 'relative' }}>
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onContextMenu={e => { e.preventDefault(); setPickerOpen(true) }}
          style={{
            background: isMe ? C.lime : C.surface2,
            color: isMe ? C.limeDark : C.text,
            fontFamily: SF,
            fontSize: 14,
            lineHeight: 1.4,
            padding: '8px 12px',
            borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
            maxWidth: 240,
            wordBreak: 'break-word',
            userSelect: 'none',
            cursor: 'default',
          }}
        >
          {message.content}
        </div>
        {pickerOpen && (
          <ReactionPicker
            onPick={async emoji => { setPickerOpen(false); await onToggleReaction(message.id, emoji) }}
            onDismiss={() => setPickerOpen(false)}
          />
        )}
      </div>
      {Object.keys(groups).length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', paddingLeft: isMe ? 0 : 4, paddingRight: isMe ? 4 : 0 }}>
          {Object.entries(groups).map(([emoji, memberIds]) => {
            const mine = memberIds.includes(myMemberId)
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onToggleReaction(message.id, emoji)}
                style={{
                  background: mine ? C.limeDarker : C.surface2,
                  border: `1px solid ${mine ? C.lime : C.border}`,
                  borderRadius: 4,
                  padding: '2px 6px',
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontSize: 12,
                  color: C.text,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  transition: 'border-color 120ms',
                }}
              >
                {emoji} <span style={{ color: mine ? C.lime : C.muted }}>{memberIds.length}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
