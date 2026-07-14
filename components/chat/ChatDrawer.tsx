'use client'

import { useEffect, useMemo, useState } from 'react'
import { C, SF, R } from '@/lib/tokens'
import GroupChat from './GroupChat'
import DMInbox from './DMInbox'
import DMThread from './DMThread'
import type { Message, MessageReaction, Member } from '@/types'

type Tab = 'group' | 'dms'

export interface ChatDrawerProps {
  members: Member[]
  myMemberId: string
  messages: Message[]
  reactions: MessageReaction[]
  isOpen: boolean
  onClose: () => void
  lastReadAt: Date
  onSendMessage: (content: string, recipientMemberId?: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
  onLeave?: () => void
  onShareCode?: () => void
  groupOnly?: boolean
}

export default function ChatDrawer({
  members, myMemberId, messages, reactions,
  isOpen, onClose, lastReadAt,
  onSendMessage, onToggleReaction,
  onLeave, onShareCode, groupOnly,
}: ChatDrawerProps) {
  const [snap, setSnap] = useState<'half' | 'full'>('half')
  const [tab, setTab] = useState<Tab>('group')
  const [dmPartnerId, setDmPartnerId] = useState<string | null>(null)
  const [kbOffset, setKbOffset] = useState(0)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      setKbOffset(kb)
    }
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])

  const dmUnread = useMemo(() => messages.filter(
    m => m.sender_member_id !== myMemberId && m.recipient_member_id === myMemberId && new Date(m.created_at) > lastReadAt
  ).length, [messages, myMemberId, lastReadAt])

  const drawerHeight = isOpen ? (snap === 'full' ? '92dvh' : '55dvh') : 0
  const partner = dmPartnerId ? members.find(m => m.id === dmPartnerId) : null

  const handleHandleClick = () => setSnap(prev => prev === 'half' ? 'full' : 'half')

  if (!myMemberId) return null

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200 }}
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          bottom: kbOffset, left: 0, right: 0,
          height: drawerHeight,
          background: C.surface,
          borderRadius: `${R.sheet}px ${R.sheet}px 0 0`,
          borderTop: `1px solid ${C.border}`,
          zIndex: 201,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          transition: 'height 280ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Handle */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Toggle drawer size"
          onClick={handleHandleClick}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') handleHandleClick() }}
          style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '10px 0 6px', cursor: 'pointer', flexShrink: 0 }}
        >
          <div style={{ width: 36, height: 4, background: C.surface2, borderRadius: 2 }} />
        </div>

        {/* Sub-header: LEAVE + SHARE CODE */}
        {(onLeave || onShareCode) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 16px 10px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.mutedAlt, letterSpacing: '0.8px', textTransform: 'uppercase', padding: 0 }}
            >
              CLOSE
            </button>
            {onShareCode && (
              <button
                type="button"
                onClick={onShareCode}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, color: C.lime, letterSpacing: '0.8px', textTransform: 'uppercase', padding: 0 }}
              >
                SHARE CODE →
              </button>
            )}
          </div>
        )}

        {/* Tabs — hidden in groupOnly mode */}
        {!groupOnly && (
          <div style={{ display: 'flex', borderBottom: `1px solid ${C.border}`, padding: '0 16px', flexShrink: 0 }}>
            {(['group', 'dms'] as Tab[]).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => { setTab(t); setDmPartnerId(null) }}
                style={{ background: 'none', border: 'none', borderBottom: `2px solid ${tab === t ? C.lime : 'transparent'}`, padding: '8px 16px 8px 0', marginRight: 8, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: tab === t ? C.white : C.mutedAlt, textTransform: 'uppercase', position: 'relative' }}
              >
                {t === 'group' ? 'GROUP' : 'DMS'}
                {t === 'dms' && dmUnread > 0 && (
                  <span style={{ position: 'absolute', top: 6, right: -2, background: C.red, borderRadius: '50%', width: 7, height: 7, display: 'block' }} />
                )}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {(groupOnly || tab === 'group') && (
            <GroupChat
              messages={messages}
              reactions={reactions}
              members={members}
              myMemberId={myMemberId}
              onSendMessage={content => onSendMessage(content)}
              onToggleReaction={onToggleReaction}
            />
          )}
          {!groupOnly && tab === 'dms' && !partner && (
            <DMInbox
              members={members}
              myMemberId={myMemberId}
              messages={messages}
              lastReadAt={lastReadAt}
              onOpenThread={setDmPartnerId}
            />
          )}
          {!groupOnly && tab === 'dms' && partner && (
            <DMThread
              partner={partner}
              messages={messages}
              reactions={reactions}
              myMemberId={myMemberId}
              onSendMessage={onSendMessage}
              onToggleReaction={onToggleReaction}
              onBack={() => setDmPartnerId(null)}
            />
          )}
        </div>
      </div>
    </>
  )
}
