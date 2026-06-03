'use client'

import { useState, useEffect, useRef } from 'react'
import { C, SF } from '@/lib/tokens'
import LiveGameCard from '@/components/ui/LiveGameCard'
import type { Match, LegStatus, LegPickType } from '@/types'

// ─── Shared mock data ────────────────────────────────────────────────────────

const BASE_MATCH: Match = {
  sport: 'soccer',
  competition: 'Premier League',
  time: 45,
  homeCode: 'ARS',
  homeName: 'Arsenal',
  homeScore: 0,
  awayCode: 'CHE',
  awayName: 'Chelsea',
  awayScore: 0,
  stats: [
    ['poss', '58 - 42'],
    ['shotsontarget', '4 - 2'],
    ['totalshots', '7 - 4'],
    ['cornerkicks', '3 - 1'],
  ],
}

// ─── Toast demo ──────────────────────────────────────────────────────────────

interface ToastItem { id: number; text: string; color: 'lime' | 'red' | 'neutral'; exiting: boolean }
let toastId = 0
const EASE_OUT_SPRING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_OUT_FAST   = 'cubic-bezier(0, 0, 0.3, 1)'

function ToastDemo() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  function push(text: string, color: ToastItem['color']) {
    const id = ++toastId
    setToasts(p => [...p, { id, text, color, exiting: false }])
    setTimeout(() => setToasts(p => p.map(t => t.id === id ? { ...t, exiting: true } : t)), 3820)
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000)
  }

  const bg = (c: ToastItem['color']) => c === 'lime' ? '#1a2e00' : c === 'red' ? '#2e0a0a' : C.surface2
  const border = (c: ToastItem['color']) => c === 'lime' ? C.lime : c === 'red' ? C.red : C.borderAccent
  const textColor = (c: ToastItem['color']) => c === 'lime' ? C.lime : c === 'red' ? C.red : C.white

  return (
    <Section title="Toasts — enter slides down, exit slides up + fades">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes toast-in  { from { transform: translateY(-12px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
          @keyframes toast-out { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-8px); opacity: 0; } }
          .toast-entering { animation: toast-in  220ms ${EASE_OUT_SPRING} both; }
          .toast-exiting  { animation: toast-out 160ms ${EASE_OUT_FAST}   both; }
        }
        @media (prefers-reduced-motion: reduce) {
          .toast-entering, .toast-exiting { animation: none; }
        }
      `}</style>

      {/* Live toast stack */}
      <div style={{ minHeight: 80 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {toasts.map(t => (
            <div key={t.id} className={t.exiting ? 'toast-exiting' : 'toast-entering'} style={{ background: bg(t.color), border: `1px solid ${border(t.color)}`, borderRadius: 4, padding: '10px 14px', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.6px', color: textColor(t.color), textTransform: 'uppercase' }}>
              {t.text}
            </div>
          ))}
          {toasts.length === 0 && (
            <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, padding: '8px 0' }}>Tap a button below to fire a toast</div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <Btn label="⚽ Goal toast" onClick={() => push('⚽ Goal — ARS 1-0', 'neutral')} />
        <Btn label="✓ Leg hit toast" color="lime" onClick={() => push('✓ HIT — Saka to score · Thomas', 'lime')} />
        <Btn label="✗ Leg miss toast" color="red" onClick={() => push('✗ MISS — Saka to score · Thomas', 'red')} />
      </div>
    </Section>
  )
}

// ─── Score animation demo ─────────────────────────────────────────────────────

function ScoreAnimationDemo() {
  const [match, setMatch] = useState<Match>({ ...BASE_MATCH })
  const [settling, setSettling] = useState(false)

  function scoreHome() {
    setMatch(m => ({ ...m, homeScore: m.homeScore + 1 }))
  }
  function scoreAway() {
    setMatch(m => ({ ...m, awayScore: m.awayScore + 1 }))
  }
  function goFinal() {
    setMatch(m => ({ ...m, time: -1 }))
  }
  function goLive() {
    setMatch(m => ({ ...m, time: 45, homeScore: 0, awayScore: 0 }))
  }

  const handleSettle = async () => {
    setSettling(true)
    await new Promise(r => setTimeout(r, 1500))
    setSettling(false)
    alert('Settled!')
  }

  return (
    <Section title="Score Card — animations + SETTLE button">
      <LiveGameCard
        match={match}
        onOpenStats={() => {}}
        isHost
        onSettle={handleSettle}
        settling={settling}
      />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <Btn label="⚽ Home goal" onClick={scoreHome} />
        <Btn label="⚽ Away goal" onClick={scoreAway} />
        <Btn label="→ FINAL" onClick={goFinal} />
        <Btn label="↺ Reset to LIVE" onClick={goLive} />
      </div>
      <Note>Watch: digit scales 1.3× + turns lime on goal. Card border flashes lime. SETTLE button appears at FINAL.</Note>
    </Section>
  )
}

// ─── Leg hit / miss card animation ───────────────────────────────────────────

function LegCardDemo() {
  const [legs, setLegs] = useState<{ text: string; odds: string; status: LegStatus; pickType: LegPickType }[]>([
    { text: 'Bukayo Saka to score anytime', odds: '+180', status: 'pending', pickType: 'player' },
    { text: 'Arsenal to win', odds: '-115', status: 'pending', pickType: 'team' },
    { text: 'Over 2.5 goals', odds: '-108', status: 'pending', pickType: 'team' },
  ])

  const prevStatuses = useRef(legs.map(l => l.status))
  const [borderPulse, setBorderPulse] = useState<'hit' | 'miss' | null>(null)

  useEffect(() => {
    const cur = legs.map(l => l.status)
    let changed: 'hit' | 'miss' | null = null
    for (let i = 0; i < cur.length; i++) {
      if (prevStatuses.current[i] === 'pending' && cur[i] === 'hit') { changed = 'hit'; break }
      if (prevStatuses.current[i] === 'pending' && cur[i] === 'miss') { changed = 'miss'; break }
    }
    prevStatuses.current = cur
    if (changed) {
      setBorderPulse(changed)
      const t = setTimeout(() => setBorderPulse(null), 1200)
      return () => clearTimeout(t)
    }
  }, [legs])

  function hitLeg(i: number) { setLegs(p => p.map((l, idx) => idx === i ? { ...l, status: 'hit' as const } : l)) }
  function missLeg(i: number) { setLegs(p => p.map((l, idx) => idx === i ? { ...l, status: 'miss' as const } : l)) }
  function resetLegs() {
    prevStatuses.current = legs.map(() => 'pending')
    setLegs(p => p.map(l => ({ ...l, status: 'pending' as const })))
    setBorderPulse(null)
  }

  const borderColor = borderPulse === 'hit' ? C.lime : borderPulse === 'miss' ? C.red : C.borderAccent
  const bgTint = borderPulse === 'hit' ? 'rgba(195,244,0,0.06)' : borderPulse === 'miss' ? 'rgba(255,80,80,0.06)' : undefined

  return (
    <Section title="Leg Hit / Miss — card border + dash animation">
      {/* Slip card replica */}
      <div style={{ background: bgTint ?? C.surface2, border: `1px solid ${borderColor}`, borderRadius: 4, padding: 14, transition: 'border-color 300ms ease, background 300ms ease', position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, borderRadius: '4px 0 0 4px', background: (legs.some(l => l.status === 'miss') || borderPulse === 'miss') ? C.red : C.lime, transition: `background 300ms ${EASE_OUT_SPRING}` }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingLeft: 4 }}>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: C.white, flex: 1 }}>Thomas</span>
          <div style={{ display: 'flex', gap: 3 }}>
            {legs.map((l, i) => (
              <div key={i} style={{ width: 20, height: 7, borderRadius: 2, background: l.status === 'hit' ? C.lime : l.status === 'miss' ? C.red : C.card, border: l.status === 'pending' ? `1px solid ${C.borderAccent}` : 'none', transition: 'background 300ms ease' }} />
            ))}
          </div>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: C.lime }}>x3.42</span>
        </div>
        <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, padding: 9, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {legs.map((l, i) => {
            const icons = { hit: '✓', miss: '✗', pending: '○' } as const
            const colors = { hit: C.lime, miss: C.red, pending: C.mutedAlt } as const
            return (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <span style={{ color: colors[l.status], fontSize: 12, width: 14, flexShrink: 0, paddingTop: 2 }}>{icons[l.status]}</span>
                <span style={{ fontFamily: SF, fontSize: 14, color: l.status === 'miss' ? C.red : l.status === 'pending' ? C.mutedAlt : C.white, flex: 1 }}>{l.text}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Controls */}
      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {legs.map((l, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Leg {i + 1}: {l.text}</span>
            <Btn label="✓ Hit" color="lime" disabled={l.status !== 'pending'} onClick={() => hitLeg(i)} />
            <Btn label="✗ Miss" color="red" disabled={l.status !== 'pending'} onClick={() => missLeg(i)} />
          </div>
        ))}
        <Btn label="↺ Reset all to pending" onClick={resetLegs} />
      </div>
      <Note>Watch: card border + background pulse on hit (lime) or miss (red). Header dashes flip color instantly.</Note>
    </Section>
  )
}

// ─── Leave sheet demo ─────────────────────────────────────────────────────────

function LeaveSheetDemo() {
  const [open, setOpen] = useState(false)
  const [isHost, setIsHost] = useState(true)

  return (
    <Section title="Leave Confirmation Sheet">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Btn label="Host — LEAVE" color="red" onClick={() => { setIsHost(true); setOpen(true) }} />
        <Btn label="Guest — LEAVE" color="red" onClick={() => { setIsHost(false); setOpen(true) }} />
      </div>
      <Note>Host sees "End the session? This will settle the lobby." Guest sees simple "Leave room?"</Note>

      {open && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 300, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center' }} onClick={() => setOpen(false)}>
          <div style={{ width: '100%', maxWidth: 430, background: C.surface, borderTop: `1px solid ${C.border}`, borderRadius: '8px 8px 0 0', padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }} onClick={e => e.stopPropagation()}>
            {isHost ? (
              <>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>End the session?</span>
                <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>This will settle the lobby and show everyone their results.</span>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" onClick={() => setOpen(false)} style={{ flex: 1, padding: '14px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>CANCEL</button>
                  <button type="button" onClick={() => { setOpen(false); alert('Settle & Leave triggered!') }} style={{ flex: 1, padding: '14px 0', background: C.red, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: '#1a0000', textTransform: 'uppercase' }}>SETTLE & LEAVE</button>
                </div>
              </>
            ) : (
              <>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>Leave room?</span>
                <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt, lineHeight: 1.5 }}>You can rejoin with code <strong style={{ color: C.white }}>ABC123</strong> if you change your mind.</span>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" onClick={() => setOpen(false)} style={{ flex: 1, padding: '14px 0', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.mutedAlt, textTransform: 'uppercase' }}>STAY</button>
                  <button type="button" onClick={() => { setOpen(false); alert('Left!') }} style={{ flex: 1, padding: '14px 0', background: C.red, border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: '#1a0000', textTransform: 'uppercase' }}>LEAVE</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Section>
  )
}

// ─── Shared UI primitives ─────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ borderBottom: `1px solid ${C.border}`, padding: '24px 24px 28px' }}>
      <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, letterSpacing: '1px', color: C.mutedAlt, textTransform: 'uppercase', marginBottom: 16 }}>{title}</div>
      {children}
    </div>
  )
}

function Btn({ label, onClick, color, disabled }: { label: string; onClick: () => void; color?: 'lime' | 'red'; disabled?: boolean }) {
  const bg = disabled ? C.surface2 : color === 'lime' ? C.lime : color === 'red' ? C.redDark : C.surface2
  const border = color === 'lime' ? C.lime : color === 'red' ? C.red : C.borderAccent
  const textCol = disabled ? C.mutedAlt : color === 'lime' ? C.limeDark : color === 'red' ? C.red : C.text
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{ padding: '8px 14px', background: bg, border: `1px solid ${border}`, borderRadius: 4, cursor: disabled ? 'default' : 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 11, letterSpacing: '0.8px', color: textCol, textTransform: 'uppercase', whiteSpace: 'nowrap', opacity: disabled ? 0.4 : 1 }}>
      {label}
    </button>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 10, fontFamily: SF, fontSize: 12, color: C.mutedAlt, lineHeight: 1.5 }}>
      {children}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TestAnimationsPage() {
  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: C.bg, borderBottom: `1px solid ${C.border}`, padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>Sprint 3 Animations</span>
        <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '3px 8px', letterSpacing: '0.6px' }}>TEST SCREEN</span>
      </div>

      <ScoreAnimationDemo />
      <LegCardDemo />
      <ToastDemo />
      <LeaveSheetDemo />
    </div>
  )
}
