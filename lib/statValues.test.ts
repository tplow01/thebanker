import { describe, it, expect } from 'vitest'
import { getStatValue, type PlayerMatchStats } from './thestatsapi'

const base: PlayerMatchStats = {
  id: '1', name: 'Test Player', teamSide: 'home', teamName: 'Home', teamCode: 'HOM',
  goals: 0, assists: 0, shotsOnTarget: 0, shotsTotal: 0, saves: 0,
  foulsCommitted: 0, foulsDrawn: 0, yellowCards: 0, redCards: 0, passes: null, tackles: null,
}

describe('getStatValue — NFL markets', () => {
  it('reads passing yards and tds', () => {
    const p = { ...base, passingYards: 287, passingTds: 3 }
    expect(getStatValue(p, 'passing_yards')).toBe(287)
    expect(getStatValue(p, 'passing_tds')).toBe(3)
  })

  it('anytime_td sums rushing + receiving TDs', () => {
    const p = { ...base, rushingTds: 1, receivingTds: 1 }
    expect(getStatValue(p, 'anytime_td')).toBe(2)
  })

  it('returns null when the stat is absent (final-grade tier)', () => {
    expect(getStatValue(base, 'receiving_yards')).toBeNull()
    expect(getStatValue(base, 'anytime_td')).toBeNull()
  })
})

describe('getStatValue — MLB markets', () => {
  it('reads batter and pitcher stats', () => {
    const p = { ...base, hits: 2, totalBases: 5, pitcherStrikeouts: 8, outsRecorded: 18 }
    expect(getStatValue(p, 'hits')).toBe(2)
    expect(getStatValue(p, 'total_bases')).toBe(5)
    expect(getStatValue(p, 'pitcher_strikeouts')).toBe(8)
    expect(getStatValue(p, 'outs_recorded')).toBe(18)
  })

  it('returns null for absent MLB stats', () => {
    expect(getStatValue(base, 'home_runs')).toBeNull()
  })
})
