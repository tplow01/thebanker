'use client'

import { useState, useEffect, useRef } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import LiveGameCard from '@/components/ui/LiveGameCard'
import MatchStatsSheet from '@/components/ui/MatchStatsSheet'
import GroupChat from '@/components/chat/GroupChat'
import { calcMultiplier, calcStatus } from '@/lib/helpers'
import type { Room, Member, Slip, Leg, SlipReaction } from '@/types'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'

type ActiveTab = 'slips' | 'stats' | 'chat'
type StatsView = 'game' | 'player'
const TABS: ActiveTab[] = ['slips', 'stats', 'chat']

// Custom easing — never use default ease/ease-in-out
const EASE_OUT_SPRING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_OUT_FAST   = 'cubic-bezier(0, 0, 0.3, 1)'
const IOS_SHEET       = 'cubic-bezier(0.32, 0.72, 0, 1)'

interface Toast {
  id: number
  text: string
  color: 'lime' | 'red' | 'neutral'
  exiting: boolean
}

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
        <span style={{ fontFamily: SF, fontSize: 11, fontWeight: 700, color: barColor }}>{current} / {target}</span>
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
      <span style={{ color: colors[leg.status], fontSize: 12, width: 14, flexShrink: 0, paddingTop: 2 }}>{icons[leg.status]}</span>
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
  prevLegStatuses: string[]
}

