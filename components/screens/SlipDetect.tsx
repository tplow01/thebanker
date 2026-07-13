'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { C, SF, E, R } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Game, Leg, Match } from '@/types'
import { calcMultiplier } from '@/lib/helpers'
import { UNKNOWN_FIXTURE, legMatchup } from '@/lib/slips/gameAssignment'
import {
  fetchAllGames,
  encodeSlipImage,
  detectSlipGames,
  autoRoomName,
  gameToMatch,
  stampLegGame,
  type DetectedGame,
} from '@/lib/slipStart'

export interface SlipCreatePayload {
  games: Game[]
  roomName: string
  slip: { legs: Leg[]; wager: number; notes: string; mult: number; sportsbook?: string; games: Match[] }
}

interface SlipDetectProps {
  file: File
  onBack: () => void
  onManual: () => void
  onCreate: (payload: SlipCreatePayload) => Promise<void>
}

interface ParsedSlipResult {
  legs: Leg[]
  wager?: number | null
  sportsbook?: string
  betType?: string
}

/** Unmatched legs grouped by their matchup hint (or lone group when none). */
interface UnmatchedGroup {
  key: string
  label: string
  legIdx: number[]
}

function groupUnmatched(legs: Leg[], unmatchedIdx: number[]): UnmatchedGroup[] {
  const groups = new Map<string, UnmatchedGroup>()
  for (const i of unmatchedIdx) {
    const m = legMatchup(legs[i])
    const key = m ? `${m.home} v ${m.away}`.toLowerCase() : `leg:${i}`
    const label = m ? `${m.home} v ${m.away}` : legs[i].text
    const g = groups.get(key)
    if (g) g.legIdx.push(i)
    else groups.set(key, { key, label, legIdx: [i] })
  }
  return Array.from(groups.values())
}

