import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg, Match, Member, PricedOutcome, Slip } from '@/types'
import { resolveTrackedLegs, type GameLive } from './legTracking'
import { buildPredictionLeg, buildTailableLegs, exclusivityKey, predictionROI, shadowMultiplier, predictionScore, comparePredictionScores, type PredictionGame } from './predictions'
import { buildMarketCatalog } from './predictionMarkets'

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

// ── Points scoring (unpriced predictions) ───────────────────────────────────

test('predictionScore sums points per hit leg; misses earn 0 but do not void', () => {
  const legs = [
    { text: 'a', odds: '', status: 'hit', points: 10 },
    { text: 'b', odds: '', status: 'miss', points: 20 },
    { text: 'c', odds: '', status: 'hit', points: 15 },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 45, earned: 25, settled: true })
})

test('predictionScore: pending legs leave settled false and earn nothing yet', () => {
  const legs = [
    { text: 'a', odds: '', status: 'hit', points: 10 },
    { text: 'b', odds: '', status: 'pending', points: 20 },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 30, earned: 10, settled: false })
})

test('predictionScore: legacy legs without points count a flat 10', () => {
  const legs = [
    { text: 'a', odds: '+120', status: 'hit' },
    { text: 'b', odds: '-110', status: 'miss' },
  ] as Leg[]
  const s = predictionScore({ legs })
  assert.deepEqual(s, { potential: 20, earned: 10, settled: true })
})

test('comparePredictionScores: earned desc, then legs hit desc, then potential asc (bolder slate wins)', () => {
  const mk = (earned: number, legsHit: number, potential: number) => ({
    score: { earned, potential, settled: true }, legsHit,
  })
  assert.ok(comparePredictionScores(mk(30, 2, 60), mk(20, 3, 40)) < 0) // more points first
  assert.ok(comparePredictionScores(mk(30, 3, 60), mk(30, 2, 40)) < 0) // tie → more legs hit
  assert.ok(comparePredictionScores(mk(30, 2, 40), mk(30, 2, 60)) < 0) // tie → smaller potential (bolder) first
})

test('exclusivityKey groups the new market families per fixture', () => {
  const base = { text: '', odds: '', status: 'pending' as const, fixtureId: 'fx1' }
  const cornersOver = { ...base, action: 'total_corners', overUnder: 'over' as const, target: 8.5 }
  const cornersUnder = { ...base, action: 'total_corners', overUnder: 'under' as const, target: 10.5 }
  const cardsOver = { ...base, action: 'total_cards', overUnder: 'over' as const, target: 3.5 }
  const booking = { ...base, action: 'booking_points', overUnder: 'over' as const, target: 30.5 }
  const csHome = { ...base, action: 'team_clean_sheet', teamSide: 'home' as const }
  const csAway = { ...base, action: 'team_clean_sheet', teamSide: 'away' as const }
  assert.equal(exclusivityKey(cornersOver), exclusivityKey(cornersUnder)) // one corners pick per game
  assert.notEqual(exclusivityKey(cornersOver), exclusivityKey(cardsOver))
  assert.notEqual(exclusivityKey(cardsOver), exclusivityKey(booking))
  assert.ok(exclusivityKey(csHome))
  assert.notEqual(exclusivityKey(csHome), exclusivityKey(csAway)) // per side
})

test('buildTailableLegs surfaces a friend corners leg and a clean-sheet leg, priced from the catalog', () => {
  const catalog = buildMarketCatalog(MATCH)
  const cornersOutcome = catalog.find(o => o.action === 'total_corners' && o.overUnder === 'over' && o.target === 8.5)!
  const csOutcome = catalog.find(o => o.action === 'team_clean_sheet' && o.teamSide === 'home')!

  const friendCornersLeg: Leg = {
    text: 'Over 8.5 corners', odds: '', status: 'pending', fixtureId: 'fx1',
    action: 'total_corners', overUnder: 'over', target: 8.5, points: cornersOutcome.points,
    game: { sport: 'soccer', competition: 'Premier League', homeCode: 'ARS', awayCode: 'CHE' },
  } as Leg
  const friendCleanSheetLeg: Leg = {
    text: 'Arsenal clean sheet', odds: '', status: 'pending', fixtureId: 'fx1',
    action: 'team_clean_sheet', teamSide: 'home', teamName: 'Arsenal', teamCode: 'ARS', points: csOutcome.points,
    game: { sport: 'soccer', competition: 'Premier League', homeCode: 'ARS', awayCode: 'CHE' },
  } as Leg

  const tails = buildTailableLegs({
    slips: [slipOf('cal', [friendCornersLeg, friendCleanSheetLeg])],
    members: MEMBERS, myMemberId: 'me', matches: [MATCH],
    outcomesByFixture: { fx1: catalog },
  })

  assert.equal(tails.length, 2)
  const corners = tails.find(t => t.leg.action === 'total_corners')
  const cs = tails.find(t => t.leg.action === 'team_clean_sheet')
  assert.ok(corners, 'corners leg not tailable')
  assert.ok(cs, 'clean sheet leg not tailable')
  assert.equal(corners!.leg.points, cornersOutcome.points)
  assert.equal(cs!.leg.points, csOutcome.points)
  assert.equal(cs!.leg.teamSide, 'home')
})
