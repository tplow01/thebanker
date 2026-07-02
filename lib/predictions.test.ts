import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg, Match, Member, PricedOutcome, Slip } from '@/types'
import { resolveTrackedLegs, type GameLive } from './legTracking'
import { buildPredictionLeg, buildTailableLegs, exclusivityKey, predictionROI, shadowMultiplier, type PredictionGame } from './predictions'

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

test('a pretend stake sizes the would-have-returned figure', () => {
  // $10 at ~4.58x → ~$45.80 virtual return.
  const legs = [buildPredictionLeg(homeWin, GAME), buildPredictionLeg(overGoals, GAME)]
  const wouldReturn = 10 * shadowMultiplier(legs)
  assert.ok(Math.abs(wouldReturn - 45.8) < 0.2, `expected ~45.80, got ${wouldReturn}`)
})

// ── exclusivityKey ──────────────────────────────────────────────────────────

const drawPick: PricedOutcome = { id: 'fx1:ml:draw', action: 'match_result', label: 'Draw', odds: '+230', outcome: 'draw' }
const underGoals: PricedOutcome = { id: 'fx1:total:under', action: 'total_goals', label: 'Under 2.5 goals', odds: '-110', overUnder: 'under', target: 2.5 }
const bttsYes: PricedOutcome = { id: 'fx1:btts:yes', action: 'both_teams_to_score', label: 'Both Teams To Score', odds: '-125', outcome: 'yes' }

test('winner picks on the same fixture share one exclusivity group', () => {
  const home = buildPredictionLeg(homeWin, GAME)
  const draw = buildPredictionLeg(drawPick, GAME)
  assert.equal(exclusivityKey(home), exclusivityKey(draw))
  assert.ok(exclusivityKey(home))
})

test('over and under the same line contradict; totals and winner do not', () => {
  const over = buildPredictionLeg(overGoals, GAME)
  const under = buildPredictionLeg(underGoals, GAME)
  const home = buildPredictionLeg(homeWin, GAME)
  assert.equal(exclusivityKey(over), exclusivityKey(under))
  assert.notEqual(exclusivityKey(over), exclusivityKey(home))
})

test('btts yes/no share a group separate from totals; custom markets never conflict', () => {
  const yes = buildPredictionLeg(bttsYes, GAME)
  const over = buildPredictionLeg(overGoals, GAME)
  assert.notEqual(exclusivityKey(yes), exclusivityKey(over))
  const custom: Leg = { text: 'Weird special', odds: '+300', status: 'pending', fixtureId: 'fx1', action: 'custom' }
  assert.equal(exclusivityKey(custom), null)
})

test('same market on different fixtures never conflicts', () => {
  const a = buildPredictionLeg(homeWin, GAME)
  const b = buildPredictionLeg(homeWin, { ...GAME, fixtureId: 'fx2' })
  assert.notEqual(exclusivityKey(a), exclusivityKey(b))
})

// ── buildTailableLegs ───────────────────────────────────────────────────────

const MATCH: Match = {
  competition: 'Premier League',
  sport: 'soccer',
  fixtureId: 'fx1',
  time: 0,
  homeName: 'Arsenal', homeCode: 'ARS', homeScore: 0,
  awayName: 'Chelsea', awayCode: 'CHE', awayScore: 0,
  stats: [],
} as unknown as Match

const MEMBERS: Member[] = [
  { id: 'me', room_id: 'r1', name: 'Me', is_host: true, user_id: 'u1', created_at: '' },
  { id: 'cal', room_id: 'r1', name: 'Cal', is_host: false, user_id: 'u2', created_at: '' },
  { id: 'josh', room_id: 'r1', name: 'Josh', is_host: false, user_id: 'u3', created_at: '' },
]

function slipOf(memberId: string, legs: Leg[]): Slip {
  return { id: `s-${memberId}`, room_id: 'r1', member_id: memberId, wager: 10, notes: '', sportsbook: null, legs, mult: null, created_at: '', updated_at: '' }
}

const calHomeWinLeg: Leg = {
  text: 'Arsenal to win', odds: 'N/A', status: 'pending',
  fixtureId: 'fx1', action: 'match_result', teamSide: 'home', teamName: 'Arsenal', teamCode: 'ARS',
  game: { sport: 'soccer', competition: 'Premier League', homeCode: 'ARS', awayCode: 'CHE' },
}

