import test from 'node:test'
import assert from 'node:assert/strict'
import type { Leg } from '@/types'
import { resolveTrackedLegs, type GameLive } from './legTracking'

// A player prop leg bound to a specific fixture.
function playerLeg(fixtureId: string | null, playerName: string): Leg {
  return {
    text: `${playerName} Over 0.5 Goals`,
    odds: '+150',
    status: 'pending',
    fixtureId,
    action: 'anytime_goalscorer',
    tracking: {
      playerName,
      market: 'goals',
      overUnder: 'over',
      target: 0.5,
      current: null,
      fixtureId,
    },
  }
}

// Live data for a game where `playerName` has already hit the goals line.
function finishedGameWith(playerName: string): GameLive {
  return {
    isFinal: true,
    match: { homeScore: 1, awayScore: 0, stats: [] },
    players: [
      {
        // Only the fields read by getStatValue/findPlayerMatchStats matter here.
        name: playerName,
        goals: 1,
      } as unknown as GameLive['players'][number],
    ],
  }
}

test('a leg only resolves against its own game, never another live game', () => {
  // Two separate games, each with an identical-looking player prop. Game A is
  // final (player scored); Game B has not kicked off, so it has no live data.
  const gameAFixture = 'fixture-A'
  const gameBFixture = 'fixture-B'

  const legs: Leg[] = [
    playerLeg(gameAFixture, 'Erling Haaland'),
    playerLeg(gameBFixture, 'Harry Kane'),
  ]

  // Only Game A is in the live set — Game B hasn't started.
  const gamesByFixture = new Map<string, GameLive>([
    [gameAFixture, finishedGameWith('Erling Haaland')],
  ])

  const { legs: resolved } = resolveTrackedLegs(legs, gamesByFixture, gameAFixture)

  assert.equal(resolved[0].status, 'hit', 'Game A leg resolves against Game A')
  assert.equal(
    resolved[1].status,
    'pending',
    "Game B leg must stay pending — its game hasn't kicked off",
  )
})

test('single-game room: unstamped legacy legs still resolve against the sole game', () => {
  const fixture = 'fixture-solo'
  const legs: Leg[] = [playerLeg(null, 'Erling Haaland')]
  const gamesByFixture = new Map<string, GameLive>([
    [fixture, finishedGameWith('Erling Haaland')],
  ])

  const { legs: resolved } = resolveTrackedLegs(legs, gamesByFixture, fixture)
  assert.equal(resolved[0].status, 'hit')
})

test('at full-time an unresolved leg fails (miss) so the parlay busts', () => {
  // A player who did NOT hit the line in a finished game, plus a leg on an
  // unrecognised/custom market. Both should be 'miss' at full-time, never left
  // 'pending' — otherwise the parlay would never bust.
  const fixture = 'fixture-final'
  const missedProp = playerLeg(fixture, 'Marcus Rashford') // scored 0, game final
  const customLeg: Leg = {
    text: 'Player to be carded — Casemiro',
    odds: '+200',
    status: 'pending',
    fixtureId: fixture,
    action: 'some_unrecognised_market',
  }

  const finalGameNoGoals: GameLive = {
    isFinal: true,
    match: { homeScore: 0, awayScore: 0, stats: [] },
    players: [{ name: 'Marcus Rashford', goals: 0 } as unknown as GameLive['players'][number]],
  }

  const gamesByFixture = new Map<string, GameLive>([[fixture, finalGameNoGoals]])
  const { legs: resolved } = resolveTrackedLegs([missedProp, customLeg], gamesByFixture, fixture)

  assert.equal(resolved[0].status, 'miss', 'missed player prop fails at full-time')
  assert.equal(resolved[1].status, 'miss', 'unresolved custom leg fails at full-time')
})

test('a not-yet-final game leaves an unresolved leg pending (no premature bust)', () => {
  // Same custom leg, but the game is still live — it must stay pending.
  const fixture = 'fixture-live2'
  const customLeg: Leg = {
    text: 'Player to be carded — Casemiro',
    odds: '+200',
    status: 'pending',
    fixtureId: fixture,
    action: 'some_unrecognised_market',
  }
  const liveGame: GameLive = { isFinal: false, match: { homeScore: 0, awayScore: 0, stats: [] }, players: [] }
  const { legs: resolved } = resolveTrackedLegs([customLeg], new Map([[fixture, liveGame]]), fixture)
  assert.equal(resolved[0].status, 'pending', 'live game must not bust an unresolved leg')
})

test('a stamped leg whose game is absent is left untouched even with one game live', () => {
  // Regression: previously the lone live game would resolve EVERY leg via the
  // single-game fallback, ticking off legs that belong to an un-started game.
  const liveFixture = 'fixture-live'
  const otherFixture = 'fixture-other'
  const legs: Leg[] = [playerLeg(otherFixture, 'Erling Haaland')]
  const gamesByFixture = new Map<string, GameLive>([
    [liveFixture, finishedGameWith('Erling Haaland')],
  ])

  const { legs: resolved, changed } = resolveTrackedLegs(legs, gamesByFixture, liveFixture)
  assert.equal(resolved[0].status, 'pending')
  assert.equal(changed, false)
})