export default function SlipDetect({ file, onBack, onManual, onCreate }: SlipDetectProps) {
  const [phase, setPhase] = useState<'parsing' | 'ready' | 'error'>('parsing')
  const [errorMsg, setErrorMsg] = useState('')
  const [parsed, setParsed] = useState<ParsedSlipResult | null>(null)
  const [allGames, setAllGames] = useState<Game[]>([])
  const [matched, setMatched] = useState<DetectedGame[]>([])
  const [unmatched, setUnmatched] = useState<UnmatchedGroup[]>([])
  const [chosen, setChosen] = useState<Map<string, Game>>(new Map()) // group key → game
  const [chooserFor, setChooserFor] = useState<UnmatchedGroup | null>(null)
  const [chooserSearch, setChooserSearch] = useState('')
  const [name, setName] = useState('')
  const [editingName, setEditingName] = useState(false)
  const nameDirty = useRef(false)
  const [creating, setCreating] = useState(false)
  const startedRef = useRef(false)

  // Parse the slip + load the board once.
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    let cancelled = false
    ;(async () => {
      try {
        const [{ base64, mediaType }, games] = await Promise.all([
          encodeSlipImage(file),
          fetchAllGames(),
        ])
        const res = await fetch('/api/parse-slip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base64, mediaType }),
        })
        const result = await res.json()
        if (!res.ok || !Array.isArray(result.legs) || result.legs.length === 0) {
          throw new Error(result.error ?? "Couldn't read that one. Try a cleaner screenshot or pick games manually.")
        }
        if (cancelled) return
        const legs = result.legs as Leg[]
        const detection = detectSlipGames(legs, games)
        setParsed(result as ParsedSlipResult)
        setAllGames(games)
        setMatched(detection.matched)
        setUnmatched(groupUnmatched(legs, detection.unmatchedIdx))
        setPhase('ready')
      } catch (err) {
        if (cancelled) return
        setErrorMsg(err instanceof Error ? err.message : 'Something went wrong reading the slip.')
        setPhase('error')
      }
    })()
    return () => { cancelled = true }
  }, [file])

  const roomGamesList = useMemo(() => {
    const byId = new Map<string, Game>()
    for (const { game } of matched) byId.set(game.id, game)
    for (const g of chosen.values()) byId.set(g.id, g)
    return Array.from(byId.values())
  }, [matched, chosen])

  // Auto-name follows the detected games until the host edits it.
  useEffect(() => {
    if (!nameDirty.current) setName(autoRoomName(roomGamesList))
  }, [roomGamesList])

  const legs = parsed?.legs ?? []
  const mult = useMemo(() => calcMultiplier(legs), [legs])

  const legCountFor = (gameId: string): number => {
    const m = matched.find(d => d.game.id === gameId)
    let n = m ? m.legIdx.length : 0
    for (const [key, g] of chosen) {
      if (g.id === gameId) n += unmatched.find(u => u.key === key)?.legIdx.length ?? 0
    }
    return n
  }

  const handleCreate = async () => {
    if (roomGamesList.length === 0 || creating) return
    setCreating(true)
    try {
      // Stamp every leg with its game; unresolved legs stay pending forever
      // rather than borrowing another game's result.
      const legToGame = new Map<number, Game>()
      for (const d of matched) for (const i of d.legIdx) legToGame.set(i, d.game)
      for (const u of unmatched) {
        const g = chosen.get(u.key)
        if (g) for (const i of u.legIdx) legToGame.set(i, g)
      }
      const stamped = legs.map((leg, i) => {
        const g = legToGame.get(i)
        if (g) return stampLegGame(leg, gameToMatch(g))
        return { ...leg, fixtureId: UNKNOWN_FIXTURE, needsReview: true, reviewReason: leg.reviewReason ?? 'Could not match this leg to a tracked game.' }
      })
      await onCreate({
        games: roomGamesList,
        roomName: name.trim() || autoRoomName(roomGamesList),
        slip: {
          legs: stamped,
          wager: parsed?.wager ?? 0,
          notes: '',
          mult,
          sportsbook: parsed?.sportsbook,
          games: roomGamesList.map(gameToMatch),
        },
      })
    } finally {
      setCreating(false)
    }
  }

  const boardStyle = (ambig: boolean): React.CSSProperties => ({
    background: ambig ? C.warningDark : C.surface2,
    border: `1px solid ${ambig ? 'rgba(244,209,122,0.4)' : C.borderAccent}`,
    borderRadius: 4,
    padding: '13px 16px',
    marginBottom: 8,
  })

  const chooserGames = allGames.filter(g => {
    if (!chooserSearch) return true
    const q = chooserSearch.toLowerCase()
    return [g.homeName, g.awayName, g.homeCode, g.awayCode, g.competition].some(s => s.toLowerCase().includes(q))
  })

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg }}>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes sd-pop { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
          .sd-board { animation: sd-pop 300ms ${E.pop} both; }
          .sd-board:nth-of-type(2) { animation-delay: 90ms; }
          .sd-board:nth-of-type(3) { animation-delay: 180ms; }
          @keyframes sd-shimmer { 0% { opacity: 0.45; } 50% { opacity: 0.85; } 100% { opacity: 0.45; } }
          .sd-shimmer { animation: sd-shimmer 1.3s ${E.spring} infinite; }
        }
      `}</style>

      {/* Nav */}
      <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}>←</button>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>YOUR GAMES</span>
      </div>

      {/* ── Parsing ── */}
      {phase === 'parsing' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 20px 56px', gap: 8 }}>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, letterSpacing: '-0.4px', marginBottom: 16 }}>Reading your slip…</div>
          {[0, 1, 2].map(i => (
            <div key={i} className="sd-shimmer" style={{ height: 64, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4 }} />
          ))}
        </div>
      )}

      {/* ── Error ── */}
      {phase === 'error' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 20px 56px' }}>
          <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white, letterSpacing: '-0.4px' }}>Couldn&apos;t read that one</div>
          <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, marginTop: 8, lineHeight: 1.5 }}>{errorMsg}</div>
          <button
            onClick={onBack}
            style={{ marginTop: 24, width: '100%', background: C.lime, border: 'none', borderRadius: 4, padding: 16, fontFamily: SF, fontWeight: 700, fontSize: 13, letterSpacing: '0.8px', color: C.limeDark, textTransform: 'uppercase', cursor: 'pointer' }}
          >
            TRY ANOTHER PHOTO
          </button>
          <button
            onClick={onManual}
            style={{ marginTop: 10, width: '100%', background: 'transparent', border: `1px solid ${C.limeOutline}`, borderRadius: 4, padding: 15, fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.8px', color: C.white, textTransform: 'uppercase', cursor: 'pointer' }}
          >
            PICK GAMES MANUALLY
          </button>
        </div>
      )}

      {/* ── Ready ── */}
      {phase === 'ready' && parsed && (
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '0 20px 24px' }}>
          <div style={{ padding: '22px 0 16px' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.white, letterSpacing: '-0.7px', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ color: C.lime }}>{roomGamesList.length} {roomGamesList.length === 1 ? 'game' : 'games'}</span> found
            </div>
          </div>

          {/* Slip artifact */}
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, overflow: 'hidden', marginBottom: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: C.white }}>
                {legs.length}-leg {parsed.betType === 'single' ? 'single' : 'parlay'}
                {parsed.sportsbook && parsed.sportsbook !== 'Unknown' && (
                  <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.5px', color: C.mutedAlt, background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 3, padding: '2px 5px', marginLeft: 8, verticalAlign: 2, textTransform: 'uppercase' }}>
                    {parsed.sportsbook}
                  </span>
                )}
              </span>
              {mult > 1 && (
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums' }}>×{mult.toFixed(1)}</span>
              )}
            </div>
            <div style={{ background: C.card, padding: '10px 14px' }}>
              {legs.map((leg, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', fontSize: 12, fontFamily: SF, color: C.text, borderTop: i > 0 ? `1px solid ${C.border}` : 'none' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span style={{ color: C.mutedAlt, marginRight: 7 }}>○</span>{leg.text}
                  </span>
                  {leg.odds && leg.odds !== 'N/A' && (
                    <span style={{ color: C.mutedAlt, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{leg.odds}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Games */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Label>GAMES</Label>
            <div style={{ flex: 1, height: 1, background: C.border }} />
          </div>

          {roomGamesList.map(game => (
            <div key={game.id} className="sd-board" style={{ ...boardStyle(false), display: 'grid', gridTemplateColumns: '1fr auto 1fr auto', alignItems: 'center', columnGap: 14 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white, letterSpacing: '-0.3px' }}>{game.homeCode}</span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, color: C.mutedAlt }}>{game.live ? `${game.homeScore}–${game.awayScore}` : '@'}</span>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white, letterSpacing: '-0.3px', textAlign: 'right' }}>{game.awayCode}</span>
              <span style={{ gridRow: '1 / 3', fontFamily: SF, fontSize: 9, fontWeight: 700, letterSpacing: '0.6px', color: C.lime, background: C.limeDarker, border: `1px solid ${C.limeDark}`, borderRadius: 3, padding: '3px 7px', textTransform: 'uppercase' }}>
                MATCHED
              </span>
              <span style={{ gridColumn: '1 / 4', fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 5, fontVariantNumeric: 'tabular-nums' }}>
                {game.competition} · {game.live ? game.time : game.startDate ? new Date(game.startDate).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''} · {legCountFor(game.id)} {legCountFor(game.id) === 1 ? 'leg' : 'legs'}
              </span>
            </div>
          ))}

          {unmatched.filter(u => !chosen.has(u.key)).map(u => (
            <div key={u.key} className="sd-board" style={{ ...boardStyle(true), display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', columnGap: 14 }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 15, color: C.warning }}>Which game is this from?</span>
              <button
                onClick={() => { setChooserFor(u); setChooserSearch('') }}
                style={{ gridRow: '1 / 3', background: 'transparent', border: `1px solid ${C.warning}`, borderRadius: 4, color: C.warning, fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', padding: '9px 13px', textTransform: 'uppercase', cursor: 'pointer' }}
              >
                CHOOSE
              </button>
              <span style={{ fontFamily: SF, fontSize: 11, color: C.warning, marginTop: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                &ldquo;{u.label}&rdquo; · {u.legIdx.length} {u.legIdx.length === 1 ? 'leg' : 'legs'}
              </span>
            </div>
          ))}

          {/* Session name */}
          <div style={{ margin: '16px 0 20px' }}>
            <Label>SESSION NAME</Label>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '13px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8 }}>
              {editingName ? (
                <input
                  value={name}
                  autoFocus
                  maxLength={30}
                  onChange={e => { nameDirty.current = true; setName(e.target.value) }}
                  onBlur={() => setEditingName(false)}
                  onKeyDown={e => { if (e.key === 'Enter') setEditingName(false) }}
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontWeight: 700, fontSize: 19, color: C.white, letterSpacing: '-0.3px' }}
                />
              ) : (
                <>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 19, color: C.white, letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums' }}>{name}</span>
                  <button
                    onClick={() => setEditingName(true)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontSize: 10, fontWeight: 700, letterSpacing: '0.8px', color: C.limeOutline, textTransform: 'uppercase', padding: 0 }}
                  >
                    EDIT
                  </button>
                </>
              )}
            </div>
          </div>

          <button
            onClick={handleCreate}
            disabled={roomGamesList.length === 0 || creating}
            style={{
              marginTop: 'auto',
              width: '100%',
              background: roomGamesList.length === 0 || creating ? C.surface2 : C.lime,
              border: 'none',
              borderRadius: 4,
              padding: 17,
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: '1px',
              color: roomGamesList.length === 0 || creating ? C.mutedAlt : C.limeDark,
              textTransform: 'uppercase',
              cursor: roomGamesList.length === 0 || creating ? 'default' : 'pointer',
            }}
          >
            {creating ? 'CREATING…' : 'CREATE ROOM →'}
          </button>
        </div>
      )}

      {/* ── Game chooser sheet ── */}
      {chooserFor && (
        <div
          role="presentation"
          onClick={() => setChooserFor(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.62)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose game"
            onClick={e => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 430, maxHeight: '80vh', overflowY: 'auto', background: C.bg, borderTop: `1px solid ${C.borderAccent}`, borderRadius: `${R.sheet}px ${R.sheet}px 0 0`, padding: '0 20px 28px' }}
          >
            <div style={{ padding: '12px 0 0', display: 'flex', justifyContent: 'center' }}>
              <div style={{ width: 42, height: 4, borderRadius: 8, background: C.borderAccent }} />
            </div>
            <div style={{ padding: '14px 0 12px' }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>WHICH GAME?</span>
              <div style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>&ldquo;{chooserFor.label}&rdquo;</div>
            </div>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ color: C.mutedAlt, fontSize: 14, lineHeight: 1 }}>⌕</span>
              <input
                value={chooserSearch}
                onChange={e => setChooserSearch(e.target.value)}
                placeholder="Search teams…"
                style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontSize: 16, color: C.white }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {chooserGames.slice(0, 40).map(g => (
                <button
                  key={g.id}
                  onClick={() => {
                    setChosen(prev => new Map(prev).set(chooserFor.key, g))
                    setChooserFor(null)
                  }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '12px 14px', borderRadius: 4, border: `1px solid ${C.borderAccent}`, background: C.surface2, cursor: 'pointer', textAlign: 'left' }}
                >
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.white }}>{g.homeCode} – {g.awayCode}</span>
                  <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>{g.competition}</span>
                </button>
              ))}
              {chooserGames.length === 0 && (
                <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, textAlign: 'center', padding: 24 }}>No games match.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
