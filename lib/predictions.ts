import type { Game, Leg, PricedOutcome, TrackableMarket } from '@/types'
import { calcMultiplier } from '@/lib/helpers'

/** The game fields a prediction leg needs to bind itself to a fixture for live tracking. */
export type PredictionGame = Pick<
  Game,
  'fixtureId' | 'sport' | 'competition' | 'homeCode' | 'awayCode' | 'homeName' | 'awayName'
>

/**
 * Turn a real priced outcome into a Leg with the exact shape the live resolver
 * (lib/legTracking) expects, so a prediction leg tracks identically to a real
 * slip leg. Player-prop outcomes also get a `tracking` block.
 */
export function buildPredictionLeg(outcome: PricedOutcome, game: PredictionGame): Leg {
  const isPlayer = Boolean(outcome.player && outcome.market)
  const leg: Leg = {
    text: outcome.label,
    odds: outcome.odds,
    status: 'pending',
    pickType: isPlayer ? 'player' : outcome.teamSide ? 'team' : 'game',
    fixtureId: game.fixtureId ?? null,
    game: {
      sport: game.sport,
      competition: game.competition,
      homeCode: game.homeCode,
      awayCode: game.awayCode,
      homeTeam: game.homeName,
      awayTeam: game.awayName,
    },
    source: 'manual',
    action: outcome.action,
    ...(outcome.teamSide ? { teamSide: outcome.teamSide, teamName: outcome.teamName, teamCode: outcome.teamCode } : {}),
    ...(outcome.overUnder ? { overUnder: outcome.overUnder } : {}),
    ...(typeof outcome.target === 'number' ? { target: outcome.target } : {}),
    ...(outcome.outcome ? { outcome: outcome.outcome } : {}),
  }

  if (isPlayer && outcome.player && outcome.market) {
    leg.tracking = {
      playerName: outcome.player,
      market: outcome.market as TrackableMarket,
      overUnder: outcome.overUnder,
      target: typeof outcome.target === 'number' ? outcome.target : 0,
      fixtureId: game.fixtureId ?? null,
      current: null,
    }
  }

  return leg
}

/** The shadow multiplier a paper parlay would pay — reuses the real parlay math. */
export function shadowMultiplier(legs: Pick<Leg, 'odds'>[]): number {
  return calcMultiplier(legs)
}
