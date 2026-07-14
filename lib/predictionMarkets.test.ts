import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg, Match } from '@/types'
import { buildMarketCatalog, MARKET_POINTS } from './predictionMarkets'
import { buildPredictionLeg } from './predictions'
import { resolveTrackedLegs, type GameLive } from './legTracking'

const soccerMatch: Match = {
  sport: 'soccer',
  competition: 'Premier League',
  fixtureId: 'fx1',
  homeCode: 'ARS', awayCode: 'CHE',
  homeName: 'Arsenal', awayName: 'Chelsea',
} as Match

const nbaMatch: Match = {
  sport: 'basketball',
  competition: 'NBA',
  fixtureId: 'fx2',
  homeCode: 'LAL', awayCode: 'BOS',
  homeName: 'Lakers', awayName: 'Celtics',
} as Match

test('soccer catalog contains every v1 market group with points and empty odds', () => {
  const out = buildMarketCatalog(soccerMatch)
  const actions = new Set(out.map(o => o.action))
  for (const a of ['match_result', 'both_teams_to_score', 'total_goals', 'team_total_goals', 'team_clean_sheet', 'total_corners', 'total_cards', 'booking_points']) {
    assert.ok(actions.has(a), `missing action ${a}`)
  }
  for (const o of out) {
    assert.equal(o.odds, '')
    assert.ok(typeof o.points === 'number' && o.points > 0, `no points on ${o.id}`)
    assert.match(o.id, /^pm:fx1:/)
  }
  // Ids are unique
  assert.equal(new Set(out.map(o => o.id)).size, out.length)
})

test('point values follow MARKET_POINTS: draw beats home win, clean sheet beats BTTS', () => {
  const out = buildMarketCatalog(soccerMatch)
  const draw = out.find(o => o.action === 'match_result' && o.outcome === 'draw')
  const home = out.find(o => o.action === 'match_result' && o.teamSide === 'home')
  const cs = out.find(o => o.action === 'team_clean_sheet' && o.teamSide === 'home')
  const btts = out.find(o => o.action === 'both_teams_to_score' && o.outcome === 'yes')
  assert.equal(draw?.points, 15)
  assert.equal(home?.points, 10)
  assert.equal(cs?.points, 20)
  assert.equal(btts?.points, 10)
})

test('total goals lines: 2.5 is 10pts, 1.5 and 3.5 are 15pts, over and under both emitted', () => {
  const totals = buildMarketCatalog(soccerMatch).filter(o => o.action === 'total_goals')
  assert.equal(totals.length, 6) // 3 lines x over/under
  for (const t of totals) {
    assert.equal(t.points, t.target === 2.5 ? 10 : 15)
    assert.ok(t.overUnder === 'over' || t.overUnder === 'under')
  }
})

test('caps gate corners and cards markets off', () => {
  const out = buildMarketCatalog(soccerMatch, { corners: false, cards: false })
  assert.ok(!out.some(o => o.action === 'total_corners'))
  assert.ok(!out.some(o => o.action === 'total_cards'))
  assert.ok(!out.some(o => o.action === 'booking_points')) // booking points ride the cards cap
  assert.ok(out.some(o => o.action === 'match_result')) // rest untouched
})

const nflMatch: Match = {
  sport: 'nfl',
  competition: 'NFL',
  fixtureId: 'fx3',
  homeCode: 'KC', awayCode: 'BUF',
  homeName: 'Chiefs', awayName: 'Bills',
} as Match

const legacyMatch: Match = {
  competition: 'Premier League',
  fixtureId: 'fx4',
  homeCode: 'MCI', awayCode: 'LIV',
  homeName: 'Man City', awayName: 'Liverpool',
} as Match

test('non-soccer/basketball sports (nfl) get winner-only board, no soccer/basketball markets', () => {
  const out = buildMarketCatalog(nflMatch)
  assert.equal(out.length, 2)
  const actions = new Set(out.map(o => o.action))
  assert.deepEqual([...actions], ['match_winner'])
  const sides = out.map(o => o.teamSide).sort()
  assert.deepEqual(sides, ['away', 'home'])
  for (const o of out) {
    assert.equal(o.odds, '')
    assert.ok(typeof o.points === 'number' && o.points > 0)
  }
})

test('a match with sport undefined defaults to the soccer board', () => {
  const out = buildMarketCatalog(legacyMatch)
  const actions = new Set(out.map(o => o.action))
  assert.ok(actions.has('both_teams_to_score'))
  assert.ok(actions.has('total_goals'))
  assert.ok(actions.has('team_clean_sheet'))
})

