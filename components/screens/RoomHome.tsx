'use client'

import { useState, useRef } from 'react'
import { C, SF, memberColor } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import LiveGameCard from '@/components/ui/LiveGameCard'
import MatchStatsSheet from '@/components/ui/MatchStatsSheet'
import GroupChat from '@/components/chat/GroupChat'
import { calcMultiplier, calcStatus } from '@/lib/helpers'
import type { Room, Member, Slip, Leg, SlipReaction } from '@/types'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'

type ActiveTab = 'slips' | 'stats' | 'chat'
const QUICK_REACTS = ['🔥', '💀', '😬', '🎉', '🤞'] as const

interface LeaderboardEntry {
  member: Member
  slip: Slip
  mult: number
  status: 'active' | 'won' | 'busted'
  potential: number
  rank: number | null
  isMe: boolean
}

interface RoomHomeProps {
  room: Room
  members: Member[]
  slips: Slip[]
  myUserId: string
  onAddSlip: () => void
  onSettle: () => Promise<void>
  onLegToggle: (slipId: string, legIndex: number) => Promise<void>
  onLeave: () => void
  settling: boolean
  chatProps: ChatDrawerProps
  chatUnreadCount: number
  onOpenChat: () => void
  slipReactions: SlipReaction[]
  onToggleSlipReaction: (slipId: string, emoji: string) => Promise<void>
}

