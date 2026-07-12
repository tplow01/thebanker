import test from 'node:test'
import assert from 'node:assert/strict'
import { getStatValue, type PlayerMatchStats } from './thestatsapi'

const base: PlayerMatchStats = {
  id: '1', name: 'Test Player', teamSide: 'home', teamName: 'Home', teamCode: 'HOM',
  goals: 0, assists: 0, shotsOnTarget: 0, shotsTotal: 0, saves: 0,
  foulsCommitted: 0, foulsDrawn: 0, yellowCards: 0, redCards: 0, passes: null, tackles: null,
}

test('getStatValue — NFL markets — reads passing yards and tds', () => {
  const p = { ...base, passingYards: 287, passingTds: 3 }
  assert.equal(getStatValue(p, 'passing_yards'), 287)
  assert.equal(getStatValue(p, 'passing_tds'), 3)
})

test('getStatValue — NFL markets — anytime_td sums rushing + receiving TDs', () => {
  const p = { ...base, rushingTds: 1, receivingTds: 1 }
  assert.equal(getStatValue(p, 'anytime_td'), 2)
})

test('getStatValue — NFL markets — returns null when the stat is absent (final-grade tier)', () => {
  assert.equal(getStatValue(base, 'receiving_yards'), null)
  assert.equal(getStatValue(base, 'anytime_td'), null)
})

test('getStatValue — MLB markets — reads batter and pitcher stats', () => {
  const p = { ...base, hits: 2, totalBases: 5, pitcherStrikeouts: 8, outsRecorded: 18 }
  assert.equal(getStatValue(p, 'hits'), 2)
  assert.equal(getStatValue(p, 'total_bases'), 5)
  assert.equal(getStatValue(p, 'pitcher_strikeouts'), 8)
  assert.equal(getStatValue(p, 'outs_recorded'), 18)
})

test('getStatValue — MLB markets — returns null for absent MLB stats', () => {
  assert.equal(getStatValue(base, 'home_runs'), null)
})
