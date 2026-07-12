'use client'

import { useState, useEffect, useCallback, type CSSProperties } from 'react'
import { C, SF, E } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Game } from '@/types'
import { SPORT_REGISTRY } from '@/lib/sports/registry'

interface GamePickerProps {
  onSelect: (game: Game, roomName: string) => void
  onBack: () => void
}

type DayFilter = 'All' | 'Today'
type SportFilter = 'All' | 'Soccer' | 'Basketball' | string

const SPORT_MAP: Record<string, SportFilter> = {
  soccer: 'Soccer',
  basketball: 'Basketball',
  ...Object.fromEntries(Object.values(SPORT_REGISTRY).map(cfg => [cfg.key, cfg.key])),
}

const BASE_SPORT_TABS = ['All', 'Soccer', 'Basketball'] as const
const REGISTRY_SPORT_TABS = Object.values(SPORT_REGISTRY).map(cfg => ({ key: cfg.key, label: cfg.label, icon: cfg.icon }))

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

// Format using the browser's local timezone
function formatLocalTime(game: Game): string {
  if (game.live) return game.time
  if (!game.startDate) return game.time
  const d = new Date(game.startDate)
  const dayLabel = getDayLabel(game)
  const timeStr = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  if (dayLabel === 'Today') return `Today ${timeStr}`
  if (dayLabel === 'Tomorrow') return `Tomorrow ${timeStr}`
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ` ${timeStr}`
}

