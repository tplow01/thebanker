'use client'

import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Match } from '@/types'

interface MatchStatsSheetProps {
  match: Match
  open: boolean
  onClose: () => void
}

function getStateLabel(match: Match): string {
  if (match.time < 0) return 'FINAL'
  if (match.time <= 0) return 'UPCOMING'
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

interface ParsedStatPair {
  homeValue: number | null
  awayValue: number | null
  homeLabel: string
  awayLabel: string
}

const TEAM_BAR_LEFT = '#38d35f'
const TEAM_BAR_RIGHT = '#818bff'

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

export default function MatchStatsSheet({ match, open, onClose }: MatchStatsSheetProps) {
  if (!open) return null
  const homePlayers = (match.players ?? []).filter(player => player.teamSide === 'home').slice(0, 8)
  const awayPlayers = (match.players ?? []).filter(player => player.teamSide === 'away').slice(0, 8)
  const statsMap = new Map(
    match.stats.map(([label, value]) => [normalizeStatKey(label), value])
  )
  const statRows = [
    { label: 'Expected goals (xG)', keys: ['expectedgoalsxg', 'expectedgoals', 'xg'] },
    { label: 'Big chances', keys: ['bigchances'] },
    { label: 'Total shots', keys: ['totalshots', 'shots'] },
    { label: 'Goalkeeper saves', keys: ['goalkeepersaves', 'saves'] },
    { label: 'Corner kicks', keys: ['cornerkicks', 'corners'] },
    { label: 'Fouls', keys: ['fouls'] },
    { label: 'Passes', keys: ['passes'] },
    { label: 'Tackles', keys: ['tackles'] },
    { label: 'Free kicks', keys: ['freekicks'] },
    { label: 'Yellow cards', keys: ['yellowcards'] },
  ]
    .map((row) => {
      const value = row.keys.map((key) => statsMap.get(key)).find(Boolean) ?? '0 - 0'
      return { label: row.label, value }
    })

  return (
    <>
      <style>{`
        @keyframes match-stats-backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes match-stats-sheet-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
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
          alignItems: 'flex-end',
          animation: 'match-stats-backdrop-in 160ms ease-out',
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${match.homeName} versus ${match.awayName} match stats`}
          onClick={(event) => event.stopPropagation()}
          style={{
            width: '100%',
            maxHeight: '82vh',
            overflowY: 'auto',
            background: C.bg,
            borderTop: `1px solid ${C.borderAccent}`,
            borderRadius: '16px 16px 0 0',
            padding: '0 0 28px',
            boxShadow: '0 -18px 45px rgba(0,0,0,0.42)',
            animation: 'match-stats-sheet-up 220ms ease-out',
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
                borderRadius: 8,
                background: C.borderAccent,
                margin: '0 auto 12px',
              }}
            />

            <div style={{ margin: '0 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>{match.competition}</Label>
                  <h2 style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.white, margin: 0 }}>
                    Match Stats
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close match stats"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    background: C.surface2,
                    border: `1px solid ${C.borderAccent}`,
                    color: C.mutedAlt,
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontSize: 20,
                    lineHeight: 1,
                  }}
                >
                  x
                </button>
              </div>
            </div>
          </div>

        <div style={{ margin: '0 24px' }}>

        <div
          style={{
            marginTop: 8,
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: 17,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: match.time > 0 ? C.red : C.mutedAlt,
                }}
              />
              <Label style={{ color: match.time > 0 ? C.text : C.mutedAlt }}>{getStateLabel(match)}</Label>
            </div>
            <Label>{match.homeCode} vs {match.awayCode}</Label>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: 12,
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.white }}>{match.homeCode}</div>
              <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>{match.homeName}</div>
            </div>
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.borderAccent}`,
                borderRadius: 8,
                padding: '8px 18px',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 28,
                color: C.white,
              }}
            >
              {match.homeScore} - {match.awayScore}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 28, color: C.white }}>{match.awayCode}</div>
              <div style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>{match.awayName}</div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <Label style={{ display: 'block', marginBottom: 8 }}>Match Stats</Label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {statRows.map((row, index) => {
              const parsed = parseStatPair(row.value)
              const total = (parsed.homeValue ?? 0) + (parsed.awayValue ?? 0)
              const leftWidth = getBarWidth(parsed.homeValue, total)
              const rightWidth = getBarWidth(parsed.awayValue, total)
              return (
                <div
                  key={`${row.label}-${index}`}
                  style={{
                    background: C.surface2,
                    border: `1px solid ${C.borderAccent}`,
                    borderRadius: 4,
                    padding: '11px 12px',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '56px 1fr 56px',
                      gap: 8,
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontFamily: SF, fontWeight: 500, fontSize: 17, color: C.white, lineHeight: '20px' }}>
                      {parsed.homeLabel}
                    </span>
                    <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 17, color: C.text, textAlign: 'center', lineHeight: '20px' }}>
                      {row.label}
                    </span>
                    <span style={{ fontFamily: SF, fontWeight: 500, fontSize: 17, color: C.white, lineHeight: '20px', textAlign: 'right' }}>
                      {parsed.awayLabel}
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 12,
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ height: 10, borderRadius: 999, background: C.surface2, overflow: 'hidden' }}>
                      <div style={{ width: leftWidth, height: '100%', background: TEAM_BAR_LEFT }} />
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: C.surface2, overflow: 'hidden' }}>
                      <div style={{ width: rightWidth, height: '100%', background: TEAM_BAR_RIGHT }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            background: '#171717',
            border: `1px dashed ${C.borderAccent}`,
            borderRadius: 4,
            padding: 17,
          }}
        >
          <Label style={{ color: C.lime, display: 'block', marginBottom: 8 }}>Player Tracking</Label>
          {(match.players?.length ?? 0) > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                { code: match.homeCode, players: homePlayers },
                { code: match.awayCode, players: awayPlayers },
              ].map(team => (
                <div key={team.code}>
                  <Label style={{ display: 'block', marginBottom: 8 }}>{team.code} players</Label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {team.players.map(player => (
                      <span key={`${player.teamSide}-${player.id}`} style={{ fontFamily: SF, fontSize: 12, color: C.text }}>
                        {player.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontFamily: SF, fontSize: 13, lineHeight: 1.5, color: C.mutedAlt, margin: 0 }}>
              {match.rosterError ?? 'Player rosters are not available yet for this match. Team picks can still be tracked.'}
            </p>
          )}
        </div>
        </div>
        </div>
      </div>
    </>
  )
}