function LeaderboardCard({ entry, slipReactions, myMemberId, onLegToggle, onToggleSlipReaction, prevLegStatuses }: LeaderboardCardProps) {
  const isBusted = entry.status === 'busted'
  const [borderPulse, setBorderPulse] = useState<'hit' | 'miss' | null>(null)

  useEffect(() => {
    const currentStatuses = entry.slip.legs.map(l => l.status)
    let changed: 'hit' | 'miss' | null = null
    for (let i = 0; i < currentStatuses.length; i++) {
      if (prevLegStatuses[i] === 'pending' && currentStatuses[i] === 'hit') { changed = 'hit'; break }
      if (prevLegStatuses[i] === 'pending' && currentStatuses[i] === 'miss') { changed = 'miss'; break }
    }
    if (changed) {
      setBorderPulse(changed)
      const t = setTimeout(() => setBorderPulse(null), 600)
      return () => clearTimeout(t)
    }
  }, [entry.slip.legs, prevLegStatuses])

  const groups: Record<string, string[]> = {}
  for (const r of slipReactions.filter(r => r.slip_id === entry.slip.id)) {
    if (!groups[r.emoji]) groups[r.emoji] = []
    groups[r.emoji].push(r.member_id)
  }

  const borderColor = borderPulse === 'hit' ? C.lime : borderPulse === 'miss' ? C.red : C.borderAccent
  const bgTint = borderPulse === 'hit' ? 'rgba(195,244,0,0.06)' : borderPulse === 'miss' ? 'rgba(255,80,80,0.06)' : undefined

  return (
    <div
      style={{
        position: 'relative',
        background: bgTint ?? C.surface2,
        border: `1px solid ${borderColor}`,
        borderRadius: 4,
        padding: 14,
        opacity: isBusted ? 0.6 : 1,
        boxShadow: entry.isMe ? '0 0 15px rgba(195,244,0,0.15)' : 'none',
        transition: `opacity 300ms ${EASE_OUT_SPRING}, border-color 300ms ${EASE_OUT_SPRING}, background 300ms ${EASE_OUT_SPRING}`,
      }}
    >
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, borderRadius: '4px 0 0 4px', background: isBusted || entry.slip.legs.some(l => l.status === 'miss') || borderPulse === 'miss' ? C.red : entry.isMe ? C.lime : 'transparent', transition: `background 300ms ${EASE_OUT_SPRING}` }} />

      {/* Header: name + dashes + multiplier */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingLeft: 4 }}>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: isBusted ? C.mutedAlt : C.white, textDecoration: isBusted ? 'line-through' : 'none', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {entry.member.name}
        </span>
        {entry.rank === 1 && !isBusted && (
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 9, color: C.limeDarker, background: C.lime, borderRadius: 2, padding: '2px 5px', letterSpacing: '0.8px', flexShrink: 0 }}>LEADER</span>
        )}
        <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
          {entry.slip.legs.map((l, i) => (
            <div key={i} style={{ width: 20, height: 7, borderRadius: 2, background: l.status === 'hit' ? C.lime : l.status === 'miss' ? C.red : C.card, border: l.status === 'pending' ? `1px solid ${C.borderAccent}` : 'none', transition: `background 300ms ${EASE_OUT_SPRING}` }} />
          ))}
        </div>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: isBusted ? C.mutedAlt : entry.isMe ? C.lime : C.white, flexShrink: 0, minWidth: 44, textAlign: 'right' }}>
          {isBusted ? 'Bust' : `x${entry.mult.toFixed(2)}`}
        </span>
      </div>

      {/* Legs — always expanded */}
      <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, padding: 9, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {entry.slip.legs.map((leg, i) =>
          entry.isMe ? (
            <button key={i} onClick={() => onLegToggle(entry.slip.id, i)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}>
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

      {Object.keys(groups).length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {Object.entries(groups).map(([emoji, memberIds]) => {
            const mine = memberIds.includes(myMemberId)
            return (
              <button key={emoji} type="button" onClick={() => onToggleSlipReaction(entry.slip.id, emoji)}
                style={{ background: mine ? C.limeDarker : C.surface2, border: `1px solid ${mine ? C.lime : C.border}`, borderRadius: 4, padding: '2px 6px', cursor: 'pointer', fontFamily: SF, fontSize: 11, color: C.text, display: 'flex', alignItems: 'center', gap: 3, transition: 'border-color 120ms' }}>
                {emoji} <span style={{ color: mine ? C.lime : C.muted }}>{memberIds.length}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PlayerStatsView({ slips, members }: { slips: Slip[]; members: Member[] }) {
  const membersById = new Map(members.map(m => [m.id, m]))
  const trackedSlips = slips.filter(s => s.legs.some(l => l.tracking))
  if (trackedSlips.length === 0) {
    return (
      <div style={{ padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ fontFamily: SF, fontSize: 28, marginBottom: 8 }}>📊</div>
        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 15, color: C.white, marginBottom: 4 }}>No player props yet</div>
        <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Player tracking shows here when squad submits prop bets.</div>
      </div>
    )
  }
  return (
    <div style={{ padding: '12px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {trackedSlips.map(slip => {
        const member = membersById.get(slip.member_id)
        const trackedLegs = slip.legs.filter(l => l.tracking)
        return (
          <div key={slip.id} style={{ background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: 12 }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white, marginBottom: 8 }}>{member?.name ?? 'Unknown'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {trackedLegs.map((leg, i) => (
                <div key={i}>
                  <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, marginBottom: 4 }}>{leg.text}</div>
                  <TrackingProgress leg={leg} />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

let toastCounter = 0

export default function RoomHome({
  room, members, slips, myUserId,
  onAddSlip, onSettle, onLegToggle, onLeave,
  settling, chatProps, chatUnreadCount,
  slipReactions, onToggleSlipReaction,
}: RoomHomeProps) {
  const { match } = room
  const [activeTab, setActiveTab] = useState<ActiveTab>('slips')
  const [statsView, setStatsView] = useState<StatsView>('game')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatSending, setChatSending] = useState(false)
  const [chatSendError, setChatSendError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const touchStartX = useRef(0)

  // Track previous leg statuses per slip for animation + toasts
  const prevLegStatusesRef = useRef<Record<string, string[]>>({})
  // Track previous scores for goal toast
  const prevHomeScore = useRef(match.homeScore)
  const prevAwayScore = useRef(match.awayScore)

  // Capture previous leg statuses snapshot before render
  const currentLegSnapshot: Record<string, string[]> = {}
  for (const slip of slips) {
    currentLegSnapshot[slip.id] = slip.legs.map(l => l.status)
  }

  useEffect(() => {
    const membersById = new Map(members.map(m => [m.id, m]))
    const prev = prevLegStatusesRef.current

    // Detect leg status changes for toasts
    for (const slip of slips) {
      const prevStatuses = prev[slip.id] ?? []
      const currentStatuses = slip.legs.map(l => l.status)
      for (let i = 0; i < currentStatuses.length; i++) {
        if (prevStatuses[i] !== 'pending') continue
        if (currentStatuses[i] === 'hit') {
          const memberName = membersById.get(slip.member_id)?.name ?? 'Someone'
          pushToast(`✓ HIT — ${slip.legs[i].text} · ${memberName}`, 'lime')
        } else if (currentStatuses[i] === 'miss') {
          const memberName = membersById.get(slip.member_id)?.name ?? 'Someone'
          pushToast(`✗ MISS — ${slip.legs[i].text} · ${memberName}`, 'red')
        }
      }
    }

    // Detect score change for goal toast
    if (match.homeScore !== prevHomeScore.current || match.awayScore !== prevAwayScore.current) {
      const scoringTeam = match.homeScore > prevHomeScore.current ? match.homeCode : match.awayCode
      const sport = match.sport
      const icon = sport === 'basketball' ? '🏀' : '⚽'
      pushToast(`${icon} Goal — ${scoringTeam} ${match.homeScore}-${match.awayScore}`, 'neutral')
      prevHomeScore.current = match.homeScore
      prevAwayScore.current = match.awayScore
    }

    prevLegStatusesRef.current = currentLegSnapshot
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slips, match.homeScore, match.awayScore])

  function pushToast(text: string, color: Toast['color']) {
    const id = ++toastCounter
    setToasts(prev => [...prev, { id, text, color, exiting: false }])
    // Start exit animation 180ms before removal
    setTimeout(() => setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t)), 3820)
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  const handleChatSend = async () => {
    const text = chatInput.trim()
    if (!text || chatSending) return
    setChatSendError(null)
    setChatSending(true)
    try {
      await chatProps.onSendMessage(text)
      setChatInput('')
    } catch (err) {
      setChatSendError(err instanceof Error ? err.message : 'Failed to send')
    } finally {
      setChatSending(false)
    }
  }

  const isHost = room.host_user_id === myUserId
  const myMember = members.find(m => m.user_id === myUserId)
  const myMemberId = myMember?.id ?? ''
  const hasMySlip = slips.some(s => s.member_id === myMemberId)
  const isFinal = match.time < 0

  const leaderboard: LeaderboardEntry[] = members
    .reduce<Omit<LeaderboardEntry, 'rank'>[]>((acc, m) => {
      const slip = slips.find(s => s.member_id === m.id)
      if (!slip) return acc
      const mult = calcMultiplier(slip.legs)
      const status = calcStatus(slip.legs)
      acc.push({ member: m, slip, mult, status, potential: slip.wager * mult, isMe: m.user_id === myUserId })
      return acc
    }, [])
    .sort((a, b) => a.status === 'busted' && b.status !== 'busted' ? 1 : b.status === 'busted' && a.status !== 'busted' ? -1 : b.mult - a.mult)
    .map((e, i) => ({ ...e, rank: e.status === 'busted' ? null : i + 1 }))

  const squadPot = slips.reduce((s, slip) => s + slip.wager, 0)
  const activeRunners = slips.filter(s => calcStatus(s.legs) !== 'busted').length

  const handleTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX }
  const handleTouchEnd = (e: React.TouchEvent) => {
    const delta = touchStartX.current - e.changedTouches[0].clientX
    const current = TABS.indexOf(activeTab)
    if (delta > 50 && current < TABS.length - 1) {
      const next = TABS[current + 1]
      if (next === 'stats') setStatsView('game')
      setActiveTab(next)
    }
    if (delta < -50 && current > 0) {
      const prev = TABS[current - 1]
      if (prev === 'stats') setStatsView('game')
      setActiveTab(prev)
    }
  }

  const handleShare = () => {
    const url = `${window.location.origin}/?code=${room.code}`
    if (navigator.share) void navigator.share({ title: 'Join my Banker room', url })
    else void navigator.clipboard?.writeText(url)
  }

  const toastBg = (color: Toast['color']) =>
    color === 'lime' ? '#1a2e00' : color === 'red' ? '#2e0a0a' : C.surface2
  const toastBorder = (color: Toast['color']) =>
    color === 'lime' ? C.lime : color === 'red' ? C.red : C.borderAccent
  const toastTextColor = (color: Toast['color']) =>
    color === 'lime' ? C.lime : color === 'red' ? C.red : C.white

  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes toast-in {
            from { transform: translateY(-12px); opacity: 0; }
            to   { transform: translateY(0);     opacity: 1; }
          }
          @keyframes toast-out {
            from { transform: translateY(0);     opacity: 1; }
            to   { transform: translateY(-8px);  opacity: 0; }
          }
          .toast-entering { animation: toast-in  220ms ${EASE_OUT_SPRING} both; }
          .toast-exiting  { animation: toast-out 160ms ${EASE_OUT_FAST}   both; }
        }
        @media (prefers-reduced-motion: reduce) {
          .toast-entering { animation: none; }
          .toast-exiting  { opacity: 0; }
        }
        .action-btn:active {
          transform: scale(0.97);
          transition: transform 80ms ${EASE_OUT_FAST} !important;
        }
      `}</style>

      {/* Toast stack */}
      <div style={{ position: 'fixed', top: 80, left: 0, right: 0, zIndex: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, pointerEvents: 'none', padding: '0 24px' }}>
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={toast.exiting ? 'toast-exiting' : 'toast-entering'}
            style={{ width: '100%', maxWidth: 430, background: toastBg(toast.color), border: `1px solid ${toastBorder(toast.color)}`, borderRadius: 4, padding: '10px 14px', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.6px', color: toastTextColor(toast.color), textTransform: 'uppercase' }}
          >
            {toast.text}
          </div>
        ))}
      </div>

      {/* Header — fixed */}
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 60, height: 72, display: 'flex', alignItems: 'center', padding: '0 24px', borderBottom: `1px solid ${C.border}`, background: C.bg, gap: 12 }}>
        <button type="button" onClick={() => setLeaveOpen(true)}
          style={{ flexShrink: 0, background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px', cursor: 'pointer', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.red, letterSpacing: '0.6px', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          LEAVE
        </button>
        <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 'calc(100% - 200px)', pointerEvents: 'none' }}>
          {room.name}
        </span>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={handleShare}
          style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 1v7M3 4l3-3 3 3M2 9h8" stroke={C.mutedAlt} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.mutedAlt, letterSpacing: '0.6px', textTransform: 'uppercase', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {String(room.code)}
          </span>
        </button>
      </div>

      {/* Spacer for fixed header */}
      <div style={{ height: 72 }} />

      {/* Score card + squad pot + tabs — all sticky together as one block */}
      <div style={{ position: 'sticky', top: 72, zIndex: 50, background: C.bg }}>
        <LiveGameCard
          match={match}
          onOpenStats={() => { setStatsView('game'); setActiveTab('stats') }}
          isHost={isHost}
          onSettle={onSettle}
          settling={settling}
        />
        <div style={{ margin: '8px 24px 0', background: C.lime, borderRadius: 4, padding: 16, display: 'flex', justifyContent: 'space-between' }}>
          <div>
            <Label style={{ color: C.limeDark, display: 'block', marginBottom: 4 }}>SQUAD POT</Label>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.limeDark }}>${squadPot.toFixed(2)}</span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <Label style={{ color: C.limeDark, display: 'block', marginBottom: 4 }}>ACTIVE RUNNERS</Label>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.limeDark }}>{activeRunners} / {members.length}</span>
          </div>
        </div>

        {/* Tab bar */}
        <div style={{ borderBottom: `1px solid ${C.border}`, padding: '10px 24px' }}>
          <div style={{ display: 'flex', width: '100%', background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: 3, gap: 3 }}>
            {TABS.map(tab => {
              const isActive = activeTab === tab
              const labels = { slips: 'SLIPS', stats: 'STATS', chat: 'CHAT' }
              return (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                  style={{
                    flex: 1, padding: '8px 0',
                    background: isActive ? C.lime : 'transparent',
                    border: 'none', borderRadius: 4, cursor: 'pointer',
                    fontFamily: SF, fontWeight: 700, fontSize: 11,
                    letterSpacing: '0.8px',
                    color: isActive ? C.limeDark : C.mutedAlt,
                    textTransform: 'uppercase',
                    transition: `background 150ms ${EASE_OUT_FAST}, color 150ms ${EASE_OUT_FAST}`,
                    position: 'relative',
                  }}
                >
                  {labels[tab]}
                  {chatUnreadCount > 0 && tab === 'chat' && !isActive && (
                    <span style={{ position: 'absolute', top: 4, right: 8, width: 6, height: 6, borderRadius: '50%', background: C.lime }} />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>{/* end sticky block */}

      {/* Swipeable content area */}
      <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} style={{ paddingBottom: 96 }}>

        {/* SLIPS TAB */}
        {activeTab === 'slips' && (
          <div style={{ padding: '16px 24px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {leaderboard.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textAlign: 'center', padding: '48px 24px' }}>
                <div style={{ fontFamily: SF, fontSize: 32 }}>👀</div>
                <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>You&apos;re watching empty-handed</div>
                <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>Add your slip to get in the game.</div>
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
                  prevLegStatuses={prevLegStatusesRef.current[entry.slip.id] ?? entry.slip.legs.map(l => l.status)}
                />
              ))
            )}
          </div>
        )}

        {/* STATS TAB */}
        {activeTab === 'stats' && (
          <div>
            {statsView === 'game' ? (
              <div style={{ margin: '12px 0 0' }}>
                <MatchStatsSheet match={match} open inline onClose={() => setActiveTab('slips')} />
              </div>
            ) : (
              <PlayerStatsView slips={slips} members={members} />
            )}
          </div>
        )}

        {/* CHAT TAB */}
        {activeTab === 'chat' && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <GroupChat
              messages={chatProps.messages}
              reactions={chatProps.reactions}
              members={chatProps.members}
              myMemberId={chatProps.myMemberId}
              onSendMessage={chatProps.onSendMessage}
              onToggleReaction={chatProps.onToggleReaction}
              hideInput
              input={chatInput}
              onInputChange={setChatInput}
              onSend={handleChatSend}
              sending={chatSending}
              sendError={chatSendError}
            />
          </div>
        )}
      </div>

      {/* Per-tab bottom actions */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(19,19,19,0.96)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: `1px solid ${C.border}`, padding: '12px 24px 24px', zIndex: 100 }}>
        {activeTab === 'slips' && !hasMySlip && (
          <button type="button" className="action-btn" onClick={onAddSlip}
            style={{ width: '100%', height: 48, background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.limeDark, textTransform: 'uppercase', transition: `transform 120ms ${EASE_OUT_SPRING}` }}>
            {isFinal ? '+ ADD SLIP' : '+ ADD SLIP NOW'}
          </button>
        )}

        {activeTab === 'stats' && (
          <div style={{ display: 'flex', gap: 8 }}>
            {(['game', 'player'] as StatsView[]).map(v => (
              <button key={v} type="button" onClick={() => setStatsView(v)}
                style={{
                  flex: 1, height: 48,
                  background: statsView === v ? C.lime : 'transparent',
                  border: `1px solid ${statsView === v ? C.lime : C.border}`,
                  borderRadius: 4, cursor: 'pointer',
                  fontFamily: SF, fontWeight: 700, fontSize: 11,
                  letterSpacing: '0.8px',
                  color: statsView === v ? C.limeDark : C.mutedAlt,
                  textTransform: 'uppercase',
                  transition: `background 150ms ${EASE_OUT_FAST}, color 150ms ${EASE_OUT_FAST}`,
                }}>
                {v === 'player' ? 'PLAYER STATS' : 'GAME STATS'}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'chat' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {chatSendError && (
              <div style={{ position: 'absolute', bottom: '100%', left: 24, right: 24, padding: '6px 12px', background: '#3a1a1a', border: `1px solid #7a2a2a`, borderRadius: 4, marginBottom: 4 }}>
                <span style={{ fontFamily: SF, fontSize: 12, color: '#ff6b6b' }}>{chatSendError}</span>
              </div>
            )}
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleChatSend() } }}
              placeholder="Message group…"
              maxLength={500}
              style={{ flex: 1, height: 48, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: '0 12px', fontFamily: SF, fontSize: 16, color: C.text, outline: 'none' }}
            />
            <button type="button" onClick={() => void handleChatSend()} disabled={!chatInput.trim() || chatSending} aria-label="Send message"
              style={{ width: 48, height: 48, background: (chatInput.trim() && !chatSending) ? C.lime : C.surface, border: 'none', borderRadius: 4, cursor: (chatInput.trim() && !chatSending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0, transition: 'background 120ms' }}>
              ↑
            </button>
          </div>
        )}

        {/* Invisible spacer when SLIPS tab has a slip — keeps layout stable */}
        {activeTab === 'slips' && hasMySlip && (
          <div style={{ height: 48 }} />
        )}
      </div>

      {/* Leave confirmation */}
      {leaveOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 300, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center' }} onClick={() => setLeaveOpen(false)}>
          <div style={{ width: '100%', maxWidth: 430, background: C.surface, borderTop: `1px solid ${C.border}`, borderRadius: '8px 8px 0 0', padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }} onClick={e => e.stopPropagation()}>
            {isHost ? (
              <>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>End the session?</span>
                <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>
                  This will settle the lobby and show everyone their results.
                </span>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" onClick={() => setLeaveOpen(false)}
                    style={{ flex: 1, padding: '14px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>
                    CANCEL
                  </button>
                  <button type="button" onClick={() => { setLeaveOpen(false); void onSettle().then(onLeave) }}
                    style={{ flex: 1, padding: '14px 0', background: C.red, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: '#1a0000', textTransform: 'uppercase' }}>
                    SETTLE & LEAVE
                  </button>
                </div>
              </>
            ) : (
              <>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>Leave room?</span>
                <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>
                  You can rejoin with code <strong style={{ color: C.white }}>{room.code}</strong> if you change your mind.
                </span>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" onClick={() => setLeaveOpen(false)}
                    style={{ flex: 1, padding: '14px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>
                    STAY
                  </button>
                  <button type="button" onClick={onLeave}
                    style={{ flex: 1, padding: '14px 0', background: C.red, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: '#1a0000', textTransform: 'uppercase' }}>
                    LEAVE
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