const OUTCOMES = { fx1: [homeWin, drawPick, overGoals, underGoals, bttsYes] }

test('tailing re-prices a friend leg against the live priced outcome', () => {
  const tails = buildTailableLegs({
    slips: [slipOf('cal', [calHomeWinLeg])],
    members: MEMBERS, myMemberId: 'me', matches: [MATCH], outcomesByFixture: OUTCOMES,
  })
  assert.equal(tails.length, 1)
  assert.equal(tails[0].odds, '+140') // live price, not the slip's collapsed 'N/A'
  assert.deepEqual(tails[0].via, ['Cal'])
  assert.equal(tails[0].leg.status, 'pending')
})

test('an unpriced leg with its own valid odds copies through; N/A legs are omitted', () => {
  const propLeg: Leg = {
    text: 'Saka 2+ shots on target', odds: '+120', status: 'pending', fixtureId: 'fx1',
    game: { sport: 'soccer', competition: 'Premier League', homeCode: 'ARS', awayCode: 'CHE' },
    tracking: { playerName: 'Bukayo Saka', market: 'shots_on_target', target: 2, overUnder: 'over', current: null },
  } as unknown as Leg
  const deadEnd: Leg = { ...propLeg, text: 'Unpriceable', odds: 'N/A', tracking: null, action: 'custom' }
  const tails = buildTailableLegs({
    slips: [slipOf('cal', [propLeg, deadEnd])],
    members: MEMBERS, myMemberId: 'me', matches: [MATCH], outcomesByFixture: OUTCOMES,
  })
  assert.equal(tails.length, 1)
  assert.equal(tails[0].odds, '+120')
  assert.equal(tails[0].leg.tracking?.current, null)
})

test('a fractional-odds leg with no live price still tails, converted to american', () => {
  const fractionalLeg: Leg = {
    text: 'Arsenal corners over 8.5', odds: '4/6', status: 'pending', fixtureId: 'fx1', action: 'total_corners',
    overUnder: 'over', target: 8.5,
    game: { sport: 'soccer', competition: 'Premier League', homeCode: 'ARS', awayCode: 'CHE' },
  }
  const tails = buildTailableLegs({
    slips: [slipOf('cal', [fractionalLeg])],
    members: MEMBERS, myMemberId: 'me', matches: [MATCH], outcomesByFixture: OUTCOMES,
  })
  assert.equal(tails.length, 1)
  // 4/6 → decimal 1.667 → american ≈ -150
  assert.equal(tails[0].odds, '-150')
})

test('predictionROI: full hit earns wager*(mult-1), any miss loses the wager, pending is unrealized', () => {
  const hit = { ...buildPredictionLeg(homeWin, GAME), status: 'hit' as const }
  const hit2 = { ...buildPredictionLeg(overGoals, GAME), status: 'hit' as const }
  const miss = { ...buildPredictionLeg(overGoals, GAME), status: 'miss' as const }
  const pending = buildPredictionLeg(overGoals, GAME)

  const won = predictionROI({ wager: 10, legs: [hit, hit2] })
  assert.ok(won.pnl !== null && Math.abs(won.pnl - 35.8) < 0.2, `expected ~+35.80, got ${won.pnl}`)
  assert.equal(predictionROI({ wager: 10, legs: [hit, miss] }).pnl, -10)
  assert.equal(predictionROI({ wager: 10, legs: [hit, pending] }).pnl, null)
})

test('my own legs and busted legs are never tailable; identical picks dedupe with via names', () => {
  const missLeg: Leg = { ...calHomeWinLeg, status: 'miss' }
  const tails = buildTailableLegs({
    slips: [slipOf('me', [calHomeWinLeg]), slipOf('cal', [calHomeWinLeg]), slipOf('josh', [calHomeWinLeg, missLeg])],
    members: MEMBERS, myMemberId: 'me', matches: [MATCH], outcomesByFixture: OUTCOMES,
  })
  assert.equal(tails.length, 1)
  assert.deepEqual(tails[0].via, ['Cal', 'Josh'])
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
