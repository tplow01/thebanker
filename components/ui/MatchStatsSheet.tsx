'use client'

import { useState, useEffect } from 'react'
import { C, SF, R } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Match } from '@/types'
import { getSportConfig, isRegistrySport } from '@/lib/sports/registry'

interface MatchStatsSheetProps {
  match: Match
  open: boolean
  onClose: () => void
  inline?: boolean
  // When rendered inline, show the score/teams header too. Used when several
  // games are stacked so each block is identifiable.
  inlineScoreHeader?: boolean
}

function getStateLabel(match: Match): string {
  if (match.time < 0) return 'FINAL'
  if (match.time <= 0) return 'UPCOMING'
  if (isRegistrySport(match.sport)) return match.timeDisplay ?? 'LIVE'
  if (match.sport === 'basketball') {
    const period = match.time > 4 ? `OT${match.time - 4}` : `Q${match.time}`
    return match.timeDisplay ? `${period} ${match.timeDisplay}` : period
  }
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

interface ParsedStatPair {
  homeValue: number | null
  awayValue: number | null
  homeLabel: string
  awayLabel: string
}

interface StatDef { id: string; label: string; keys: string[] }

// Full catalog of stats the live providers (espnSoccer + sportmonks) can supply.
// Users pick which to show; selection persists per-device in localStorage.
const SOCCER_STAT_CATALOG: StatDef[] = [
  { id: 'possession', label: 'Possession', keys: ['poss', 'possession', 'possessionpct'] },
  { id: 'shots', label: 'Total shots', keys: ['totalshots', 'shots'] },
  { id: 'sot', label: 'Shots on target', keys: ['sot', 'shotsontarget'] },
  { id: 'xg', label: 'Expected goals (xG)', keys: ['expectedgoalsxg', 'xg', 'expectedgoals'] },
  { id: 'bigchances', label: 'Big chances', keys: ['bigchances'] },
  { id: 'saves', label: 'Goalkeeper saves', keys: ['goalkeepersaves', 'saves'] },
  { id: 'corners', label: 'Corner kicks', keys: ['cornerkicks', 'corners'] },
  { id: 'fouls', label: 'Fouls', keys: ['fouls'] },
  { id: 'offsides', label: 'Offsides', keys: ['offsides'] },
  { id: 'passes', label: 'Passes', keys: ['passes'] },
  { id: 'tackles', label: 'Tackles', keys: ['tackles'] },
  { id: 'freekicks', label: 'Free kicks', keys: ['freekicks'] },
  { id: 'yellowcards', label: 'Yellow cards', keys: ['yellowcards'] },
  { id: 'redcards', label: 'Red cards', keys: ['redcards'] },
]
const SOCCER_DEFAULT_IDS = ['possession', 'shots', 'sot', 'xg', 'corners', 'fouls']

const BASKETBALL_STAT_CATALOG: StatDef[] = [
  { id: 'fieldgoals', label: 'Field goals', keys: ['fgm', 'fieldgoalsmade'] },
  { id: 'fgpct', label: 'FG%', keys: ['fg', 'fgpct', 'fieldgoalpct'] },
  { id: 'threes', label: '3-Pointers', keys: ['3pm', '3pmade', 'threepointers', 'threepointfieldgoalsmade'] },
  { id: 'rebounds', label: 'Rebounds', keys: ['reb', 'rebounds', 'totalrebounds'] },
  { id: 'assists', label: 'Assists', keys: ['ast', 'assists'] },
  { id: 'turnovers', label: 'Turnovers', keys: ['to', 'turnovers'] },
  { id: 'blocks', label: 'Blocks', keys: ['blk', 'blocks'] },
  { id: 'steals', label: 'Steals', keys: ['stl', 'steals'] },
]
const BASKETBALL_DEFAULT_IDS = BASKETBALL_STAT_CATALOG.map(s => s.id)

interface CustomizeControls {
  catalog: StatDef[]
  activeIds: string[]
  editing: boolean
  onToggleEdit: () => void
  onToggle: (id: string) => void
}

function normalizeStatKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function parseStatPart(raw: string): { numeric: number | null; label: string } {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '—') return { numeric: 0, label: '0' }
  const numeric = Number(trimmed.replace(/[^0-9.]/g, ''))
  return Number.isFinite(numeric) ? { numeric, label: trimmed } : { numeric: null, label: trimmed }
}

function parseStatPair(rawValue: string): ParsedStatPair {
  const [left = '0', right = '0'] = rawValue.split(' - ')
  const home = parseStatPart(left)
  const away = parseStatPart(right)
  return {
    homeValue: home.numeric,
    awayValue: away.numeric,
    homeLabel: home.label,
    awayLabel: away.label,
  }
}

