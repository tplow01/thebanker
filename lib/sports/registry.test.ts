import { describe, it, expect } from 'vitest'
import { SPORT_REGISTRY, getSportConfig, isRegistrySport } from './registry'

describe('sport registry', () => {
  it('has nfl and mlb entries with ESPN paths', () => {
    expect(SPORT_REGISTRY.nfl.espnPath).toBe('football/nfl')
    expect(SPORT_REGISTRY.mlb.espnPath).toBe('baseball/mlb')
  })

  it('getSportConfig resolves case-insensitively and returns null for unknown', () => {
    expect(getSportConfig('NFL')?.key).toBe('nfl')
    expect(getSportConfig('soccer')).toBeNull()
    expect(getSportConfig(undefined)).toBeNull()
  })

  it('isRegistrySport is true only for registry sports', () => {
    expect(isRegistrySport('mlb')).toBe(true)
    expect(isRegistrySport('basketball')).toBe(false)
  })

  it('every entry has a non-empty stat catalog and icon', () => {
    for (const cfg of Object.values(SPORT_REGISTRY)) {
      expect(cfg.statCatalog.length).toBeGreaterThan(0)
      expect(cfg.icon.length).toBeGreaterThan(0)
      expect(cfg.pollMs).toBeGreaterThanOrEqual(15000)
    }
  })
})
