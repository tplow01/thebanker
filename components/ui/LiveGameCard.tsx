'use client'

import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Match } from '@/types'

interface LiveGameCardProps {
  match: Match
  onOpenStats: () => void
}

function getLiveText(match: Match): string {
  if (match.time <= 0) return 'UPCOMING'
  return match.time > 1 ? `LIVE ${match.time}'` : 'LIVE'
}

function StatCell({ label, value, index }: { label: string; value: string; index: number }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        textAlign: 'center',
        borderLeft: index > 0 ? `1px solid ${C.borderAccent}` : 'none',
        padding: '0 8px',
      }}
    >
      <Label style={{ display: 'block', marginBottom: 4, fontSize: 10 }}>{label}</Label>
      <span
        style={{
          display: 'block',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 13,
          color: C.white,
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
  const stats = match.stats.slice(0, 3)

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
          margin: '16px 24px 0',
          boxSizing: 'border-box',
          background: C.surface2,
          border: `1px solid ${C.borderAccent}`,
          borderRadius: 12,
          padding: 16,
          cursor: 'pointer',
          textAlign: 'left',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          transition: 'transform 120ms ease, background 120ms ease, border-color 120ms ease',
          boxShadow: '0 12px 35px rgba(0,0,0,0.22)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              width: 96,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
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
                letterSpacing: '0.48px',
                color: isLive ? C.white : C.mutedAlt,
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {liveText}
            </span>
          </div>
          <Label style={{ color: C.mutedAlt, textAlign: 'right', fontSize: 11, letterSpacing: '1.2px' }}>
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
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1 }}>
              {match.homeCode}
            </div>
            <div
              style={{
                marginTop: 6,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontFamily: SF,
                fontSize: 13,
                color: C.mutedAlt,
              }}
            >
              {match.homeName}
            </div>
          </div>

          <div
            style={{
              background: C.card,
              border: `1px solid ${C.borderAccent}`,
              borderRadius: 8,
              padding: '8px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minWidth: 112,
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 40, lineHeight: 1, color: C.white }}>
              {match.homeScore}
            </span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.mutedAlt }}>-</span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 40, lineHeight: 1, color: C.white }}>
              {match.awayScore}
            </span>
          </div>

          <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, lineHeight: 1 }}>
              {match.awayCode}
            </div>
            <div
              style={{
                marginTop: 6,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontFamily: SF,
                fontSize: 13,
                color: C.mutedAlt,
              }}
            >
              {match.awayName}
            </div>
          </div>
        </div>

        {stats.length > 0 && (
          <div
            style={{
              borderTop: `1px solid ${C.borderAccent}`,
              paddingTop: 14,
              display: 'flex',
            }}
          >
            {stats.map(([label, value], index) => (
              <StatCell key={`${label}-${index}`} label={label} value={value} index={index} />
            ))}
          </div>
        )}
      </button>
    </>
  )
}
