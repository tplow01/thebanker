'use client'

import { useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Room, Member, Slip } from '@/types'
import ChatDrawer from '@/components/chat/ChatDrawer'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'

interface PregameProps {
  room: Room
  members: Member[]
  slips: Slip[]
  myUserId: string
  onStartSession: () => Promise<void>
  onCancel: () => void
  onAddSlip: () => void
  starting: boolean
  chatProps: ChatDrawerProps
  chatUnreadCount: number
  onOpenChat: () => void
  hostHasSlip: boolean
  myMemberId: string
}

export default function Pregame({ room, members, slips, myUserId, onStartSession, onCancel, onAddSlip, starting, chatProps, chatUnreadCount, onOpenChat, hostHasSlip, myMemberId }: PregameProps) {
  const isHost = room.host_user_id === myUserId
  const canStart = members.length >= 2
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    void navigator.clipboard?.writeText(room.code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  const realSlips = slips.filter(s => !s.is_prediction)
  const potTotal = realSlips.reduce((sum, s) => sum + (s.wager ?? 0), 0)
  const potLabel = `$${Number.isInteger(potTotal) ? potTotal : potTotal.toFixed(2)}`
  const slipsIn = realSlips.length

  const handleShare = () => {
    const url = `${window.location.origin}/?code=${room.code}`
    if (navigator.share) {
      void navigator.share({ title: 'Join my Bank', url })
    } else {
      void navigator.clipboard?.writeText(url)
    }
  }

  return (
    <div className="h-dvh" style={{ display: 'flex', flexDirection: 'column', background: C.bg, overflow: 'hidden' }}>

      {/* Header */}
      <div style={{
        flexShrink: 0,
        position: 'relative',
        height: 56,
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        borderBottom: `1px solid ${C.border}`,
      }}>
        <button
          type="button"
          onClick={() => setLeaveOpen(true)}
          style={{ background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, padding: '8px 12px', cursor: 'pointer', fontFamily: SF, fontSize: 10, fontWeight: 700, color: C.red, letterSpacing: '0.6px', textTransform: 'uppercase', flexShrink: 0 }}
        >
          LEAVE
        </button>
        <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 'calc(100% - 140px)', pointerEvents: 'none' }}>
          {room.name}
        </span>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>

        {/* Session code */}
        <div style={{
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 4,
          padding: '14px 16px',
        }}>
          <Label style={{ display: 'block', textAlign: 'center', marginBottom: 10 }}>SESSION CODE</Label>
          <div style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 13px',
            textAlign: 'center',
            marginBottom: 12,
          }}>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 44, color: C.lime, letterSpacing: '8px' }}>
              {room.code}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={handleShare}
              style={{
                flex: 3,
                padding: '13px 0',
                background: 'transparent',
                border: `1px solid ${C.limeOutline}`,
                borderRadius: 4,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: '0.96px',
                color: C.white,
                textTransform: 'uppercase',
              }}
            >
              SHARE WITH SQUAD →
            </button>
            <button
              onClick={handleCopy}
              style={{
                flex: 1,
                padding: '13px 0',
                background: copied ? C.surface2 : 'transparent',
                border: `1px solid ${copied ? C.lime : C.border}`,
                borderRadius: 4,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                color: copied ? C.lime : C.mutedAlt,
                letterSpacing: '0.6px',
                transition: `background 150ms ${E.pop}, border-color 150ms ${E.pop}, color 150ms ${E.pop}`,
              }}
            >
              {copied ? 'COPIED' : 'COPY'}
            </button>
          </div>
        </div>

        {/* Room pot — the stake builds as slips land */}
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: '14px 16px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <Label style={{ display: 'block', marginBottom: 6 }}>POT</Label>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, lineHeight: 1, letterSpacing: '-0.96px', color: potTotal > 0 ? C.white : C.mutedAlt, fontVariantNumeric: 'tabular-nums' }}>
              {potLabel}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <Label style={{ display: 'block', marginBottom: 6 }}>SLIPS IN</Label>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, lineHeight: 1, color: C.white, fontVariantNumeric: 'tabular-nums' }}>
              {slipsIn} <span style={{ color: C.mutedAlt, fontWeight: 400 }}>/ {members.length}</span>
            </span>
          </div>
        </div>

        {/* Members */}
        <div style={{ paddingBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>
              LOBBY ({members.length}/12)
            </span>
            <Label style={{ color: canStart ? C.lime : C.mutedAlt }}>
              {canStart ? 'READY' : 'WAITING'}
            </Label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {members.map(m => (
              <div
                key={m.id}
                style={{
                  position: 'relative',
                  background: C.surface,
                  border: `1px solid ${m.is_host ? C.borderAccent : C.border}`,
                  borderRadius: 4,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px',
                  overflow: 'hidden',
                }}
              >
                <div style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  background: C.surface2,
                  marginRight: 12,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 15, color: C.mutedAlt }}>
                    {m.name[0].toUpperCase()}
                  </span>
                </div>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {m.name}{m.user_id === myUserId ? ' (YOU)' : ''}
                </span>
                <div style={{
                  background: m.is_host ? C.lime : C.surface2,
                  border: m.is_host ? 'none' : `1px solid ${C.borderAccent}`,
                  borderRadius: 3,
                  padding: '4px 8px',
                }}>
                  <span style={{
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 12,
                    color: m.is_host ? C.limeDark : C.mutedAlt,
                    letterSpacing: '0.8px',
                  }}>
                    {m.is_host ? 'HOST' : 'PLAYER'}
                  </span>
                </div>
              </div>
            ))}

            {/* Ghost seats fill the sparse lobby so it reads as "room for more,
                invite them" rather than an empty gap. Capped at 4; fades out as the
                room fills (1 member → 4 seats, 5+ → none). */}
            {Array.from({ length: Math.min(4, Math.max(0, 5 - members.length)) }).map((_, i) => (
              <div
                key={i}
                style={{
                  border: `1px dashed ${C.borderAccent}`,
                  borderRadius: 4,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px 0 20px',
                  gap: 12,
                  overflow: 'hidden',
                }}
              >
                <div style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  border: `1px dashed ${C.borderAccent}`,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <span style={{ fontFamily: SF, fontSize: 18, color: C.mutedAlt, opacity: 0.55, lineHeight: 1 }}>+</span>
                </div>
                <span style={{ fontFamily: SF, fontSize: 13, fontWeight: 600, color: C.mutedAlt, opacity: 0.8 }}>
                  Open seat — waiting to join
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Sticky bottom actions */}
      <div style={{
        flexShrink: 0,
        background: C.bg,
        borderTop: `1px solid ${C.border}`,
        padding: '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={onOpenChat}
            style={{
              flex: 1,
              padding: '13px 0',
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
                  top: -4,
                  right: -4,
                  background: '#22c55e',
                  borderRadius: '50%',
                  width: 10,
                  height: 10,
                  pointerEvents: 'none',
                }}
              />
            )}
          </button>
          <button
            onClick={onAddSlip}
            style={{
              flex: 1,
              padding: '13px 0',
              background: hostHasSlip ? 'transparent' : C.lime,
              border: hostHasSlip ? `1px solid ${C.border}` : 'none',
              borderRadius: 4,
              cursor: 'pointer',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.8px',
              color: hostHasSlip ? C.mutedAlt : C.limeDark,
              textTransform: 'uppercase',
            }}
          >
            {hostHasSlip ? '✓ SLIP IN' : '+ ADD SLIP'}
          </button>
        </div>

        {isHost ? (
          <button
            onClick={canStart ? onStartSession : undefined}
            disabled={!canStart || starting}
            style={{
              width: '100%',
              padding: '15px 24px',
              background: canStart ? C.lime : 'transparent',
              border: `1px solid ${canStart ? C.lime : C.border}`,
              borderRadius: 4,
              cursor: canStart && !starting ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: canStart ? C.limeDark : C.mutedAlt,
              textTransform: 'uppercase',
              opacity: starting ? 0.6 : 1,
            }}
          >
            {starting ? 'STARTING...' : members.length < 2 ? `NEED ${2 - members.length} MORE TO START` : 'START SESSION →'}
          </button>
        ) : (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
              Waiting for the host to start...
            </span>
          </div>
        )}
      </div>

      <ChatDrawer {...chatProps} onLeave={() => setLeaveOpen(true)} onShareCode={handleShare} groupOnly />

      {/* Leave confirmation */}
      {leaveOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            zIndex: 300,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            alignItems: 'center',
          }}
          onClick={() => setLeaveOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 430,
              background: C.surface,
              borderTop: `1px solid ${C.border}`,
              borderRadius: '8px 8px 0 0',
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
            onClick={e => e.stopPropagation()}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>
              Leave lobby?
            </span>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>
              You can rejoin with code <strong style={{ color: C.white }}>{room.code}</strong> if you change your mind.
            </span>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setLeaveOpen(false)}
                style={{
                  flex: 1,
                  padding: '14px 0',
                  background: 'transparent',
                  border: `1px solid ${C.border}`,
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: '0.8px',
                  color: C.mutedAlt,
                  textTransform: 'uppercase',
                }}
              >
                STAY
              </button>
              <button
                type="button"
                onClick={onCancel}
                style={{
                  flex: 1,
                  padding: '14px 0',
                  background: C.red,
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: '0.8px',
                  color: '#1a0000',
                  textTransform: 'uppercase',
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
