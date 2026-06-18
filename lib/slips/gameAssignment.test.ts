import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg } from '@/types'
import { assignLegGames, parseMatchupFromText, matchupMatchesGame, UNKNOWN_FIXTURE, type GameLike } from './gameAssignment'

const cze: GameLike = { fixtureId: 'cze-rsa', homeName: 'Czechia', homeCode: 'CZE', awayName: 'South Africa', awayCode: 'RSA', sport: 'soccer', competition: 'World Cup' }
const sui: GameLike = { fixtureId: 'sui-bih', homeName: 'Switzerland', homeCode: 'SUI', awayName: 'Bosnia and Herzegovina', awayCode: 'BIH', sport: 'soccer', competition: 'World Cup' }
const can: GameLike = { fixtureId: 'can-qat', homeName: 'Canada', homeCode: 'CAN', awayName: 'Qatar', awayCode: 'QAT', sport: 'soccer', competition: 'World Cup' }

function gameLeg(text: string): Leg {
  return { text, odds: '+265', status: 'pending', pickType: 'game', action: 'total_goals', overUnder: 'over', target: 0.5 }
}

test('parseMatchupFromText pulls teams and stops at the market separator', () => {
  assert.deepEqual(parseMatchupFromText('Czech Republic vs South Africa - Over 0.5 Goals'), { home: 'Czech Republic', away: 'South Africa' })
  assert.deepEqual(parseMatchupFromText('Mexico vs South Korea - Draw or South Korea: Double chance'), { home: 'Mexico', away: 'South Korea' })
  assert.equal(parseMatchupFromText('Over 0.5 goals'), null)
  // No market separator: the away side may absorb trailing words, but matching
  // still resolves the game via token overlap.
  const noSep = parseMatchupFromText('Canada v Qatar Over 0.5 Goals')
  assert.equal(noSep?.home, 'Canada')
  assert.ok(matchupMatchesGame(noSep!, can))
})

test('fuzzy matchup matching tolerates name variants (Czech Republic ~ Czechia)', () => {
  assert.ok(matchupMatchesGame({ home: 'Czech Republic', away: 'South Africa' }, cze))
  assert.ok(matchupMatchesGame({ home: 'South Africa', away: 'Czech Republic' }, cze)) // order-agnostic
  assert.ok(!matchupMatchesGame({ home: 'Switzerland', away: 'Bosnia-Herzegovina' }, cze))
})

test('THE BUG: a multi-game slip never resolves a leg against the wrong live game', () => {
  // Three games, one anchor (CZE live). Each leg is a different match.
  const legs = [
    gameLeg('Czech Republic vs South Africa - Over 0.5 Goals'),
    gameLeg('Switzerland vs Bosnia-Herzegovina - Over 0.5 Goals'),
    gameLeg('Canada vs Qatar - Over 0.5 Goals'),
  ]
  const { legs: out, referencedGames } = assignLegGames(legs, [cze, sui, can], cze)

  assert.equal(out[0].fixtureId, 'cze-rsa', 'anchor leg → anchor fixture')
  assert.equal(out[1].fixtureId, 'sui-bih', 'second game leg → its own fixture, NOT the live anchor')
  assert.equal(out[2].fixtureId, 'can-qat', 'third game leg → its own fixture')
  // All three games get tracked by the room.
  assert.equal(referencedGames.length, 3)
})

test('multi-game leg whose game is not available stays pending (sentinel), never anchored', () => {
  // Only the anchor game is known to the app; the other two are not in the list.
  const legs = [
    gameLeg('Czech Republic vs South Africa - Over 0.5 Goals'),
    gameLeg('Switzerland vs Bosnia-Herzegovina - Over 0.5 Goals'),
  ]
  const { legs: out } = assignLegGames(legs, [cze], cze)
  assert.equal(out[0].fixtureId, 'cze-rsa')
  assert.equal(out[1].fixtureId, UNKNOWN_FIXTURE, 'unidentifiable second game must NOT inherit the anchor fixture')
  assert.equal(out[1].needsReview, true)
})

test('single-game slip still anchors every leg (legacy behavior preserved)', () => {
  const legs = [
    gameLeg('Over 2.5 Goals'),
    gameLeg('Both Teams To Score - Yes'),
  ]
  const { legs: out } = assignLegGames(legs, [cze], cze)
  assert.equal(out[0].fixtureId, 'cze-rsa')
  assert.equal(out[1].fixtureId, 'cze-rsa')
})

test('matchup carried on leg.game (from Claude) is preferred over text', () => {
  const leg: Leg = { ...gameLeg('Over 0.5 Goals'), game: { homeTeam: 'Switzerland', awayTeam: 'Bosnia and Herzegovina' } }
  const { legs: out } = assignLegGames([leg, gameLeg('Czech Republic vs South Africa - Over 0.5 Goals')], [cze, sui], cze)
  assert.equal(out[0].fixtureId, 'sui-bih')
  assert.equal(out[1].fixtureId, 'cze-rsa')
})
