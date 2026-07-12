import test from 'node:test'
import assert from 'node:assert/strict'
import { SPORT_REGISTRY, getSportConfig, isRegistrySport } from './registry'

test('sport registry — has nfl and mlb entries with ESPN paths', () => {
  assert.equal(SPORT_REGISTRY.nfl.espnPath, 'football/nfl')
  assert.equal(SPORT_REGISTRY.mlb.espnPath, 'baseball/mlb')
})

test('sport registry — getSportConfig resolves case-insensitively and returns null for unknown', () => {
  assert.equal(getSportConfig('NFL')?.key, 'nfl')
  assert.equal(getSportConfig('soccer'), null)
  assert.equal(getSportConfig(undefined), null)
})

test('sport registry — isRegistrySport is true only for registry sports', () => {
  assert.equal(isRegistrySport('mlb'), true)
  assert.equal(isRegistrySport('basketball'), false)
})

test('sport registry — every entry has a non-empty stat catalog and icon', () => {
  for (const cfg of Object.values(SPORT_REGISTRY)) {
    assert.ok(cfg.statCatalog.length > 0)
    assert.ok(cfg.icon.length > 0)
    assert.ok(cfg.pollMs >= 15000)
  }
})