function getBarWidth(value: number | null, total: number): string {
  if (value == null || total <= 0) return '0%'
  const ratio = (value / total) * 100
  return `${Math.max(0, Math.min(100, ratio)).toFixed(2)}%`
}

interface StatsBodyProps {
  match: Match
  statRows: { label: string; value: string }[]
  hideScoreHeader?: boolean
  customize?: CustomizeControls
}

function StatsBody({ match, statRows, hideScoreHeader, customize }: StatsBodyProps) {
  return (
    <>
      {!hideScoreHeader && (
        <div
          style={{
            marginTop: 8,
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: match.time > 0 ? C.red : C.mutedAlt }} />
              <Label style={{ color: match.time > 0 ? C.text : C.mutedAlt }}>{getStateLabel(match)}</Label>
            </div>
            <Label>{match.homeCode} vs {match.awayCode}</Label>
          </div>
          {/* Team codes are tinted to their stat-bar colours so the header doubles
              as a legend for which colour is which team below. */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.lime }}>{match.homeCode}</div>
              <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>{match.homeName}</div>
            </div>
            <div style={{ background: C.card, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '8px 16px', fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.white }}>
              {match.homeScore} - {match.awayScore}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.limeOutline }}>{match.awayCode}</div>
              <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>{match.awayName}</div>
            </div>
          </div>
        </div>
      )}
      <div style={{ marginTop: hideScoreHeader ? 0 : 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Label>{match.sport === 'basketball' ? 'Game Stats' : 'Match Stats'}</Label>
          {customize && (
            <button
              type="button"
              onClick={customize.onToggleEdit}
              style={{ background: customize.editing ? C.lime : 'transparent', border: `1px solid ${customize.editing ? C.lime : C.border}`, borderRadius: 4, padding: '6px 10px', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 10, letterSpacing: '0.8px', textTransform: 'uppercase', color: customize.editing ? C.limeDark : C.mutedAlt }}
            >
              {customize.editing ? 'Done' : 'Customise'}
            </button>
          )}
        </div>
        {customize && customize.editing && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12, padding: 12, background: C.card, border: `1px solid ${C.border}`, borderRadius: R.base }}>
            {customize.catalog.map(stat => {
              const on = customize.activeIds.includes(stat.id)
              return (
                <button
                  key={stat.id}
                  type="button"
                  onClick={() => customize.onToggle(stat.id)}
                  aria-pressed={on}
                  style={{ background: on ? C.lime : 'transparent', border: `1px solid ${on ? C.lime : C.border}`, borderRadius: 4, padding: '6px 12px', cursor: 'pointer', fontFamily: SF, fontWeight: 700, fontSize: 12, letterSpacing: '0.4px', color: on ? C.limeDark : C.mutedAlt, transition: 'background 150ms cubic-bezier(0,0,0.3,1), color 150ms cubic-bezier(0,0,0.3,1)' }}
                >
                  {stat.label}
                </button>
              )
            })}
          </div>
        )}
        {statRows.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4 }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>No stats selected — tap Customise to add some.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {statRows.map((row, index) => {
              const parsed = parseStatPair(row.value)
              const total = (parsed.homeValue ?? 0) + (parsed.awayValue ?? 0)
              const leftWidth = getBarWidth(parsed.homeValue, total)
              const rightWidth = getBarWidth(parsed.awayValue, total)
              return (
                <div key={`${row.label}-${index}`} style={{ background: C.surface2, border: `1px solid ${C.borderAccent}`, borderRadius: 4, padding: '12px 12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '56px 1fr 56px', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, lineHeight: '20px' }}>{parsed.homeLabel}</span>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.text, textAlign: 'center', lineHeight: '20px' }}>{row.label}</span>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, lineHeight: '20px', textAlign: 'right' }}>{parsed.awayLabel}</span>
                  </div>
                  <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center' }}>
                    <div style={{ height: 10, borderRadius: 999, background: C.surface2, overflow: 'hidden' }}>
                      <div style={{ width: leftWidth, height: '100%', background: C.lime }} />
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: C.surface2, overflow: 'hidden' }}>
                      <div style={{ width: rightWidth, height: '100%', background: C.limeOutline }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

export default function MatchStatsSheet({ match, open, onClose, inline, inlineScoreHeader }: MatchStatsSheetProps) {
  const isBasketball = match.sport === 'basketball'
  const registryCfg = getSportConfig(match.sport)
  const catalog: StatDef[] = registryCfg
    ? registryCfg.statCatalog.map(d => ({ id: normalizeStatKey(d.label), label: d.label, keys: [normalizeStatKey(d.label)] }))
    : isBasketball ? BASKETBALL_STAT_CATALOG : SOCCER_STAT_CATALOG
  const defaultIds = registryCfg ? catalog.map(s => s.id) : isBasketball ? BASKETBALL_DEFAULT_IDS : SOCCER_DEFAULT_IDS
  const storageKey = `banker:statprefs:${registryCfg ? registryCfg.key : isBasketball ? 'basketball' : 'soccer'}`
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const arr = JSON.parse(raw)
        if (Array.isArray(arr)) setSelectedIds(arr.filter((x): x is string => typeof x === 'string'))
      }
    } catch { /* ignore corrupt prefs */ }
  }, [storageKey])

  // null = not customised yet → fall back to the sensible default set.
  const activeIds = selectedIds ?? defaultIds
  const toggleStat = (id: string) => {
    const next = activeIds.includes(id) ? activeIds.filter(x => x !== id) : [...activeIds, id]
    setSelectedIds(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* ignore */ }
  }

  if (!open && !inline) return null

  const statsMap = new Map(
    match.stats.map(([label, value]) => [normalizeStatKey(label), value])
  )
  const isUpcoming = match.time === 0
  // Catalog order is preserved; only the user's selected stats are shown. Once a
  // game is live/final, a selected stat the provider isn't sending is hidden
  // rather than shown as a fake 0-0 — the sheet reflects what's actually tracked.
  const statRows = catalog
    .filter(stat => activeIds.includes(stat.id))
    .map((stat) => ({ label: stat.label, value: stat.keys.map((key) => statsMap.get(key)).find(Boolean) }))
    .filter(row => isUpcoming || row.value != null)
    .map(row => ({ label: row.label, value: row.value ?? '—' }))

  // The customise picker only offers stats the feed actually carries, so users
  // can't select a stat that will only ever render '—'. Before kickoff we can't
  // know what the provider will send, so offer the full catalog; once live,
  // restrict to tracked stats (never an empty picker).
  const statAvailable = (stat: StatDef) =>
    stat.keys.some((key) => { const v = statsMap.get(key); return v != null && v !== '' && v !== '—' })
  const trackableCatalog = catalog.filter(statAvailable)
  const pickerCatalog = (isUpcoming || trackableCatalog.length === 0) ? catalog : trackableCatalog

  const customize: CustomizeControls = { catalog: pickerCatalog, activeIds, editing, onToggleEdit: () => setEditing(e => !e), onToggle: toggleStat }

  if (inline) {
    return (
      <div style={{ padding: '0 24px 24px' }}>
        <StatsBody match={match} statRows={statRows} hideScoreHeader={!inlineScoreHeader} customize={customize} />
      </div>
    )
  }

  return (
    <>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes match-stats-backdrop-in {
            from { opacity: 0; }
            to   { opacity: 1; }
          }
          @keyframes match-stats-sheet-up {
            from { transform: translateY(100%); }
            to   { transform: translateY(0); }
          }
        }
      `}</style>
      <div
        role="presentation"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 200,
          background: 'rgba(0,0,0,0.62)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'center',
          animation: 'match-stats-backdrop-in 200ms cubic-bezier(0, 0, 0.3, 1)',
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${match.homeName} versus ${match.awayName} match stats`}
          onClick={(event) => event.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 430,
            maxHeight: '82vh',
            overflowY: 'auto',
            background: C.bg,
            borderTop: `1px solid ${C.borderAccent}`,
            borderRadius: `${R.sheet}px ${R.sheet}px 0 0`,
            padding: '0 0 28px',
            animation: 'match-stats-sheet-up 320ms cubic-bezier(0.32, 0.72, 0, 1)',
          }}
        >
          <div
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 5,
              background: C.bg,
              padding: '12px 0 10px',
              borderBottom: `1px solid ${C.border}`,
            }}
          >
            <div
              style={{
                width: 42,
                height: 4,
                borderRadius: 4,
                background: C.borderAccent,
                margin: '0 auto 12px',
              }}
            />

            <div style={{ margin: '0 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>{match.competition}</Label>
                  <h2 style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, margin: 0 }}>
                    {match.sport === 'basketball' ? 'Game Stats' : 'Match Stats'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close match stats"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 4,
                    background: C.surface2,
                    border: `1px solid ${C.borderAccent}`,
                    color: C.mutedAlt,
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontSize: 20,
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          </div>

        <div style={{ margin: '0 24px 24px' }}>
          <StatsBody match={match} statRows={statRows} customize={customize} />
        </div>
        </div>
      </div>
    </>
  )
}
