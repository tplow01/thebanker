'use client'

import { useEffect, useMemo, useState } from 'react'
import { C, SF } from '@/lib/tokens'
import GroupChat from './GroupChat'
import DMInbox from './DMInbox'
import DMThread from './DMThread'
import type { Message, MessageReaction, Member } from '@/types'

type DrawerState = 'closed' | 'half' | 'full'
type Tab = 'group' | 'dms'

export interface ChatDrawerProps {
  members: Member[]
  myMemberId: string
  messages: Message[]
  reactions: MessageReaction[]
  onSendMessage: (content: string, recipientMemberId?: string) => Promise<void>
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>
}

export default function ChatDrawer({ members, myMemberId, messages, reactions, onSendMessage, onToggleReaction }: ChatDrawerProps) {
  const [drawerState, setDrawerState] = useState<DrawerState>('closed')
  const [tab, setTab] = useState<Tab>('group')
  const [dmPartnerId, setDmPartnerId] = useState<string | null>(null)
  const [lastReadAt, setLastReadAt] = useState<Date>(new Date(0))

  const isOpen = drawerState !== 'closed'

  useEffect(() => { if (!isOpen) setLastReadAt(new Date()) }, [isOpen])

  const relevantMessages = useMemo(() => messages.filter(m =>
    m.sender_member_id !== myMemberId && (
      m.recipient_member_id === null || m.recipient_member_id === myMemberId
    )
  ), [messages, myMemberId])

  const dmUnread = useMemo(() => messages.filter(
    m => m.sender_member_id !== myMemberId && m.recipient_member_id === myMemberId && new Date(m.created_at) > lastReadAt
  ).length, [messages, myMemberId, lastReadAt])

  const unreadCount = isOpen
    ? 0
    : relevantMessages.filter(m => new Date(m.created_at) > lastReadAt).length

  const handleIconClick = () => setDrawerState(prev => prev === 'closed' ? 'half' : prev === 'half' ? 'full' : 'closed')
  const handleHandleClick = () => setDrawerState(prev => prev === 'half' ? 'full' : prev === 'full' ? 'half' : 'half')

  const drawerHeight = drawerState === 'full' ? '92vh' : drawerState === 'half' ? '55vh' : '0px'
  const partner = dmPartnerId ? members.find(m => m.id === dmPartnerId) : null

  if (!myMemberId) return null

  return (
    <>
      {/* Icon */}
      <button
        type="button"
        aria-label="Open chat"
        onClick={handleIconClick}
        style={{ position: 'fixed', bottom: 20, left: 24, background: 'none', border: 'none', cursor: 'pointer', padding: 0, zIndex: 101, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <span style={{ fontSize: 22, lineHeight: 1 }}>💬</span>
        {unreadCount > 0 && (
          <div style={{ position: 'absolute', top: -4, right: -4, background: C.red, borderRadius: '50%', minWidth: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SF, fontSize: 9, fontWeight: 700, color: C.white, padding: '0 3px' }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </div>
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200 }}
          onClick={() => setDrawerState('closed')}
        />
      )}

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: drawerHeight,
          background: C.surface,
          borderRadius: '16px 16px 0 0',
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

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${C.border}`, padding: '0 16px', flexShrink: 0 }}>
          {(['group', 'dms'] as Tab[]).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => { setTab(t); setDmPartnerId(null) }}
              style={{ background: 'none', border: 'none', borderBottom: `2px solid ${tab === t ? C.lime : 'transparent'}`, padding: '8px 16px 8px 0', marginRight: 8, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 11, letterSpacing: '0.8px', color: tab === t ? C.white : C.mutedAlt, textTransform: 'uppercase', position: 'relative' }}
            >
              {t === 'group' ? 'GROUP' : 'DMS'}
              {t === 'dms' && dmUnread > 0 && (
                <span style={{ position: 'absolute', top: 6, right: -2, background: C.red, borderRadius: '50%', width: 7, height: 7, display: 'block' }} />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {tab === 'group' && (
            <GroupChat
              messages={messages}
              reactions={reactions}
              members={members}
              myMemberId={myMemberId}
              onSendMessage={content => onSendMessage(content)}
              onToggleReaction={onToggleReaction}
            />
          )}
          {tab === 'dms' && !partner && (
            <DMInbox
              members={members}
              myMemberId={myMemberId}
              messages={messages}
              lastReadAt={lastReadAt}
              onOpenThread={setDmPartnerId}
            />
          )}
          {tab === 'dms' && partner && (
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
