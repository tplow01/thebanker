'use client'

import { useState, useEffect } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Game } from '@/types'

interface GamePickerProps {
  onSelect: (game: Game, roomName: string) => void
  onBack: () => void
}

function getDayLabel(game: Game): 'Today' | 'Tomorrow' | 'Later' {
  if (game.live) return 'Today'
  if (!game.startDate) return 'Later'
  const d = new Date(game.startDate)
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (d.toDateString() === now.toDateString()) return 'Today'
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return 'Later'
}

type DayFilter = 'All' | 'Today' | 'Tomorrow'

export default function GamePicker({ onSelect, onBack }: GamePickerProps) {
  const [roomName, setRoomName] = useState('')
  const [nameError, setNameError] = useState(false)
  const [search, setSearch] = useState('')
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [activeDay, setActiveDay] = useState<DayFilter>('All')

  useEffect(() => {
    fetch('/api/games')
      .then(r => r.json())
      .then(data => { setGames(data); setLoading(false) })
      .catch(() => { setFetchError(true); setLoading(false) })
  }, [])

  const hasToday = games.some(g => getDayLabel(g) === 'Today')

  const filtered = games.filter(g => {
    if (activeDay === 'Today' && getDayLabel(g) !== 'Today') return false
    if (!search) return true
    return [g.competition, g.homeName, g.awayName, g.homeCode, g.awayCode].some(s =>
      s.toLowerCase().includes(search.toLowerCase())
    )
  })

  const handleCreate = () => {
    if (!roomName.trim()) {
      setNameError(true)
      return
    }
    if (!selectedGame) return
    onSelect(selectedGame, roomName.trim())
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg, overflow: 'hidden' }}>

      {/* ── Sticky top ── */}
      <div style={{ flexShrink: 0, background: C.bg, zIndex: 10 }}>

        {/* Nav */}
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${C.border}` }}>
          <button
            onClick={onBack}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '8px 8px 8px 0' }}
          >
            ←
          </button>
          <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>
            NEW SESSION
          </span>
        </div>

        <div style={{ padding: '16px 16px 0' }}>

          {/* Session name */}
          <div style={{ marginBottom: 20 }}>
            <Label style={{ display: 'block', marginBottom: 8 }}>SESSION NAME</Label>
            <div style={{
              background: C.card,
              border: `1.5px solid ${nameError ? C.red : C.border}`,
              borderRadius: 6,
              padding: '12px 16px',
            }}>
              <input
                value={roomName}
                onChange={e => { setRoomName(e.target.value); setNameError(false) }}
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
                  fontSize: 24,
                  color: C.white,
                  letterSpacing: '-0.3px',
                }}
              />
            </div>
            {nameError && (
              <p style={{ fontFamily: SF, fontSize: 12, color: C.red, margin: '5px 0 0' }}>
                Name your session first
              </p>
            )}
          </div>

          {/* Pick a game header + day pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <Label style={{ flexShrink: 0 }}>PICK A GAME</Label>
            <div style={{ flex: 1, height: 1, background: C.border }} />
            {!loading && !fetchError && (
              <div style={{ display: 'flex', gap: 5 }}>
                {(['All', hasToday ? 'Today' : null] as const).filter(Boolean).map(day => {
                  const active = activeDay === day
                  return (
                    <button
                      key={day as string}
                      onClick={() => setActiveDay(day as DayFilter)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 20,
                        border: `1px solid ${active ? C.lime : C.border}`,
                        background: active ? C.limeDarker : 'transparent',
                        cursor: 'pointer',
                        fontFamily: SF,
                        fontWeight: 700,
                        fontSize: 10,
                        letterSpacing: '0.5px',
                        color: active ? C.lime : C.mutedAlt,
                        flexShrink: 0,
                      }}
                    >
                      {(day as string).toUpperCase()}
                    </button>
                  )
                })}
                <button
                  style={{
                    padding: '4px 10px',
                    borderRadius: 20,
                    border: `1px solid ${C.border}`,
                    background: 'transparent',
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 10,
                    letterSpacing: '0.5px',
                    color: C.mutedAlt,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 11 }}>⊞</span> FILTERS
                </button>
              </div>
            )}
          </div>

          {/* Search */}
          <div style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '9px 14px',
            marginBottom: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            <span style={{ color: C.mutedAlt, fontSize: 14, lineHeight: 1 }}>⌕</span>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search teams or competitions..."
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontSize: 14, color: C.white }}
            />
          </div>
        </div>
      </div>

      {/* ── Scrollable fixtures ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px', paddingBottom: selectedGame ? 96 : 24 }}>

        {loading && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Loading games...</span>
          </div>
        )}
        {fetchError && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.red }}>Failed to load games. Check your connection.</span>
          </div>
        )}
        {!loading && !fetchError && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>No games found.</span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
          {filtered.map(game => {
            const sel = selectedGame?.id === game.id
            const { home: homeOdds, draw: drawOdds, away: awayOdds } = game.odds ?? {}
            const hasOdds = homeOdds || drawOdds || awayOdds

            return (
              <button
                key={game.id}
                onClick={() => setSelectedGame(prev => prev?.id === game.id ? null : game)}
                style={{
                  width: '100%',
                  background: sel ? C.limeDarker : C.surface2,
                  border: `1px solid ${sel ? C.lime : C.borderAccent}`,
                  borderTop: `${sel ? 3 : 1}px solid ${sel ? C.lime : C.borderAccent}`,
                  borderRadius: 4,
                  padding: '12px 14px',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                {/* Competition + time + checkmark */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <Label style={{ fontSize: 10 }}>{game.competition}</Label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {game.live ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: C.red }} />
                        <span style={{ fontFamily: SF, fontSize: 11, fontWeight: 700, color: C.lime }}>{game.time}</span>
                      </div>
                    ) : (
                      <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>{game.time}</span>
                    )}
                    {sel && <span style={{ color: C.lime, fontSize: 13, lineHeight: 1 }}>✓</span>}
                  </div>
                </div>

                {/* Teams */}
                <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: hasOdds ? 12 : 0 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 19, color: C.white, lineHeight: 1.1 }}>{game.homeCode}</div>
                    <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 3 }}>{game.homeName}</div>
                  </div>
                  <div style={{ padding: '3px 12px', flexShrink: 0 }}>
                    {game.live
                      ? <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: C.white }}>{game.homeScore} – {game.awayScore}</span>
                      : <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>vs</span>
                    }
                  </div>
                  <div style={{ flex: 1, textAlign: 'right' }}>
                    <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 19, color: C.white, lineHeight: 1.1 }}>{game.awayCode}</div>
                    <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 3 }}>{game.awayName}</div>
                  </div>
                </div>

                {/* Odds */}
                {hasOdds && (
                  <div style={{
                    display: 'flex',
                    gap: 6,
                    borderTop: `1px solid ${sel ? C.limeDark : C.borderAccent}`,
                    paddingTop: 10,
                  }}>
                    {[
                      { label: game.homeCode, val: homeOdds },
                      { label: 'DRW', val: drawOdds },
                      { label: game.awayCode, val: awayOdds },
                    ].filter(o => o.val).map(({ label, val }) => (
                      <div
                        key={label}
                        style={{
                          flex: 1,
                          background: C.card,
                          borderRadius: 3,
                          padding: '5px 0',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontFamily: SF, fontSize: 9, color: C.mutedAlt, letterSpacing: '0.4px', marginBottom: 2 }}>{label}</div>
                        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: C.text }}>{val}</div>
                      </div>
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Sticky footer ── */}
      {selectedGame && (
        <div style={{
          flexShrink: 0,
          background: C.surface,
          borderTop: `1px solid ${C.border}`,
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: SF, fontSize: 10, color: C.mutedAlt, letterSpacing: '0.5px', marginBottom: 3 }}>SELECTED</div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: C.white, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selectedGame.homeName} vs {selectedGame.awayName}
            </div>
          </div>
          <button
            onClick={handleCreate}
            style={{
              flexShrink: 0,
              padding: '13px 20px',
              background: C.lime,
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.8px',
              color: C.limeDark,
              textTransform: 'uppercase',
            }}
          >
            CREATE ROOM →
          </button>
        </div>
      )}
    </div>
  )
}