function TrackingProgress({ leg }: { leg: Leg }) {
  const t = leg.tracking
  if (!t) return null

  const current = t.current ?? 0
  const { target, overUnder, market } = t
  const label = overUnder === 'under' ? 'Under' : 'Over'
  const marketLabel = market.replace(/_/g, ' ')
  const fraction = Math.min(current / target, 1)
  const isHit = leg.status === 'hit'
  const isMiss = leg.status === 'miss'
  const barColor = isHit ? C.lime : isMiss ? C.red : C.mutedAlt

  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
        <span style={{ fontFamily: SF, fontSize: 10, color: C.mutedAlt, letterSpacing: '0.6px', textTransform: 'uppercase' }}>
          {label} {target} {marketLabel}
        </span>
        <span style={{ fontFamily: SF, fontSize: 11, fontWeight: 700, color: barColor }}>
          {current} / {target}
        </span>
      </div>
      <div style={{ height: 3, background: C.border, borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${fraction * 100}%`, background: barColor, borderRadius: 2, transition: 'width 0.4s ease' }} />
      </div>
    </div>
  )
}

function LegRow({ leg }: { leg: Leg }) {
  const colors = { hit: C.lime, miss: C.red, pending: C.mutedAlt }
  const icons = { hit: '✓', miss: '✗', pending: '○' }

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <span style={{ color: colors[leg.status], fontSize: 12, width: 14, flexShrink: 0, paddingTop: 2 }}>
        {icons[leg.status]}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: SF, fontSize: 14, color: leg.status === 'miss' ? C.red : leg.status === 'pending' ? C.mutedAlt : C.white }}>
          {leg.text}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 3 }}>
          <Label style={{ color: C.mutedAlt }}>{leg.odds}</Label>
          <Label style={{ color: C.mutedAlt }}>{leg.pickType ?? (leg.tracking ? 'player' : 'team')}</Label>
          {leg.teamCode && <Label style={{ color: C.mutedAlt }}>{leg.teamCode}</Label>}
          {leg.locked && <Label style={{ color: C.lime }}>LOCKED</Label>}
        </div>
        {leg.tracking && <TrackingProgress leg={leg} />}
      </div>
    </div>
  )
}

interface LeaderboardCardProps {
  entry: LeaderboardEntry
  slipReactions: SlipReaction[]
  myMemberId: string
  onLegToggle: (slipId: string, legIndex: number) => Promise<void>
  onToggleSlipReaction: (slipId: string, emoji: string) => Promise<void>
}

function LeaderboardCard({ entry, slipReactions, myMemberId, onLegToggle, onToggleSlipReaction }: LeaderboardCardProps) {
  const isBusted = entry.status === 'busted'

  const groups: Record<string, string[]> = {}
  for (const r of slipReactions.filter(r => r.slip_id === entry.slip.id)) {
    if (!groups[r.emoji]) groups[r.emoji] = []
    groups[r.emoji].push(r.member_id)
  }

  return (
    <div
      style={{
        position: 'relative',
        background: C.surface2,
        border: `1px solid ${C.borderAccent}`,
        borderRadius: 4,
        padding: 14,
        opacity: isBusted ? 0.6 : 1,
        boxShadow: entry.isMe ? '0 0 15px rgba(195,244,0,0.15)' : 'none',
        overflow: 'visible',
        transition: 'opacity 300ms ease',
      }}
    >
      {/* left accent bar */}
      <div
        style={{
          position: 'absolute',
          left: 0, top: 0, bottom: 0,
          width: 4,
          borderRadius: '4px 0 0 4px',
          background: isBusted ? C.red : entry.isMe ? C.lime : 'transparent',
        }}
      />

      {/* Header: name + dashes + multiplier on one row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingLeft: 4 }}>
        <span
          style={{
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 17,
            color: isBusted ? C.mutedAlt : C.white,
            textDecoration: isBusted ? 'line-through' : 'none',
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {entry.member.name}
        </span>

        {entry.rank === 1 && !isBusted && (
          <span
            style={{
              fontFamily: SF, fontWeight: 700, fontSize: 9,
              color: C.limeDarker, background: C.lime,
              borderRadius: 2, padding: '2px 5px', letterSpacing: '0.8px',
              flexShrink: 0,
            }}
          >
            LEADER
          </span>
        )}

        {/* leg dashes */}
        <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
          {entry.slip.legs.map((l, i) => (
            <div
              key={i}
              style={{
                width: 20, height: 7, borderRadius: 2,
                background: l.status === 'hit' ? C.lime : l.status === 'miss' ? C.red : C.card,
                border: l.status === 'pending' ? `1px solid ${C.borderAccent}` : 'none',
              }}
            />
          ))}
        </div>

        {/* multiplier */}
        <span
          style={{
            fontFamily: SF, fontWeight: 700, fontSize: 17,
            color: isBusted ? C.mutedAlt : entry.isMe ? C.lime : C.white,
            flexShrink: 0,
            minWidth: 44,
            textAlign: 'right',
          }}
        >
          {isBusted ? 'Bust' : `x${entry.mult.toFixed(2)}`}
        </span>
      </div>

      {/* Legs — always expanded */}
      <div
        style={{
          background: C.card,
          border: `1px solid ${C.borderAccent}`,
          padding: 9,
          display: 'flex', flexDirection: 'column', gap: 4,
        }}
      >
        {entry.slip.legs.map((leg, i) =>
          entry.isMe ? (
            <button
              key={i}
              onClick={() => onLegToggle(entry.slip.id, i)}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}
            >
              <LegRow leg={leg} />
            </button>
          ) : (
            <LegRow key={i} leg={leg} />
          )
        )}
      </div>

      {entry.slip.sportsbook && entry.slip.sportsbook !== 'Unknown' && (
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
          <Label style={{ color: C.limeOutline }}>{entry.slip.sportsbook}</Label>
        </div>
      )}

      {/* Existing reactions */}
      {Object.keys(groups).length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {Object.entries(groups).map(([emoji, memberIds]) => {
            const mine = memberIds.includes(myMemberId)
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onToggleSlipReaction(entry.slip.id, emoji)}
                style={{
                  background: mine ? C.limeDarker : C.surface2,
                  border: `1px solid ${mine ? C.lime : C.border}`,
                  borderRadius: 8,
                  padding: '2px 6px',
                  cursor: 'pointer',
                  fontFamily: SF, fontSize: 11,
                  color: C.text,
                  display: 'flex', alignItems: 'center', gap: 3,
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

export default function RoomHome({
  room,
  members,
  slips,
  myUserId,
  onAddSlip,
  onSettle,
  onLegToggle,
  onLeave,
  settling,
  chatProps,
  chatUnreadCount,
  slipReactions,
  onToggleSlipReaction,
}: RoomHomeProps) {
  const { match } = room
  const [activeTab, setActiveTab] = useState<ActiveTab>('slips')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const isHost = room.host_user_id === myUserId
  const myMember = members.find(m => m.user_id === myUserId)
  const myMemberId = myMember?.id ?? ''
  const hasMySlip = slips.some(s => s.member_id === myMemberId)

  const leaderboard: LeaderboardEntry[] = members
    .reduce<Omit<LeaderboardEntry, 'rank'>[]>((acc, m) => {
      const slip = slips.find(s => s.member_id === m.id)
      if (!slip) return acc
      const mult = calcMultiplier(slip.legs)
      const status = calcStatus(slip.legs)
      acc.push({ member: m, slip, mult, status, potential: slip.wager * mult, isMe: m.user_id === myUserId })
      return acc
    }, [])
    .sort((a, b) =>
      a.status === 'busted' && b.status !== 'busted' ? 1
      : b.status === 'busted' && a.status !== 'busted' ? -1
      : b.mult - a.mult
    )
    .map((e, i) => ({ ...e, rank: e.status === 'busted' ? null : i + 1 }))

  const squadPot = slips.reduce((s, slip) => s + slip.wager, 0)
  const activeRunners = slips.filter(s => calcStatus(s.legs) !== 'busted').length
  const topSlipId = leaderboard[0]?.slip.id ?? null

  const handleShare = () => {
    const url = `${window.location.origin}/?code=${room.code}`
    if (navigator.share) {
      void navigator.share({ title: 'Join my Banker room', url })
    } else {
      void navigator.clipboard?.writeText(url)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: activeTab === 'chat' ? 0 : 96 }}>
      {/* Header */}
      <div
        style={{
          position: 'relative',
          minHeight: 72,
          display: 'flex',
          alignItems: 'center',
          padding: '10px 24px',
          borderBottom: `1px solid ${C.border}`,
          gap: 12,
        }}
      >
        <button
          type="button"
          onClick={() => setLeaveOpen(true)}
          style={{
            flexShrink: 0,
            background: 'transparent',
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 12px',
            cursor: 'pointer',
            fontFamily: SF,
            fontSize: 10,
            fontWeight: 700,
            color: C.red,
            letterSpacing: '0.6px',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          LEAVE
        </button>

        <span
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 24,
            color: C.white,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 'calc(100% - 200px)',
            pointerEvents: 'none',
          }}
        >
          {room.name}
        </span>
        <div style={{ flex: 1 }} />

        <button
          type="button"
          onClick={handleShare}
          style={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: C.surface2,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 12px',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 1v7M3 4l3-3 3 3M2 9h8" stroke={C.mutedAlt} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.6px', textTransform: 'uppercase', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {String(room.code)}
          </span>
        </button>
      </div>

      <LiveGameCard match={match} onOpenStats={() => setActiveTab('stats')} />

      {/* Squad pot */}
      <div
        style={{
          margin: '8px 24px 0',
          background: C.lime,
          borderRadius: 4,
          padding: 16,
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <Label style={{ color: C.limeDark, display: 'block', marginBottom: 4 }}>SQUAD POT</Label>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.limeDark }}>
            ${squadPot.toFixed(2)}
          </span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Label style={{ color: C.limeDark, display: 'block', marginBottom: 4 }}>ACTIVE RUNNERS</Label>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.limeDark }}>
            {activeRunners} / {members.length}
          </span>
        </div>
      </div>

      {/* Pill tabs */}
      <div
        style={{
          margin: '16px 24px 0',
          display: 'flex',
          background: C.surface2,
          border: `1px solid ${C.borderAccent}`,
          borderRadius: 6,
          padding: 3,
          gap: 3,
        }}
      >
        {(['slips', 'stats', 'chat'] as ActiveTab[]).map(tab => {
          const isActive = activeTab === tab
          const label = tab === 'slips' ? 'SLIPS' : tab === 'stats' ? 'STATS' : `CHAT${chatUnreadCount > 0 && tab === 'chat' ? ` (${chatUnreadCount})` : ''}`
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                flex: 1,
                padding: '8px 0',
                background: isActive ? C.lime : 'transparent',
                border: 'none',
                borderRadius: 4,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 11,
                letterSpacing: '0.8px',
                color: isActive ? C.limeDark : C.mutedAlt,
                textTransform: 'uppercase',
                transition: 'background 150ms, color 150ms',
                position: 'relative',
              }}
            >
              {label}
              {chatUnreadCount > 0 && tab === 'chat' && !isActive && (
                <span
                  style={{
                    position: 'absolute',
                    top: 4, right: 8,
                    width: 7, height: 7,
                    borderRadius: '50%',
                    background: C.lime,
                  }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      {activeTab === 'slips' && (
        <div style={{ margin: '16px 24px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {leaderboard.length === 0 ? (
            <div
              style={{
                background: C.surface2,
                border: `1px dashed ${C.borderAccent}`,
                borderRadius: 4,
                padding: '32px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div style={{ fontFamily: SF, fontSize: 32 }}>👀</div>
              <div>
                <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white, marginBottom: 4 }}>
                  You&apos;re watching empty-handed
                </div>
                <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
                  Add your slip to get in the game.
                </div>
              </div>
              <button
                type="button"
                onClick={onAddSlip}
                style={{
                  padding: '12px 24px',
                  background: C.lime,
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: '0.96px',
                  color: C.limeDark,
                  textTransform: 'uppercase',
                }}
              >
                + ADD SLIP
              </button>
            </div>
          ) : (
            leaderboard.map(entry => (
              <LeaderboardCard
                key={entry.member.id}
                entry={entry}
                slipReactions={slipReactions}
                myMemberId={myMemberId}
                onLegToggle={onLegToggle}
                onToggleSlipReaction={onToggleSlipReaction}
              />
            ))
          )}

          {isHost && leaderboard.length > 0 && (
            <button
              onClick={onSettle}
              disabled={settling}
              style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: settling ? 0.5 : 1, padding: '8px 0', textAlign: 'right' }}
            >
              <Label style={{ color: C.lime }}>{settling ? 'SETTLING...' : 'SETTLE →'}</Label>
            </button>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div style={{ margin: '12px 0 0' }}>
          <MatchStatsSheet match={match} open inline onClose={() => setActiveTab('slips')} />
        </div>
      )}

      {activeTab === 'chat' && (
        <div style={{ height: 'calc(100vh - 260px)', display: 'flex', flexDirection: 'column' }}>
          <GroupChat
            messages={chatProps.messages}
            reactions={chatProps.reactions}
            members={chatProps.members}
            myMemberId={chatProps.myMemberId}
            onSendMessage={chatProps.onSendMessage}
            onToggleReaction={chatProps.onToggleReaction}
          />
        </div>
      )}

      {/* Fixed bottom bar */}
      {activeTab !== 'chat' && (
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            background: 'rgba(19,19,19,0.94)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderTop: `1px solid ${C.border}`,
            padding: '14px 24px',
            zIndex: 100,
          }}
        >
          <div style={{ maxWidth: 430, margin: '0 auto', display: 'flex', gap: 8 }}>
            {/* CHAT button always on left */}
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              style={{
                height: 48,
                flex: hasMySlip ? '0 0 80px' : 1,
                background: 'transparent',
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: '0.8px',
                color: C.white,
                textTransform: 'uppercase',
                position: 'relative',
              }}
            >
              CHAT
              {chatUnreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6, right: -6,
                    background: C.lime,
                    color: C.limeDark,
                    borderRadius: '50%',
                    width: 18, height: 18,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: SF, fontSize: 9, fontWeight: 800,
                    pointerEvents: 'none',
                  }}
                >
                  {chatUnreadCount}
                </span>
              )}
            </button>

            {/* Right side: quick-react strip (has slip) or ADD SLIP NOW (no slip) */}
            {activeTab === 'slips' && !hasMySlip && (
              <button
                type="button"
                onClick={onAddSlip}
                style={{
                  flex: 1,
                  height: 48,
                  background: C.lime,
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: '0.96px',
                  color: C.limeDark,
                  textTransform: 'uppercase',
                }}
              >
                + ADD SLIP NOW
              </button>
            )}

            {activeTab === 'slips' && hasMySlip && topSlipId && (
              <>
                {QUICK_REACTS.map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onToggleSlipReaction(topSlipId, emoji)}
                    style={{
                      flex: 1,
                      height: 48,
                      background: C.surface2,
                      border: `1px solid ${C.borderAccent}`,
                      borderRadius: 4,
                      cursor: 'pointer',
                      fontSize: 18,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Leave confirmation */}
      {leaveOpen && (
        <div
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.6)',
            zIndex: 300,
            display: 'flex', flexDirection: 'column',
            justifyContent: 'flex-end', alignItems: 'center',
          }}
          onClick={() => setLeaveOpen(false)}
        >
          <div
            style={{
              width: '100%', maxWidth: 430,
              background: C.surface,
              borderTop: `1px solid ${C.border}`,
              borderRadius: '8px 8px 0 0',
              padding: 24,
              display: 'flex', flexDirection: 'column', gap: 12,
            }}
            onClick={e => e.stopPropagation()}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>
              Leave room?
            </span>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>
              You can rejoin with code <strong style={{ color: C.white }}>{room.code}</strong> if you change your mind.
            </span>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setLeaveOpen(false)}
                style={{
                  flex: 1, padding: '14px 0',
                  background: 'transparent', border: `1px solid ${C.border}`,
                  borderRadius: 4, cursor: 'pointer',
                  fontFamily: SF, fontWeight: 700, fontSize: 12,
                  letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase',
                }}
              >
                STAY
              </button>
              <button
                type="button"
                onClick={onLeave}
                style={{
                  flex: 1, padding: '14px 0',
                  background: C.red, border: 'none',
                  borderRadius: 4, cursor: 'pointer',
                  fontFamily: SF, fontWeight: 700, fontSize: 12,
                  letterSpacing: '0.8px', color: '#1a0000', textTransform: 'uppercase',
                }}
              >
                LEAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
