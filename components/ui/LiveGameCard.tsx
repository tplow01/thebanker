'use client'

import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Match } from '@/types'

interface LiveGameCardProps {
  match: Match
  onOpenStats: () => void
}

function getLiveText(match: Match): string {
  if (match.time < 0) return 'FINAL'
  if (match.time <= 0) return 'UPCOMING'
  if (match.sport === 'basketball') {
    const period = match.time > 4 ? `OT${match.time - 4}` : `Q${match.time}`
    return match.timeDisplay ? `${period} ${match.timeDisplay}` : period
  }
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        minWidth: 0,
        textAlign: 'center',
      }}
    >
      <Label style={{ display: 'block', marginBottom: 4, fontSize: 12, letterSpacing: '0.96px' }}>{label}</Label>
      <span
        style={{
          display: 'block',
          fontFamily: SF,
          fontWeight: 500,
          fontSize: 12,
          color: C.white,
          letterSpacing: '0.4px',
          lineHeight: '15px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value}
      </span>
    </div>
  )
}

export default function LiveGameCard({ match, onOpenStats }: LiveGameCardProps) {
  const isLive = match.time > 0
  const liveText = getLiveText(match)
  const statsMap = new Map(
    match.stats.map(([label, value]) => [label.toLowerCase().replace(/[^a-z0-9]/g, ''), value])
  )
  const stats = match.sport === 'basketball'
    ? ([
        ['AST',  statsMap.get('ast')  ?? statsMap.get('assists')   ?? '—'],
        ['REB',  statsMap.get('reb')  ?? statsMap.get('rebounds')  ?? '—'],
        ['3PM',  statsMap.get('3pm')  ?? statsMap.get('3pmade')    ?? '—'],
        ['TO',   statsMap.get('to')   ?? statsMap.get('turnovers') ?? '—'],
      ] as const)
    : ([
        ['POSS',    statsMap.get('poss')    ?? statsMap.get('possession')    ?? '—'],
        ['SOT',     statsMap.get('sot')     ?? statsMap.get('shotsontarget') ?? '—'],
        ['SHOTS',   statsMap.get('shots')   ?? statsMap.get('totalshots')    ?? '—'],
        ['CORNERS', statsMap.get('corners') ?? statsMap.get('cornerkicks')   ?? '—'],
      ] as const)

  return (
    <>
      <style>{`
        @keyframes live-game-card-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.72); }
        }
        .live-game-card:focus-visible {
          outline: 2px solid ${C.lime};
          outline-offset: 3px;
        }
        .live-game-card:active {
          transform: scale(0.98);
          background: #242424;
        }
      `}</style>
      <button
        type="button"
        className="live-game-card"
        onClick={onOpenStats}
        aria-label={`View match stats for ${match.homeName} versus ${match.awayName}`}
        style={{
          width: 'calc(100% - 48px)',
          margin: '8px 24px 0',
          boxSizing: 'border-box',
          background: C.surface2,
          border: `1px solid ${C.borderAccent}`,
          borderRadius: 4,
          padding: 16,
          cursor: 'pointer',
          textAlign: 'left',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          transition: 'transform 120ms ease, background 120ms ease, border-color 120ms ease',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              background: C.card,
              border: `1px solid ${C.borderAccent}`,
              padding: '5px 9px',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: isLive ? C.red : C.mutedAlt,
                animation: isLive ? 'live-game-card-pulse 1.25s ease-in-out infinite' : 'none',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: '0.96px',
                color: C.text,
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: '12px',
              }}
            >
              {liveText}
            </span>
          </div>
          <Label style={{ color: C.mutedAlt, textAlign: 'right', fontSize: 12, letterSpacing: '0.96px' }}>
            {match.competition}
          </Label>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1.2, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {match.homeCode}
            </div>
            <div
              style={{
                marginTop: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontFamily: SF,
                fontSize: 14,
                color: C.mutedAlt,
                lineHeight: '16.8px',
                letterSpacing: '0.56px',
              }}
            >
              {match.homeName}
            </div>
          </div>

          <div
            style={{
              background: C.card,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 4,
              padding: '5px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              flexShrink: 0,
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 40, lineHeight: '44px', color: C.white, letterSpacing: '-0.96px' }}>
              {match.homeScore}
            </span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.mutedAlt, lineHeight: '28px' }}>-</span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 40, lineHeight: '44px', color: C.white, letterSpacing: '-0.96px' }}>
              {match.awayScore}
            </span>
          </div>

          <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1.2, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {match.awayCode}
            </div>
            <div
              style={{
                marginTop: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontFamily: SF,
                fontSize: 14,
                color: C.mutedAlt,
                lineHeight: '16.8px',
                letterSpacing: '0.56px',
              }}
            >
              {match.awayName}
            </div>
          </div>
        </div>

        {isLive && stats.length > 0 && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: SF, fontSize: 14, color: C.lime, letterSpacing: '0.56px', fontWeight: 500 }}>
                GAME STATS
              </span>
              <span
                style={{
                  fontFamily: SF,
                  fontSize: 14,
                  color: C.lime,
                  letterSpacing: '0.56px',
                  fontWeight: 500,
                }}
              >
                SEE MORE →
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, alignItems: 'center', width: '100%' }}>
              {stats.map(([label, value], index) => (
                <StatCell key={`${label}-${index}`} label={label} value={value} />
              ))}
            </div>
          </>
        )}
      </button>
    </>
  )
}
