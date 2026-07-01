import test from 'node:test'
import assert from 'node:assert/strict'
import type { PricedOutcome } from '@/types'
import { resolveTrackedLegs, type GameLive } from './legTracking'
import { buildPredictionLeg, shadowMultiplier, type PredictionGame } from './predictions'

const GAME: PredictionGame = {
  fixtureId: 'fx1',
  sport: 'soccer',
  competition: 'Premier League',
  homeCode: 'ARS',
  awayCode: 'CHE',
  homeName: 'Arsenal',
  awayName: 'Chelsea',
}

const homeWin: PricedOutcome = {
  id: 'fx1:ml:home',
  action: 'match_result',
  label: 'Arsenal win',
  odds: '+140',
  teamSide: 'home',
  teamName: 'Arsenal',
  teamCode: 'ARS',
}

const overGoals: PricedOutcome = {
  id: 'fx1:total:over',
  action: 'total_goals',
  label: 'Over 2.5 goals',
  odds: '-110',
  overUnder: 'over',
  target: 2.5,
}

test('shadowMultiplier compounds real odds like a real parlay', () => {
  // +140 → 2.40, -110 → 1.909… ; product ≈ 4.58
  const legs = [buildPredictionLeg(homeWin, GAME), buildPredictionLeg(overGoals, GAME)]
  const mult = shadowMultiplier(legs)
  assert.ok(Math.abs(mult - 4.58) < 0.02, `expected ~4.58, got ${mult}`)
})

test('a prediction leg carries the fields the live resolver needs', () => {
  const leg = buildPredictionLeg(homeWin, GAME)
  assert.equal(leg.fixtureId, 'fx1')
  assert.equal(leg.action, 'match_result')
  assert.equal(leg.teamSide, 'home')
  assert.equal(leg.source, 'manual')
  assert.equal(leg.status, 'pending')
})

test('a paper prediction leg resolves live exactly like a real slip leg', () => {
  // Arsenal (home) won 2-0 at full time → the moneyline prediction should HIT.
  const leg = buildPredictionLeg(homeWin, GAME)
  const finished: GameLive = {
    isFinal: true,
    match: { homeScore: 2, awayScore: 0, stats: [] },
    players: [],
  }
  const { legs, changed } = resolveTrackedLegs([leg], new Map([['fx1', finished]]))
  assert.equal(changed, true)
  assert.equal(legs[0].status, 'hit')
})

test('a total_goals prediction busts when the line is not cleared', () => {
  const leg = buildPredictionLeg(overGoals, GAME)
  const finished: GameLive = {
    isFinal: true,
    match: { homeScore: 1, awayScore: 0, stats: [] },
    players: [],
  }
  const { legs } = resolveTrackedLegs([leg], new Map([['fx1', finished]]))
  assert.equal(legs[0].status, 'miss')
})
