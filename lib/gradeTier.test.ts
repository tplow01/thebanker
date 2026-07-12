import test from 'node:test'
import assert from 'node:assert/strict'
import { legGradeTier } from './helpers'
import type { Leg } from '@/types'

const leg = (over: Partial<Leg>): Leg => ({ text: 'x', odds: '2.0', status: 'pending', ...over } as Leg)

test('legGradeTier — custom action or keptUntracked → manual', () => {
  assert.equal(legGradeTier(leg({ action: 'custom' })), 'manual')
  assert.equal(legGradeTier(leg({ action: 'passing_yards', keptUntracked: true })), 'manual')
})

test('legGradeTier — tracked player leg with no live value yet → final', () => {
  assert.equal(legGradeTier(leg({
    action: 'passing_yards',
    tracking: { playerName: 'P', market: 'passing_yards', target: 250.5, current: null },
  })), 'final')
})

test('legGradeTier — tracked leg with a live value → live', () => {
  assert.equal(legGradeTier(leg({
    action: 'passing_yards',
    tracking: { playerName: 'P', market: 'passing_yards', target: 250.5, current: 187 },
  })), 'live')
})

test('legGradeTier — team/game markets → live (score-driven)', () => {
  assert.equal(legGradeTier(leg({ action: 'match_winner' })), 'live')
  assert.equal(legGradeTier(leg({ action: 'total_points', overUnder: 'over', target: 44.5 })), 'live')
})

test('legGradeTier — resolved legs → live regardless', () => {
  assert.equal(legGradeTier(leg({ action: 'custom', status: 'hit' })), 'live')
})
