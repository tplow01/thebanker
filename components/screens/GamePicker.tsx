'use client'

import { useState, useEffect } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import type { Game } from '@/types'

interface GamePickerProps {
  onSelect: (game: Game) => void
  onBack: () => void
}

export default function GamePicker({ onSelect, onBack }: GamePickerProps) {
  const [search, setSearch] = useState('')
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch('/api/games')
      .then(r => r.json())
      .then(data => { setGames(data); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }, [])

  const filtered = games.filter(g =>
    [g.competition, g.homeName, g.awayName, g.homeCode, g.awayCode].some(s =>
      s.toLowerCase().includes(search.toLowerCase())
    )
  )

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: 32 }}>
      <div
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '8px 8px 8px 0' }}
        >
          ←
        </button>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>
          PICK A GAME
        </span>
      </div>

      <div style={{ padding: '16px 24px 0' }}>
        <p style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, margin: '0 0 16px' }}>
          Pick from live and upcoming European soccer matches for your room.
        </p>

        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 14px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ color: C.mutedAlt }}>🔍</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search teams or competitions..."
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontFamily: SF, fontSize: 14, color: C.white }}
          />
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>Loading games...</span>
          </div>
        )}

        {error && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.red }}>Failed to load games. Check your connection.</span>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ fontFamily: SF, fontSize: 14, color: C.mutedAlt }}>No games found.</span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(game => (
            <button
              key={game.id}
              onClick={() => onSelect(game)}
              style={{
                width: '100%',
                background: C.surface2,
                border: `1px solid ${C.borderAccent}`,
                borderRadius: 4,
                padding: 17,
                cursor: 'pointer',
                textAlign: 'left',
                position: 'relative',
              }}
            >
              {game.live && (
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    background: C.card,
                    border: `1px solid ${C.borderAccent}`,
                    borderRadius: 3,
                    padding: '3px 8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.red }} />
                  <Label style={{ fontSize: 10 }}>LIVE</Label>
                </div>
              )}

              <Label style={{ marginBottom: 10, display: 'block' }}>{game.competition}</Label>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white }}>{game.homeCode}</span>
                  {game.live
                    ? <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white }}>{game.homeScore} – {game.awayScore}</span>
                    : <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt }}>vs</span>
                  }
                  <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 22, color: C.white }}>{game.awayCode}</span>
                </div>
                <span style={{ fontFamily: SF, fontSize: 12, color: game.live ? C.lime : C.mutedAlt }}>{game.time}</span>
              </div>

              <div style={{ display: 'flex', borderTop: `1px solid ${C.borderAccent}`, paddingTop: 10 }}>
                {game.stats.map(([label, val], i) => (
                  <div
                    key={i}
                    style={{ flex: 1, textAlign: 'center', borderLeft: i > 0 ? `1px solid ${C.borderAccent}` : 'none' }}
                  >
                    <Label style={{ display: 'block', marginBottom: 2, fontSize: 10 }}>{label}</Label>
                    <span style={{ fontFamily: SF, fontSize: 12, color: C.text }}>{val}</span>
                  </div>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
