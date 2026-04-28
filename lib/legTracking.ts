import type { Leg } from '@/types'
import type { ApiFootballPlayerStatistics } from '@/lib/apiFootball'
import { findPlayerStats, getPlayerStatValue } from '@/lib/apiFootball'

function legsEqual(a: Leg[], b: Leg[]): boolean {
  if (a.length !== b.length) return false
  return a.every((leg, i) => {
    const other = b[i]
    return (
      leg.status === other.status &&
      leg.tracking?.current === other.tracking?.current
    )
  })
}

export function resolveTrackedLegs(
  legs: Leg[],
  players: ApiFootballPlayerStatistics[],
  isFinal: boolean
): { legs: Leg[]; changed: boolean } {
  const resolved = legs.map((leg) => {
    if (!leg.tracking?.playerName || !leg.tracking.fixtureId) return leg

    const match = findPlayerStats(players, leg.tracking.playerName)
    if (!match) return leg

    const current = getPlayerStatValue(match.player.statistics[0], leg.tracking.market)
    if (current === null) return leg

    const { target, overUnder } = leg.tracking
    const updatedTracking = { ...leg.tracking, current }

    let status = leg.status
    if (overUnder === 'under') {
      if (current > target) status = 'miss'
      else if (isFinal) status = 'hit'
    } else {
      // over or unspecified — hit as soon as target is reached
      if (current >= target) status = 'hit'
      else if (isFinal) status = 'miss'
    }

    return { ...leg, status, tracking: updatedTracking }
  })

  return { legs: resolved, changed: !legsEqual(legs, resolved) }
}
