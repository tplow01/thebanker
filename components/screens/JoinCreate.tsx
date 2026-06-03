'use client'

import { useState } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import { hasSeenTooltip, markTooltipSeen } from '@/lib/tooltips'

interface JoinCreateProps {
  defaultName: string
  initialCode?: string
  onJoin: (code: string, name: string) => Promise<void>
  onCreate: (name: string) => void
}

export default function JoinCreate({ defaultName, initialCode, onJoin, onCreate }: JoinCreateProps) {
  const [name, setName] = useState(defaultName)
  const [code, setCode] = useState(initialCode?.replace(/\D/g, '').slice(0, 6) ?? '')
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)
  const [showJoinTip, setShowJoinTip] = useState(() => !hasSeenTooltip('joinTooltip'))

  const dismissJoinTip = () => {
    markTooltipSeen('joinTooltip')
    setShowJoinTip(false)
  }

  const handleJoin = async () => {
    if (!name.trim()) { setError('Enter your name first'); return }
    if (code.length !== 6) { setError('Enter a 6-digit code'); return }
    setJoining(true)
    setError('')
    try {
      await onJoin(code, name.trim())
    } catch {
      setError('Room not found or full')
      setJoining(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: C.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 24px',
      }}
    >
      <div style={{ width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Name field */}
        <div>
          <Label style={{ display: 'block', marginBottom: 8 }}>YOUR NAME</Label>
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              padding: '12px 16px',
            }}
          >
            <input
              value={name}
              onChange={e => { setName(e.target.value); setError('') }}
              placeholder="e.g. J. Smith"
              maxLength={20}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 18,
                color: C.white,
              }}
            />
          </div>
        </div>

        {/* Join card */}
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, margin: 0 }}>
              JOIN ROOM
            </h1>
            <p style={{ fontFamily: SF, fontSize: 14, color: C.muted, margin: '4px 0 0' }}>
              Got a code? Drop it in and jump in.
            </p>
          </div>

          <div style={{ marginTop: 8 }}>
            {showJoinTip && (
              <button
                type="button"
                onClick={dismissJoinTip}
                style={{
                  width: '100%',
                  background: C.surface2,
                  border: `1px solid ${C.borderAccent}`,
                  borderRadius: 4,
                  padding: '10px 14px',
                  marginBottom: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, lineHeight: 1.5, display: 'block' }}>
                  👋 <strong style={{ color: C.white }}>First time?</strong> Enter the 6-digit code your host shared in the group chat.
                </span>
                <span style={{ fontFamily: SF, fontSize: 10, color: C.limeOutline, marginTop: 4, display: 'block' }}>
                  Tap to dismiss
                </span>
              </button>
            )}
            <Label style={{ display: 'block', textAlign: 'center', marginBottom: 8 }}>
              SESSION CODE
            </Label>
            <div
              style={{
                background: C.card,
                border: `1px solid ${error ? C.red : C.border}`,
                borderRadius: 4,
                padding: '12px 14px',
              }}
            >
              <input
                value={code}
                onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); dismissJoinTip() }}
                placeholder="123456"
                maxLength={6}
                inputMode="numeric"
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 48,
                  color: C.lime,
                  letterSpacing: '9.6px',
                  textAlign: 'center',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            {error && (
              <p style={{ fontFamily: SF, fontSize: 12, color: C.red, textAlign: 'center', marginTop: 6 }}>
                {error}
              </p>
            )}
          </div>

          <button
            onClick={handleJoin}
            disabled={joining}
            style={{
              width: '100%',
              padding: '16px 24px',
              background: code.length === 6 && name.trim() ? C.lime : C.surface2,
              border: 'none',
              borderRadius: 4,
              cursor: code.length === 6 && name.trim() ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: code.length === 6 && name.trim() ? C.limeDark : C.mutedAlt,
              textTransform: 'uppercase',
              opacity: joining ? 0.6 : 1,
              transition: 'background 150ms ease, color 150ms ease, opacity 150ms ease',
            }}
          >
            {joining ? 'JOINING...' : 'ENTER LOBBY →'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ flex: 1, height: 1, background: C.border }} />
          <Label style={{ color: C.muted }}>OR</Label>
          <div style={{ flex: 1, height: 1, background: C.border }} />
        </div>

        <button
          type="button"
          onClick={() => onCreate(name.trim() || 'You')}
          style={{
            width: '100%',
            padding: '16px 24px',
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
            transition: 'border-color 150ms ease, color 150ms ease',
          }}
        >
          BEGIN NEW SESSION →
        </button>
      </div>
    </div>
  )
}
