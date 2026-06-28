'use client'

import { useState } from 'react'
import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'

interface JoinCreateProps {
  defaultName: string
  initialCode?: string
  onJoin: (code: string, name: string) => Promise<void>
  onCreate: (name: string) => void
}

export default function JoinCreate({ defaultName, initialCode, onJoin, onCreate }: JoinCreateProps) {
  const [name, setName] = useState(defaultName)
  const [code, setCode] = useState(initialCode?.replace(/\D/g, '').slice(0, 6) ?? '')
  const [nameError, setNameError] = useState('')
  const [codeError, setCodeError] = useState('')
  const [joining, setJoining] = useState(false)
  const handleJoin = async () => {
    if (!name.trim()) { setNameError('Enter your name first'); return }
    if (code.length !== 6) { setCodeError('Enter a 6-digit code'); return }
    setJoining(true)
    setNameError('')
    setCodeError('')
    try {
      await onJoin(code, name.trim())
    } catch {
      setCodeError('Room not found or full')
      setJoining(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: C.bg,
        display: 'flex',
        justifyContent: 'center',
        padding: 'max(40px, env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Brand zone — top-anchored so the screen reads as a front door, not a floating form.
            Logo drops in above the tagline later; reserved slot keeps spacing stable. */}
        <div style={{ marginBottom: 6 }}>
          {/* BRAND_MARK_SLOT — logo goes here */}
          <p style={{ fontFamily: SF, fontSize: 16, lineHeight: 1.45, color: C.mutedAlt, margin: 0, maxWidth: 300 }}>
            Drop your slip. Watch it live with the squad. Settle up when the whistle blows.
          </p>
        </div>

        {/* Name field */}
        <div>
          <Label style={{ display: 'block', marginBottom: 8 }}>YOUR NAME</Label>
          <div
            style={{
              background: C.card,
              border: `1px solid ${nameError ? C.red : C.border}`,
              borderRadius: 4,
              padding: '12px 16px',
            }}
          >
            <input
              value={name}
              onChange={e => { setName(e.target.value); setNameError('') }}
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
          {nameError && (
            <p style={{ fontFamily: SF, fontSize: 12, color: C.red, marginTop: 6 }}>
              {nameError}
            </p>
          )}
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
              Got a code from your host? Drop it in.
            </p>
          </div>

          <div style={{ marginTop: 8 }}>
            <Label style={{ display: 'block', textAlign: 'center', marginBottom: 8 }}>
              SESSION CODE
            </Label>
            <div
              style={{
                background: C.card,
                border: `1px solid ${codeError ? C.red : C.border}`,
                borderRadius: 4,
                padding: '12px 14px',
              }}
            >
              <input
                value={code}
                onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setCodeError('') }}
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
            {codeError && (
              <p style={{ fontFamily: SF, fontSize: 12, color: C.red, textAlign: 'center', marginTop: 6 }}>
                {codeError}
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
              transition: `background 150ms ${E.pop}, color 150ms ${E.pop}, opacity 150ms ${E.pop}`,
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
          onClick={() => {
            if (!name.trim()) { setNameError('Enter your name first'); return }
            onCreate(name.trim())
          }}
          style={{
            width: '100%',
            padding: '16px 24px',
            background: C.lime,
            border: `1px solid ${C.lime}`,
            borderRadius: 4,
            cursor: 'pointer',
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: '0.96px',
            color: C.limeDark,
            textTransform: 'uppercase',
            transition: `background 150ms ${E.pop}, color 150ms ${E.pop}`,
          }}
        >
          BEGIN NEW SESSION →
        </button>
        <p style={{ fontFamily: SF, fontSize: 12, color: C.muted, textAlign: 'center', margin: 0 }}>
          Start a room and invite your mates with a code.
        </p>
      </div>
    </div>
  )
}
