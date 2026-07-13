import test from 'node:test'
import assert from 'node:assert/strict'
import { toTrackableMarket, ALL_ACTIONS } from './claudeVision'

test('vision action mapping — NFL/MLB — exposes NFL and MLB actions', () => {
  for (const a of ['passing_yards', 'anytime_td', 'receptions', 'total_bases', 'pitcher_strikeouts', 'home_runs']) {
    assert.ok((ALL_ACTIONS as readonly string[]).includes(a))
  }
})

test('vision action mapping — NFL/MLB — maps new actions to their trackable markets', () => {
  assert.equal(toTrackableMarket('passing_yards'), 'passing_yards')
  assert.equal(toTrackableMarket('anytime_td'), 'anytime_td')
  // total_bases: no live TB source (ESPN box score lacks total bases) — manual tier until a source exists
  assert.equal(toTrackableMarket('total_bases'), 'custom')
  assert.equal(toTrackableMarket('pitcher_strikeouts'), 'pitcher_strikeouts')
})

test('vision action mapping — NFL/MLB — still falls back to custom for unknown actions', () => {
  assert.equal(toTrackableMarket('quidditch_snitches'), 'custom')
})
