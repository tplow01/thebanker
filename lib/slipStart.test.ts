import test from 'node:test'
import assert from 'node:assert/strict'
import { autoRoomName, detectSlipGames } from './slipStart'
import type { Game, Leg } from '@/types'

const game = (over: Partial<Game>): Game => ({
  id: 'g1', sport: 'soccer', competition: 'Premier League', fixtureId: 'fx1',
  homeCode: 'ARS', homeName: 'Arsenal', awayCode: 'CHE', awayName: 'Chelsea',
  time: '', live: false, homeScore: 0, awayScore: 0, stats: [],
  ...over,
})

const todayISO = new Date().toISOString()

test('autoRoomName: single game uses codes + day', () => {
  assert.equal(autoRoomName([game({ startDate: todayISO })]), 'ARS v CHE · Today')
})

test('autoRoomName: same-sport multi uses sport label + count', () => {
  const g1 = game({ id: 'a', sport: 'nfl', homeCode: 'KC', awayCode: 'BUF', startDate: todayISO })
  const g2 = game({ id: 'b', sport: 'nfl', homeCode: 'PHI', awayCode: 'DAL', startDate: todayISO })
  assert.equal(autoRoomName([g1, g2]), 'NFL Today · 2 games')
})

test('autoRoomName: mixed sports drops the sport prefix', () => {
  const g1 = game({ id: 'a', sport: 'mlb', startDate: todayISO })
  const g2 = game({ id: 'b', sport: 'soccer', startDate: todayISO })
  assert.equal(autoRoomName([g1, g2]), 'Today · 2 games')
})

test('detectSlipGames: groups legs by matched game, isolates unmatched', () => {
  const games = [
    game({ id: 'a', fixtureId: 'fx1', homeName: 'Chiefs', homeCode: 'KC', awayName: 'Bills', awayCode: 'BUF', sport: 'nfl' }),
    game({ id: 'b', fixtureId: 'fx2', homeName: 'Eagles', homeCode: 'PHI', awayName: 'Cowboys', awayCode: 'DAL', sport: 'nfl' }),
  ]
  const leg = (home: string | null, away: string | null, text = 'x'): Leg => ({
    text, odds: '+100', status: 'pending',
    game: home && away ? { homeTeam: home, awayTeam: away } : undefined,
  })
  const legs = [
    leg('Chiefs', 'Bills'),
    leg('Chiefs', 'Bills'),
    leg('Eagles', 'Cowboys'),
    leg(null, null, 'Judge o1.5 total bases'),
  ]
  const det = detectSlipGames(legs, games)
  assert.equal(det.matched.length, 2)
  assert.deepEqual(det.matched[0].legIdx, [0, 1])
  assert.deepEqual(det.matched[1].legIdx, [2])
  assert.deepEqual(det.unmatchedIdx, [3])
})
