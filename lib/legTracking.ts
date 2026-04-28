import type { Leg } from '@/types'
import { findPlayerMatchStats, getStatValue, type PlayerMatchStats } from '@/lib/sportradar'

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
  players: PlayerMatchStats[],
  isFinal: boolean
): { legs: Leg[]; changed: boolean } {
  const resolved = legs.map((leg) => {
    if (!leg.tracking?.playerName || !leg.tracking.fixtureId) return leg

    const player = findPlayerMatchStats(players, leg.tracking.playerName)
    if (!player) return leg

    const current = getStatValue(player, leg.tracking.market)
    if (current === null) return leg

    const { target, overUnder } = leg.tracking
    const updatedTracking = { ...leg.tracking, current }

    let status = leg.status
    if (overUnder === 'under') {
      if (current > target) status = 'miss'
      else if (isFinal) status = 'hit'
    } else {
      if (current >= target) status = 'hit'
      else if (isFinal) status = 'miss'
    }

    return { ...leg, status, tracking: updatedTracking }
  })

  return { legs: resolved, changed: !legsEqual(legs, resolved) }
}
