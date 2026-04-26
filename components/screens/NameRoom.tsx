'use client'

import { useState } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'

interface NameRoomProps {
  onContinue: (roomName: string) => void
  onBack: () => void
}

export default function NameRoom({ onContinue, onBack }: NameRoomProps) {
  const [roomName, setRoomName] = useState('')
  const ready = roomName.trim().length > 0

  return (
    <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '8px 8px 8px 0' }}
        >
          ←
        </button>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>
          NAME YOUR SESSION
        </span>
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px' }}>
        <div style={{ width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div>
            <Label style={{ display: 'block', marginBottom: 8 }}>SESSION NAME</Label>
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '12px 16px',
              }}
            >
              <input
                value={roomName}
                onChange={e => setRoomName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && ready && onContinue(roomName.trim())}
                placeholder="e.g. Sunday Parlays"
                maxLength={30}
                autoFocus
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

          <button
            onClick={() => ready && onContinue(roomName.trim())}
            disabled={!ready}
            style={{
              width: '100%',
              padding: '16px 24px',
              background: ready ? C.lime : C.surface2,
              border: 'none',
              borderRadius: 4,
              cursor: ready ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: ready ? C.limeDark : C.mutedAlt,
              textTransform: 'uppercase',
            }}
          >
            PICK A GAME →
          </button>
        </div>
      </div>
    </div>
  )
}
