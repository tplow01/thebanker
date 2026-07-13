'use client'

import { useEffect, useRef, useState } from 'react'
import { C, SF, E } from '@/lib/tokens'

interface NewSessionForkProps {
  onSlipFile: (file: File) => void
  onManual: () => void
  onBack: () => void
}

export default function NewSessionFork({ onSlipFile, onManual, onBack }: NewSessionForkProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [board, setBoard] = useState<{ total: number; live: number } | null>(null)

  // Ticker: how many games are on the board right now. Purely ambient — hidden
  // if the fetch fails.
  useEffect(() => {
    let cancelled = false
    fetch('/api/games')
      .then(r => (r.ok ? r.json() : []))
      .then((games: { live?: boolean }[]) => {
        if (cancelled || !Array.isArray(games)) return
        setBoard({ total: games.length, live: games.filter(g => g.live).length })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const dayName = new Date().toLocaleDateString(undefined, { weekday: 'long' })

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg }}>
      {/* Nav */}
      <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}
        >
          ←
        </button>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>NEW SESSION</span>
        {board && board.live > 0 && (
          <span style={{ marginLeft: 'auto', fontFamily: SF, fontWeight: 700, fontSize: 11, letterSpacing: '0.8px', color: C.mutedAlt, display: 'flex', alignItems: 'center', gap: 5, fontVariantNumeric: 'tabular-nums' }}>
            <span className="nsf-dot" style={{ width: 5, height: 5, borderRadius: '50%', background: C.red, display: 'inline-block' }} />
            {board.live} LIVE
          </span>
        )}
      </div>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes nsf-blink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
          .nsf-dot { animation: nsf-blink 1.6s ${E.pop} infinite; }
          .nsf-arr { transition: transform 200ms ${E.pop}; }
          button:hover .nsf-arr { transform: translateX(4px); }
        }
      `}</style>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 20px 56px' }}>
        {board && (
          <div style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, letterSpacing: '0.4px', paddingBottom: 26, fontVariantNumeric: 'tabular-nums' }}>
            {dayName} · <b style={{ color: C.white, fontWeight: 700 }}>{board.total} games</b> on the board
          </div>
        )}

        {/* Slip-first CTA */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={e => {
            const f = e.target.files?.[0]
            if (f) onSlipFile(f)
            e.target.value = ''
          }}
        />
        <button
          onClick={() => fileRef.current?.click()}
          style={{ display: 'block', width: '100%', background: C.lime, border: 'none', borderRadius: 4, textAlign: 'left', cursor: 'pointer', padding: '22px 18px', position: 'relative', overflow: 'hidden' }}
        >
          <div style={{ paddingRight: 56, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontFamily: SF, fontSize: 14, fontWeight: 700, letterSpacing: '0.8px', color: '#1a2400', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
              START FROM YOUR SLIP
            </span>
            <span className="nsf-arr" style={{ fontSize: 16, color: '#1a2400', marginLeft: 'auto' }}>→</span>
          </div>
          <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 52, borderLeft: '1px dashed rgba(19,19,19,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#1a2400' }}>
            ⌞⌝
          </div>
        </button>

        {/* OR */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
          <div style={{ flex: 1, height: 1, background: C.border }} />
          <span style={{ fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '1.2px', color: '#6f6d6b' }}>OR</span>
          <div style={{ flex: 1, height: 1, background: C.border }} />
        </div>

        {/* Manual path */}
        <button
          onClick={onManual}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', background: 'transparent', border: `1px solid ${C.limeOutline}`, borderRadius: 4, padding: '17px 20px', cursor: 'pointer' }}
        >
          <span style={{ fontFamily: SF, fontSize: 13, fontWeight: 700, letterSpacing: '0.8px', color: C.white, textTransform: 'uppercase' }}>PICK GAMES MANUALLY</span>
          <span className="nsf-arr" style={{ color: C.mutedAlt, fontSize: 16 }}>→</span>
        </button>
      </div>
    </div>
  )
}
