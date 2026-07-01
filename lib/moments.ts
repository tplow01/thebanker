import type { Leg, LegStatus, MomentType } from '@/types'
import { calcMultiplier, calcStatus } from '@/lib/helpers'

/** A slip as the derivation needs to see it (real or prediction). */
export interface MomentSlip {
  id: string
  memberId: string
  memberName: string
  legs: Pick<Leg, 'status' | 'odds' | 'text'>[]
  isPrediction: boolean
}

/** A game's live state, only the bits that produce feed events. */
export interface MomentGame {
  fixtureId: string
  label: string
  kickedOff: boolean
  isFinal: boolean
}

export interface MomentInput {
  roomId: string
  slips: MomentSlip[]
  games: MomentGame[]
}

/** A moment ready to upsert; dedupe_key collapses duplicate emits across clients. */
export interface MomentDraft {
  room_id: string
  dedupe_key: string
  type: MomentType
  member_id: string | null
  title: string
  body: string
}

function hitCount(legs: Pick<Leg, 'status'>[]): number {
  return legs.filter(l => l.status === 'hit').length
}

/** The leading (top multiplier, not busted) real slip's member id, or null. */
function leaderId(slips: MomentSlip[]): string | null {
  const live = slips
    .filter(s => !s.isPrediction && calcStatus(s.legs) !== 'busted')
    .sort((a, b) => calcMultiplier(b.legs) - calcMultiplier(a.legs))
  return live[0]?.memberId ?? null
}

/** True when a slip is one leg away: exactly one pending, none missed, ≥1 hit. */
function isOneLegAway(legs: Pick<Leg, 'status'>[]): boolean {
  const pending = legs.filter(l => l.status === 'pending').length
  const missed = legs.filter(l => l.status === 'miss').length
  const hit = legs.filter(l => l.status === 'hit').length
  return pending === 1 && missed === 0 && hit >= 1
}

/**
 * Derive the feed events implied by the transition prev → next. Pure: same
 * inputs always yield the same drafts (and the same dedupe keys), so any client
 * observing the transition emits identical rows that collapse to one.
 */
export function deriveMoments(prev: MomentInput, next: MomentInput): MomentDraft[] {
  const drafts: MomentDraft[] = []
  const room = next.roomId
  const prevById = new Map(prev.slips.map(s => [s.id, s]))
  const prevGameById = new Map(prev.games.map(g => [g.fixtureId, g]))

  // ── Game events ──────────────────────────────────────────────────────────
  for (const g of next.games) {
    const before = prevGameById.get(g.fixtureId)
    if (g.kickedOff && !(before?.kickedOff)) {
      drafts.push({ room_id: room, dedupe_key: `${room}:kickoff:${g.fixtureId}`, type: 'kickoff', member_id: null, title: 'Kick-off', body: `${g.label} is underway.` })
    }
    if (g.isFinal && !(before?.isFinal)) {
      drafts.push({ room_id: room, dedupe_key: `${room}:final:${g.fixtureId}`, type: 'final', member_id: null, title: 'Full-time', body: `${g.label} has finished.` })
    }
  }

  // ── Slip events ──────────────────────────────────────────────────────────
  for (const s of next.slips) {
    const before = prevById.get(s.id)
    const kind = s.isPrediction ? 'prediction' : 'slip'

    // New legs that flipped to hit since last time.
    if (before) {
      const from = before.legs
      s.legs.forEach((leg, i) => {
        if (leg.status === 'hit' && from[i]?.status !== 'hit') {
          const verb = s.isPrediction ? 'would have HIT' : 'just HIT'
          drafts.push({
            room_id: room,
            dedupe_key: `${room}:leg:${s.id}:${i}:hit`,
            type: 'leg_hit',
            member_id: s.memberId,
            title: `${s.memberName}'s ${kind} ${verb}`,
            body: leg.text ?? '',
          })
        }
      })
    }

    const status = calcStatus(s.legs)
    const wasStatus = before ? calcStatus(before.legs) : 'active'

    // Parlay busts.
    if (status === 'busted' && wasStatus !== 'busted') {
      drafts.push({
        room_id: room,
        dedupe_key: `${room}:bust:${s.id}`,
        type: 'slip_bust',
        member_id: s.memberId,
        title: s.isPrediction ? `${s.memberName}'s prediction busted` : `${s.memberName}'s parlay busted`,
        body: `${s.legs.length} legs · ${hitCount(s.legs)} hit`,
      })
    }

    // One leg away (fires once, when it first becomes true).
    if (isOneLegAway(s.legs) && !(before && isOneLegAway(before.legs))) {
      drafts.push({
        room_id: room,
        dedupe_key: `${room}:nearmiss:${s.id}`,
        type: 'near_miss',
        member_id: s.memberId,
        title: `${s.memberName} is one leg away`,
        body: `Riding on x${calcMultiplier(s.legs).toFixed(1)}.`,
      })
    }
  }

  // ── Lead change ──────────────────────────────────────────────────────────
  const nextLeader = leaderId(next.slips)
  const prevLeader = leaderId(prev.slips)
  if (nextLeader && nextLeader !== prevLeader) {
    const leader = next.slips.find(s => s.memberId === nextLeader)
    if (leader) {
      drafts.push({
        room_id: room,
        dedupe_key: `${room}:lead:${nextLeader}`,
        type: 'lead_change',
        member_id: nextLeader,
        title: `New leader: ${leader.memberName}`,
        body: `Out front at x${calcMultiplier(leader.legs).toFixed(1)}.`,
      })
    }
  }

  return drafts
}

export type { LegStatus }