/** Shimmer placeholder matching the real game-card shape. */
function GameCardSkeleton() {
  const bar = (w: string | number, h: number, extra?: CSSProperties): CSSProperties => ({
    width: w, height: h, borderRadius: 3, background: C.surface, ...extra,
  })
  return (
    <div className="gp-skeleton" style={{ width: '100%', background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="gp-shimmer" style={bar('40%', 10)} />
        <div className="gp-shimmer" style={bar(44, 10)} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="gp-shimmer" style={bar(56, 22)} />
          <div className="gp-shimmer" style={bar('60%', 9)} />
        </div>
        <div className="gp-shimmer" style={bar(20, 13)} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <div className="gp-shimmer" style={bar(56, 22)} />
          <div className="gp-shimmer" style={bar('60%', 9)} />
        </div>
      </div>
    </div>
  )
}

export default function GamePicker({ onSelect, onBack }: GamePickerProps) {
  const [roomName, setRoomName] = useState('')
  const [nameError, setNameError] = useState(false)
  const [search, setSearch] = useState('')
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [activeDay, setActiveDay] = useState<DayFilter>('All')
  const [activeSport, setActiveSport] = useState<SportFilter>('All')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [activeCompetitions, setActiveCompetitions] = useState<Set<string>>(new Set())
  const [registryGames, setRegistryGames] = useState<Record<string, Game[]>>({})

  const loadGames = useCallback(() => {
    setLoading(true)
    setFetchError(false)
    fetch('/api/games')
      .then(r => r.json())
      .then(data => { setGames(data); setLoading(false) })
      .catch(() => { setFetchError(true); setLoading(false) })
  }, [])

  useEffect(() => { loadGames() }, [loadGames])

  const isRegistrySportTab = activeSport in SPORT_REGISTRY

  useEffect(() => {
    if (!isRegistrySportTab || registryGames[activeSport]) return
    setLoading(true)
    setFetchError(false)
    fetch(`/api/games?sport=${activeSport}`)
      .then(r => r.json())
      .then(data => { setRegistryGames(prev => ({ ...prev, [activeSport]: data })); setLoading(false) })
      .catch(() => { setFetchError(true); setLoading(false) })
  }, [activeSport, isRegistrySportTab, registryGames])

  const sportGames = activeSport === 'All'
    ? games
    : isRegistrySportTab
      ? registryGames[activeSport] ?? []
      : games.filter(g => SPORT_MAP[g.sport] === activeSport)
  const competitions = Array.from(new Set(sportGames.map(g => g.competition))).sort()

  const toggleCompetition = (comp: string) => {
    setActiveCompetitions(prev => {
      const next = new Set(prev)
      if (next.has(comp)) next.delete(comp)
      else next.add(comp)
      return next
    })
  }

  const clearFilters = () => {
    setActiveCompetitions(new Set())
    setActiveDay('All')
  }

  const filterCount = activeCompetitions.size + (activeDay !== 'All' ? 1 : 0)

  const filtered = sportGames.filter(g => {
    if (activeDay === 'Today' && getDayLabel(g) !== 'Today') return false
    if (activeCompetitions.size > 0 && !activeCompetitions.has(g.competition)) return false
    if (!search) return true
    return [g.competition, g.homeName, g.awayName, g.homeCode, g.awayCode].some(s =>
      s.toLowerCase().includes(search.toLowerCase())
    )
  })

  const handleCreate = () => {
    if (!roomName.trim()) { setNameError(true); return }
    if (!selectedGame) return
    onSelect(selectedGame, roomName.trim())
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg, overflow: 'hidden' }}>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes gp-shimmer { 0% { opacity: 0.45; } 50% { opacity: 0.85; } 100% { opacity: 0.45; } }
          .gp-shimmer { animation: gp-shimmer 1.3s ${E.spring} infinite; }
        }
      `}</style>

      {/* ── Sticky top ── */}
      <div style={{ flexShrink: 0, background: C.bg, zIndex: 10 }}>

        {/* Nav */}
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${C.border}` }}>
          <button
            onClick={onBack}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '12px 12px 12px 0', lineHeight: 1 }}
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
              borderRadius: 4,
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

          {/* Pick a game label */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Label style={{ flexShrink: 0 }}>PICK A GAME</Label>
            <div style={{ flex: 1, height: 1, background: C.border }} />
          </div>

          {/* Sport tabs */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {BASE_SPORT_TABS.map(sport => {
              const active = activeSport === sport
              return (
                <button
                  key={sport}
                  onClick={() => { setActiveSport(sport); setActiveCompetitions(new Set()) }}
                  style={{
                    flex: 1,
                    padding: '9px 0',
                    borderRadius: 4,
                    border: `1px solid ${active ? C.lime : C.borderAccent}`,
                    background: active ? C.limeDarker : C.surface2,
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 10,
                    letterSpacing: '0.6px',
                    color: active ? C.lime : C.mutedAlt,
                    textTransform: 'uppercase',
                  }}
                >
                  {sport}
                </button>
              )
            })}
            {REGISTRY_SPORT_TABS.map(({ key, label, icon }) => {
              const active = activeSport === key
              return (
                <button
                  key={key}
                  onClick={() => { setActiveSport(key); setActiveCompetitions(new Set()) }}
                  style={{
                    flex: 1,
                    padding: '9px 0',
                    borderRadius: 4,
                    border: `1px solid ${active ? C.lime : C.borderAccent}`,
                    background: active ? C.limeDarker : C.surface2,
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 10,
                    letterSpacing: '0.6px',
                    color: active ? C.lime : C.mutedAlt,
                    textTransform: 'uppercase',
                  }}
                >
                  {icon} {label}
                </button>
              )
            })}
          </div>

          {/* Search + quick filters */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 14, height: 40 }}>
            <div style={{
              flex: 1,
              minWidth: 0,
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              padding: '0 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <span style={{ color: C.mutedAlt, fontSize: 14, lineHeight: 1 }}>⌕</span>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search teams…"
                style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontSize: 16, color: C.white }}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.mutedAlt, fontSize: 14, padding: 0, lineHeight: 1 }}
                >
                  ×
                </button>
              )}
            </div>
            {/* TODAY quick toggle */}
            <button
              onClick={() => setActiveDay(activeDay === 'Today' ? 'All' : 'Today')}
              style={{
                flexShrink: 0,
                padding: '0 14px',
                borderRadius: 4,
                border: `1px solid ${activeDay === 'Today' ? C.lime : C.borderAccent}`,
                background: activeDay === 'Today' ? C.limeDarker : C.surface2,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 10,
                letterSpacing: '0.6px',
                color: activeDay === 'Today' ? C.lime : C.mutedAlt,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              TODAY
            </button>
            {/* FILTERS sheet */}
            <button
              onClick={() => setFiltersOpen(true)}
              style={{
                flexShrink: 0,
                padding: '0 14px',
                borderRadius: 4,
                border: `1px solid ${activeCompetitions.size > 0 ? C.lime : C.borderAccent}`,
                background: activeCompetitions.size > 0 ? C.limeDarker : C.surface2,
                cursor: 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 10,
                letterSpacing: '0.6px',
                color: activeCompetitions.size > 0 ? C.lime : C.mutedAlt,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
              }}
            >
              FILTERS
              {activeCompetitions.size > 0 && (
                <span style={{
                  background: C.lime,
                  color: C.limeDark,
                  borderRadius: 999,
                  fontSize: 9,
                  fontWeight: 700,
                  padding: '1px 5px',
                  lineHeight: 1.4,
                }}>
                  {activeCompetitions.size}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── Scrollable fixtures ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px', paddingBottom: selectedGame ? 96 : 24 }}>

        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
            {Array.from({ length: 5 }).map((_, i) => <GameCardSkeleton key={i} />)}
          </div>
        )}
        {fetchError && (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ fontFamily: SF, fontSize: 32, marginBottom: 8 }}>📡</div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white, marginBottom: 4 }}>Couldn&apos;t load games</div>
            <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, marginBottom: 16 }}>Check your connection and try again.</div>
            <button
              onClick={loadGames}
              style={{ background: C.lime, border: 'none', borderRadius: 4, cursor: 'pointer', padding: '12px 24px', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.96px', color: C.limeDark, textTransform: 'uppercase', transition: `background 150ms ${E.pop}` }}
            >
              RETRY
            </button>
          </div>
        )}
        {!loading && !fetchError && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ fontFamily: SF, fontSize: 32, marginBottom: 8 }}>🔍</div>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>
              {filterCount > 0 ? 'Nothing matches those filters' : 'No games on right now'}
            </div>
            <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, marginTop: 4 }}>
              {filterCount > 0 ? 'Try widening your search.' : 'Check back closer to kickoff.'}
            </div>
            {filterCount > 0 && (
              <button
                onClick={clearFilters}
                style={{ display: 'block', margin: '14px auto 0', background: 'transparent', border: `1px solid ${C.limeOutline}`, borderRadius: 4, cursor: 'pointer', padding: '10px 20px', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.6px', color: C.lime, textTransform: 'uppercase' }}
              >
                Clear filters
              </button>
            )}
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Label style={{ fontSize: 10 }}>{game.competition}</Label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {game.live ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: C.red }} />
                        <span style={{ fontFamily: SF, fontSize: 11, fontWeight: 700, color: C.lime }}>{game.time}</span>
                      </div>
                    ) : (
                      <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>{formatLocalTime(game)}</span>
                    )}
                    {sel && <span style={{ color: C.lime, fontSize: 13, lineHeight: 1 }}>✓</span>}
                  </div>
                </div>

                {/* Teams */}
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: hasOdds ? 10 : 0 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, lineHeight: 1.1 }}>{game.homeCode}</div>
                    <div style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt, marginTop: 3 }}>{game.homeName}</div>
                  </div>
                  <div style={{ flexShrink: 0, background: C.card, border: `1px solid ${sel ? C.limeDark : C.borderAccent}`, borderRadius: 4, padding: game.live ? '5px 12px' : '4px 11px', minWidth: 40, textAlign: 'center' }}>
                    {game.live
                      ? <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: C.white }}>{game.homeScore} – {game.awayScore}</span>
                      : <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 11, color: C.mutedAlt, letterSpacing: '0.5px' }}>VS</span>
                    }
                  </div>
                  <div style={{ flex: 1, textAlign: 'right' }}>
                    <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, lineHeight: 1.1 }}>{game.awayCode}</div>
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
                    {(game.sport === 'basketball'
                      ? [
                          { label: game.homeCode, val: homeOdds },
                          { label: game.awayCode, val: awayOdds },
                        ]
                      : [
                          { label: game.homeCode, val: homeOdds },
                          { label: 'DRW', val: drawOdds || '—' },
                          { label: game.awayCode, val: awayOdds },
                        ]
                    ).map(({ label, val }) => (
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
                        <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: val === '—' ? C.mutedAlt : C.text }}>{val}</div>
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

      {/* ── Filter sheet ── */}
      {filtersOpen && (
        <div
          role="presentation"
          onClick={() => setFiltersOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            background: 'rgba(0,0,0,0.62)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            alignItems: 'center',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter games"
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 430,
              maxHeight: '80vh',
              overflowY: 'auto',
              background: C.bg,
              borderTop: `1px solid ${C.borderAccent}`,
              borderRadius: '16px 16px 0 0',
              paddingBottom: 28,
              boxShadow: '0 -18px 45px rgba(0,0,0,0.42)',
            }}
          >
            {/* Handle */}
            <div style={{ padding: '12px 0 0', display: 'flex', justifyContent: 'center' }}>
              <div style={{ width: 42, height: 4, borderRadius: 8, background: C.borderAccent }} />
            </div>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px 0' }}>
              <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white }}>FILTERS</span>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                {filterCount > 0 && (
                  <button
                    onClick={clearFilters}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', color: C.mutedAlt, padding: 0, textTransform: 'uppercase' }}
                  >
                    CLEAR ALL
                  </button>
                )}
                <button
                  onClick={() => setFiltersOpen(false)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 4,
                    background: C.surface2,
                    border: `1px solid ${C.borderAccent}`,
                    color: C.mutedAlt,
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontSize: 16,
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            {/* Date section */}
            <div style={{ padding: '20px 20px 0' }}>
              <Label style={{ display: 'block', marginBottom: 10 }}>DATE</Label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['All', 'Today'] as const).map(day => {
                  const active = activeDay === day
                  return (
                    <button
                      key={day}
                      onClick={() => setActiveDay(day)}
                      style={{
                        padding: '9px 16px',
                        borderRadius: 4,
                        border: `1px solid ${active ? C.lime : C.border}`,
                        background: active ? C.limeDarker : C.surface2,
                        cursor: 'pointer',
                        fontFamily: SF,
                        fontWeight: 700,
                        fontSize: 11,
                        letterSpacing: '0.5px',
                        color: active ? C.lime : C.mutedAlt,
                      }}
                    >
                      {day.toUpperCase()}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Competition section */}
            <div style={{ padding: '20px 20px 0' }}>
              <Label style={{ display: 'block', marginBottom: 10 }}>COMPETITION</Label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {competitions.map(comp => {
                  const active = activeCompetitions.has(comp)
                  return (
                    <button
                      key={comp}
                      onClick={() => toggleCompetition(comp)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: 4,
                        border: `1px solid ${active ? C.lime : C.borderAccent}`,
                        background: active ? C.limeDarker : C.surface2,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 13, color: active ? C.lime : C.white }}>
                        {comp}
                      </span>
                      <span style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        border: `1.5px solid ${active ? C.lime : C.border}`,
                        background: active ? C.lime : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }} />
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Apply button */}
            <div style={{ padding: '20px 20px 0' }}>
              <button
                onClick={() => setFiltersOpen(false)}
                style={{
                  width: '100%',
                  padding: '14px',
                  background: C.lime,
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontFamily: SF,
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: '0.8px',
                  color: C.limeDark,
                }}
              >
                {filterCount > 0 ? `SHOW RESULTS (${filtered.length})` : 'DONE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
