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
  if (match.time <= 0) return 'UPCOMING'
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

export default function MatchStatsSheet({ match, open, onClose }: MatchStatsSheetProps) {
  if (!open) return null
  const homePlayers = (match.players ?? []).filter(player => player.teamSide === 'home').slice(0, 8)
  const awayPlayers = (match.players ?? []).filter(player => player.teamSide === 'away').slice(0, 8)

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
            padding: '12px 24px 28px',
            boxShadow: '0 -18px 45px rgba(0,0,0,0.42)',
            animation: 'match-stats-sheet-up 220ms ease-out',
          }}
        >
          <div
            style={{
              width: 42,
              height: 4,
              borderRadius: 8,
              background: C.borderAccent,
              margin: '0 auto 18px',
            }}
          />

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
              width: 36,
              height: 36,
              borderRadius: 8,
              background: C.surface2,
              border: `1px solid ${C.borderAccent}`,
              color: C.mutedAlt,
              cursor: 'pointer',
              fontFamily: SF,
              fontSize: 18,
            }}
          >
            x
          </button>
        </div>

        <div
          style={{
            marginTop: 18,
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 12,
            padding: 16,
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
          <Label style={{ display: 'block', marginBottom: 8 }}>Quick Stats</Label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {match.stats.map(([label, value], index) => (
              <div
                key={`${label}-${index}`}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 8,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <Label>{label}</Label>
                <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 16, color: C.white }}>
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            background: '#171717',
            border: `1px dashed ${C.borderAccent}`,
            borderRadius: 12,
            padding: 16,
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
    </>
  )
}
