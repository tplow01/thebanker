'use client'

import { useState, useEffect } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Room, Member } from '@/types'
import ChatDrawer from '@/components/chat/ChatDrawer'
import type { ChatDrawerProps } from '@/components/chat/ChatDrawer'

interface PregameProps {
  room: Room
  members: Member[]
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

function formatKickoff(startDate?: string): string {
  if (!startDate) return ''
  const date = new Date(startDate)
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  const t = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (date.toDateString() === now.toDateString()) return `Today · ${t}`
  if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow · ${t}`
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ` · ${t}`
}

function formLetterColor(letter: string, colors: { lime: string; mutedAlt: string; red: string }): string {
  if (letter === 'W') return colors.lime
  if (letter === 'L') return colors.red
  return colors.mutedAlt
}

export default function Pregame({ room, members, myUserId, onStartSession, onCancel, onAddSlip, starting, chatProps, chatUnreadCount, onOpenChat, hostHasSlip, myMemberId }: PregameProps) {
  const isHost = room.host_user_id === myUserId
  const canStart = members.length >= 2 && (!isHost || hostHasSlip)
  const match = room.match
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    void navigator.clipboard?.writeText(room.code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  const [homeForm, setHomeForm] = useState('')
  const [awayForm, setAwayForm] = useState('')

  useEffect(() => {
    const homeId = match.homeProviderId
    const awayId = match.awayProviderId
    if (!homeId || !awayId) return
    let cancelled = false
    void fetch(`/api/match-form?homeId=${encodeURIComponent(homeId)}&awayId=${encodeURIComponent(awayId)}`)
      .then(r => r.ok ? r.json() : null)
      .then((data: { homeForm?: string; awayForm?: string } | null) => {
        if (!cancelled && data) {
          setHomeForm(data.homeForm ?? '')
          setAwayForm(data.awayForm ?? '')
        }
      })
      .catch(() => { /* form data unavailable — non-critical */ })

    return () => {
      cancelled = true
    }
  }, [match.homeProviderId, match.awayProviderId])

  const handleShare = () => {
    const url = `${window.location.origin}/?code=${room.code}`
    if (navigator.share) {
      void navigator.share({ title: 'Join my Banker room', url })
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
                fontSize: 16,
                color: copied ? C.lime : C.mutedAlt,
                transition: 'all 150ms ease',
              }}
            >
              {copied ? '✓' : '⎘'}
            </button>
          </div>
        </div>

        {/* Fixture card */}
        <div style={{
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 4,
          padding: '14px 16px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <Label style={{ fontSize: 10 }}>{match.competition}</Label>
            {match.startDate && (
              <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>{formatKickoff(match.startDate)}</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white, lineHeight: 1.1 }}>{match.homeCode}</div>
              <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 3 }}>{match.homeName}</div>
              {homeForm && (
                <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                  {homeForm.split('').map((letter, i) => (
                    <span key={i} style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, color: formLetterColor(letter, C) }}>{letter}</span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ padding: '3px 12px', flexShrink: 0 }}>
              <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>vs</span>
            </div>
            <div style={{ flex: 1, textAlign: 'right' }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white, lineHeight: 1.1 }}>{match.awayCode}</div>
              <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 3 }}>{match.awayName}</div>
              {awayForm && (
                <div style={{ display: 'flex', gap: 4, marginTop: 6, justifyContent: 'flex-end' }}>
                  {awayForm.split('').map((letter, i) => (
                    <span key={i} style={{ fontFamily: SF, fontWeight: 700, fontSize: 10, color: formLetterColor(letter, C) }}>{letter}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Members */}
        <div style={{ paddingBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>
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
                  border: `1px solid ${C.border}`,
                  borderRadius: 4,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px 0 20px',
                  overflow: 'hidden',
                }}
              >
                <div style={{
                  position: 'absolute',
                  left: 0, top: 0, bottom: 0,
                  width: 3,
                  background: m.is_host ? C.lime : C.border,
                }} />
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
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white, flex: 1 }}>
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
                    fontSize: 10,
                    color: m.is_host ? C.limeDark : C.mutedAlt,
                    letterSpacing: '1px',
                  }}>
                    {m.is_host ? 'HOST' : 'PLAYER'}
                  </span>
                </div>
              </div>
            ))}

            {Array.from({ length: Math.max(0, 3 - members.length) }).map((_, i) => (
              <div
                key={i}
                style={{
                  background: C.card,
                  border: `1px dashed ${C.border}`,
                  borderRadius: 4,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px',
                  gap: 12,
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div style={{ width: 36, height: 36, borderRadius: 4, background: C.surface, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ height: 10, borderRadius: 3, background: C.surface, width: '55%' }} />
                  <div style={{ height: 8, borderRadius: 3, background: C.surface, width: '35%', opacity: 0.6 }} />
                </div>
              </div>
            ))}

            {members.length < 2 && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                <div
                  style={{
                    background: C.surface2,
                    border: `1px solid ${C.borderAccent}`,
                    borderRadius: 99,
                    padding: '6px 14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.mutedAlt, opacity: 0.7 }} />
                  <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, fontWeight: 600 }}>
                    Waiting for {Math.max(0, 2 - members.length)} more to join
                  </span>
                </div>
              </div>
            )}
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
                  top: -6,
                  right: -6,
                  background: C.lime,
                  color: C.limeDark,
                  borderRadius: '50%',
                  width: 18,
                  height: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: SF,
                  fontSize: 9,
                  fontWeight: 800,
                  animation: 'chatBadgePulse 1.4s ease-in-out infinite',
                  pointerEvents: 'none',
                }}
              >
                {chatUnreadCount}
              </span>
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
            {starting
              ? 'STARTING...'
              : !hostHasSlip && isHost
                ? 'ADD YOUR SLIP TO START'
                : members.length < 2
                  ? `NEED ${2 - members.length} MORE TO START`
                  : 'START SESSION →'
            }
          </button>
        ) : (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
              Waiting for the host to start...
            </span>
          </div>
        )}
      </div>

      <ChatDrawer {...chatProps} onLeave={() => setLeaveOpen(true)} onShareCode={handleShare} />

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
