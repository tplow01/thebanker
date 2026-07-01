'use client'

import { useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import ReactionPicker from '@/components/chat/ReactionPicker'
import type { Moment, MomentReaction, MomentType } from '@/types'

interface Props {
  moments: Moment[]
  momentReactions: MomentReaction[]
  myMemberId: string
  onToggleReaction: (momentId: string, emoji: string) => Promise<void>
}

// Accent + short type label per moment type — no glyphs. A word in the accent
// colour reads faster at a glance than an icon.
const STYLE: Record<MomentType, { accent: string; label: string }> = {
  leg_hit:     { accent: C.lime,    label: 'HIT' },
  slip_bust:   { accent: C.red,     label: 'BUST' },
  near_miss:   { accent: C.warning, label: '1 LEG AWAY' },
  lead_change: { accent: C.lime,    label: 'NEW LEADER' },
  kickoff:     { accent: C.muted,   label: 'KICK-OFF' },
  final:       { accent: C.muted,   label: 'FULL-TIME' },
}

function timeAgo(iso: string): string {
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (secs < 10) return 'now'
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h`
}

function MomentCard({ moment, reactions, myMemberId, onToggleReaction, isNewest }: {
  moment: Moment
  reactions: MomentReaction[]
  myMemberId: string
  onToggleReaction: (momentId: string, emoji: string) => Promise<void>
  isNewest: boolean
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const s = STYLE[moment.type] ?? STYLE.kickoff
  const groups = reactions.reduce<Record<string, string[]>>((acc, r) => {
    (acc[r.emoji] ??= []).push(r.member_id)
    return acc
  }, {})

  return (
    <div style={{
      background: C.surface2,
      border: `1px solid ${C.borderAccent}`,
      borderLeft: `3px solid ${s.accent}`,
      borderRadius: 4,
      padding: '11px 12px',
      animation: isNewest ? `moment-in 0.4s ${E.spring}` : undefined,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flexShrink: 0, fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', color: s.accent }}>{s.label}</span>
        <span style={{ flex: 1, minWidth: 0, fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white, lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{moment.title}</span>
        <span style={{ flexShrink: 0, fontFamily: SF, fontSize: 10, color: C.muted }}>{timeAgo(moment.created_at)}</span>
      </div>
      {moment.body && (
        <div style={{ fontFamily: SF, fontSize: 12.5, color: C.mutedAlt, lineHeight: 1.4, marginTop: 3 }}>{moment.body}</div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 9, position: 'relative' }}>
        {Object.entries(groups).map(([emoji, ids]) => {
          const mine = ids.includes(myMemberId)
          return (
            <button key={emoji} type="button" onClick={() => onToggleReaction(moment.id, emoji)}
              style={{ background: mine ? C.limeDarker : C.card, border: `1px solid ${mine ? C.lime : C.border}`, borderRadius: 9999, padding: '3px 8px', cursor: 'pointer', fontFamily: SF, fontSize: 12, color: C.text, display: 'flex', alignItems: 'center', gap: 4, transition: 'border-color 120ms' }}>
              {emoji} <span style={{ fontWeight: 700, fontSize: 11, color: mine ? C.lime : C.muted }}>{ids.length}</span>
            </button>
          )
        })}
        <div style={{ position: 'relative' }}>
          <button type="button" onClick={() => setPickerOpen(v => !v)}
            style={{ width: 26, height: 24, display: 'grid', placeItems: 'center', background: 'transparent', border: `1px dashed ${C.border}`, borderRadius: 9999, cursor: 'pointer', fontFamily: SF, fontSize: 13, color: C.muted }}>
            +
          </button>
          {pickerOpen && (
            <ReactionPicker
              onPick={emoji => { onToggleReaction(moment.id, emoji); setPickerOpen(false) }}
              onDismiss={() => setPickerOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default function MomentsFeed({ moments, momentReactions, myMemberId, onToggleReaction }: Props) {
  if (moments.length === 0) return null
  const byMoment = momentReactions.reduce<Record<string, MomentReaction[]>>((acc, r) => {
    (acc[r.moment_id] ??= []).push(r)
    return acc
  }, {})

  return (
    <div style={{ marginBottom: 20 }}>
      <style>{`@media (prefers-reduced-motion: no-preference){@keyframes moment-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}}`}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontFamily: SF, fontSize: 11, color: C.limeOutline, letterSpacing: '0.96px', fontWeight: 700, textTransform: 'uppercase' }}>Moments</span>
        <span style={{ width: 6, height: 6, borderRadius: 9999, background: C.lime }} />
        <span style={{ fontFamily: SF, fontSize: 11, color: C.muted }}>live</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {moments.map((m, i) => (
          <MomentCard key={m.id} moment={m} reactions={byMoment[m.id] ?? []} myMemberId={myMemberId} onToggleReaction={onToggleReaction} isNewest={i === 0} />
        ))}
      </div>
    </div>
  )
}
