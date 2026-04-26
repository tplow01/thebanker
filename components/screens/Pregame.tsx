'use client'

import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Room, Member } from '@/types'

interface PregameProps {
  room: Room
  members: Member[]
  myUserId: string
  onStartSession: () => Promise<void>
  starting: boolean
}

export default function Pregame({ room, members, myUserId, onStartSession, starting }: PregameProps) {
  const canStart = members.length >= 2
  const isHost = room.host_user_id === myUserId

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: 'Join my Banker room', text: `Use code ${room.code} to join!` })
    } else {
      navigator.clipboard?.writeText(room.code)
      alert('Code copied!')
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: 96 }}>
      <div style={{ height: 56, borderBottom: `1px solid ${C.border}` }} />

      {/* Code card */}
      <div
        style={{
          margin: '16px 24px 0',
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 4,
          padding: 25,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div>
          <Label style={{ display: 'block', textAlign: 'center', marginBottom: 8 }}>SESSION CODE</Label>
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              padding: '12px 13px 13.8px',
              textAlign: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 48, color: C.lime, letterSpacing: '9.6px' }}>
              {room.code}
            </span>
          </div>
        </div>
        <button
          onClick={handleShare}
          style={{
            width: '100%',
            padding: '16px 24px',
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
          SHARE CODE
        </button>
      </div>

      {/* Squad list */}
      <div
        style={{
          margin: '24px 24px 0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>
          SQUAD ({members.length}/12)
        </span>
        <Label style={{ color: canStart ? C.lime : C.mutedAlt }}>{canStart ? 'READY' : 'WAITING'}</Label>
      </div>

      <div style={{ height: 1, background: C.border, margin: '12px 24px' }} />

      <div style={{ margin: '0 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {members.map((m) => (
          <div
            key={m.id}
            style={{
              position: 'relative',
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              height: 74,
              display: 'flex',
              alignItems: 'center',
              padding: '0 16px 0 24px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: 4,
                background: m.is_host ? C.lime : C.mutedAlt,
              }}
            />
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: C.surface2,
                marginRight: 16,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.mutedAlt }}>
                {m.name[0].toUpperCase()}
              </span>
            </div>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white, flex: 1 }}>
              {m.name}
              {m.user_id === myUserId ? ' (YOU)' : ''}
            </span>
            <div
              style={{
                background: m.is_host ? C.lime : C.surface2,
                border: m.is_host ? 'none' : `1px solid ${C.borderAccent}`,
                borderRadius: 4,
                padding: '5px 8px',
              }}
            >
              <span
                style={{
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 11,
                  color: m.is_host ? C.limeDark : C.mutedAlt,
                  letterSpacing: '1.2px',
                }}
              >
                {m.is_host ? 'HOST' : 'PLAYER'}
              </span>
            </div>
          </div>
        ))}

        {Array.from({ length: Math.max(0, 3 - members.length) }).map((_, i) => (
          <div
            key={i}
            style={{
              background: '#0e0e0e',
              border: `1px dashed ${C.border}`,
              borderRadius: 2,
              height: 74,
              opacity: 0.7,
              display: 'flex',
              alignItems: 'center',
              padding: '0 16px',
            }}
          >
            <div style={{ width: 40, height: 40, borderRadius: 12, background: '#1c1b1b', marginRight: 16, flexShrink: 0 }} />
            <span style={{ fontFamily: SF, fontSize: 14, color: '#656464' }}>Waiting for member...</span>
          </div>
        ))}
      </div>

      {/* Start session (host only) */}
      {isHost && (
        <div style={{ margin: '16px 24px 0' }}>
          <button
            onClick={canStart ? onStartSession : undefined}
            disabled={!canStart || starting}
            style={{
              width: '100%',
              padding: '17px 25px',
              background: 'transparent',
              border: `1px solid ${canStart ? C.lime : '#8e9379'}`,
              borderRadius: 4,
              cursor: canStart ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: canStart ? C.lime : C.white,
              textTransform: 'uppercase',
              opacity: starting ? 0.6 : 1,
            }}
          >
            {starting
              ? 'STARTING...'
              : canStart
              ? 'START SESSION →'
              : `NEED ${2 - members.length} MORE TO START`}
          </button>
        </div>
      )}

      {!isHost && (
        <div style={{ margin: '16px 24px 0', textAlign: 'center' }}>
          <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
            Waiting for the host to start the session...
          </span>
        </div>
      )}

      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: C.bg,
          borderTop: `1px solid ${C.border}`,
          padding: '16px 24px',
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <div
            style={{
              flex: 1,
              height: 48,
              background: C.surface2,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.mutedAlt }}>
              LOBBY
            </span>
          </div>
          <div
            style={{
              flex: 1,
              height: 48,
              background: C.surface2,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.mutedAlt }}>
              {room.name}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