test('basketball catalog: winner (no draw), total points, team totals; no soccer markets', () => {
  const out = buildMarketCatalog(nbaMatch)
  const actions = new Set(out.map(o => o.action))
  assert.ok(actions.has('match_winner'))
  assert.ok(actions.has('total_points'))
  assert.ok(actions.has('team_total_points'))
  assert.ok(!out.some(o => o.outcome === 'draw'))
  for (const a of ['both_teams_to_score', 'total_corners', 'total_cards', 'booking_points', 'team_clean_sheet']) {
    assert.ok(!actions.has(a), `unexpected ${a} in basketball catalog`)
  }
})

// ── Round-trip: every catalog outcome becomes a leg the live resolver settles ──

const game = (m: Match): Parameters<typeof buildPredictionLeg>[1] => ({
  fixtureId: m.fixtureId ?? null,
  sport: m.sport ?? 'soccer',
  competition: m.competition,
  homeCode: m.homeCode, awayCode: m.awayCode,
  homeName: m.homeName, awayName: m.awayName,
})

// Final: ARS 2-0 CHE, 11 corners, 4 yellows 1 red (cards 5, booking pts 65).
const finalLive: GameLive = {
  isFinal: true,
  players: [],
  match: {
    homeScore: 2, awayScore: 0,
    stats: [['Corners', '7 - 4'], ['Yellow Cards', '1 - 3'], ['Red Cards', '0 - 1']],
  },
}

test('every soccer catalog leg settles to hit or miss on a final game', () => {
  const legs = buildMarketCatalog(soccerMatch).map(o => buildPredictionLeg(o, game(soccerMatch)))
  const { legs: resolved } = resolveTrackedLegs(legs, new Map([['fx1', finalLive]]))
  for (const leg of resolved) {
    assert.ok(leg.status === 'hit' || leg.status === 'miss', `${leg.text} still ${leg.status}`)
    assert.ok(typeof leg.points === 'number', `${leg.text} lost its points`)
  }
})

test('round-trip resolves correctly: 2-0 home win, BTTS no, under 2.5 misses, home clean sheet hits', () => {
  const catalog = buildMarketCatalog(soccerMatch)
  const pick = (pred: (o: (typeof catalog)[number]) => boolean): Leg => {
    const o = catalog.find(pred)
    assert.ok(o, 'catalog entry not found')
    return buildPredictionLeg(o!, game(soccerMatch))
  }
  const legs = [
    pick(o => o.action === 'match_result' && o.teamSide === 'home'),          // hit
    pick(o => o.action === 'both_teams_to_score' && o.outcome === 'no'),      // hit
    pick(o => o.action === 'total_goals' && o.overUnder === 'under' && o.target === 2.5), // hit (2 goals < 2.5)
    pick(o => o.action === 'team_clean_sheet' && o.teamSide === 'home'),      // hit
    pick(o => o.action === 'total_corners' && o.overUnder === 'over' && o.target === 8.5), // hit (11)
    pick(o => o.action === 'total_cards' && o.overUnder === 'under' && o.target === 3.5),  // miss (5)
    pick(o => o.action === 'booking_points' && o.overUnder === 'over' && o.target === 30.5), // hit (65)
  ]
  const { legs: r } = resolveTrackedLegs(legs, new Map([['fx1', finalLive]]))
  assert.equal(r[0].status, 'hit')
  assert.equal(r[1].status, 'hit')
  assert.equal(r[2].status, 'hit') // 2 goals < 2.5 → under hits
  assert.equal(r[3].status, 'hit')
  assert.equal(r[4].status, 'hit')
  assert.equal(r[5].status, 'miss')
  assert.equal(r[6].status, 'hit')
})

// On a FINAL game the settlement guarantee in legTracking forces unresolvable
// legs to 'miss' — the caps mechanism (MarketCaps) is what keeps no-data
// markets out of the catalog in the first place.
test('a corners leg with no corner stats stays pending while the game is live', () => {
  const noStats: GameLive = { isFinal: false, players: [], match: { homeScore: 1, awayScore: 0, stats: [] } }
  const o = buildMarketCatalog(soccerMatch).find(x => x.action === 'total_corners')!
  const leg = buildPredictionLeg(o, game(soccerMatch))
  const { legs: r } = resolveTrackedLegs([leg], new Map([['fx1', noStats]]))
  assert.equal(r[0].status, 'pending')
})
