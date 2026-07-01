import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveMoments, type MomentInput, type MomentSlip } from './moments'

function slip(id: string, memberId: string, name: string, statuses: string[], opts: { odds?: string[]; isPrediction?: boolean } = {}): MomentSlip {
  return {
    id,
    memberId,
    memberName: name,
    isPrediction: opts.isPrediction ?? false,
    legs: statuses.map((status, i) => ({ status: status as MomentSlip['legs'][number]['status'], odds: opts.odds?.[i] ?? '+100', text: `leg ${i}` })),
  }
}

const noGames: MomentInput['games'] = []

test('a leg flipping to hit emits one leg_hit moment', () => {
  const prev: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Callum', ['pending', 'pending'])], games: noGames }
  const next: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Callum', ['hit', 'pending'])], games: noGames }
  const out = deriveMoments(prev, next)
  const hits = out.filter(m => m.type === 'leg_hit')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].dedupe_key, 'r1:leg:s1:0:hit')
})

test('one-leg-away fires once and not again on the next tick', () => {
  const a: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Tom', ['pending', 'pending'])], games: noGames }
  const b: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Tom', ['hit', 'pending'])], games: noGames }
  const first = deriveMoments(a, b)
  assert.equal(first.filter(m => m.type === 'near_miss').length, 1)
  // b → b: already one-leg-away, should NOT re-fire.
  const second = deriveMoments(b, b)
  assert.equal(second.filter(m => m.type === 'near_miss').length, 0)
})

test('a parlay busting emits a slip_bust', () => {
  const prev: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Sarah', ['hit', 'pending'])], games: noGames }
  const next: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Sarah', ['hit', 'miss'])], games: noGames }
  const out = deriveMoments(prev, next)
  const bust = out.filter(m => m.type === 'slip_bust')
  assert.equal(bust.length, 1)
  assert.equal(bust[0].dedupe_key, 'r1:bust:s1')
})

test('predictions are framed as "would have HIT" and still emit', () => {
  const prev: MomentInput = { roomId: 'r1', slips: [slip('p1', 'm2', 'Jordan', ['pending'], { isPrediction: true })], games: noGames }
  const next: MomentInput = { roomId: 'r1', slips: [slip('p1', 'm2', 'Jordan', ['hit'], { isPrediction: true })], games: noGames }
  const out = deriveMoments(prev, next)
  const hit = out.find(m => m.type === 'leg_hit')
  assert.ok(hit)
  assert.match(hit!.title, /would have HIT/)
})

test('kickoff and final fire on game transitions', () => {
  const prev: MomentInput = { roomId: 'r1', slips: [], games: [{ fixtureId: 'fx1', label: 'ARS v CHE', kickedOff: false, isFinal: false }] }
  const kicked: MomentInput = { roomId: 'r1', slips: [], games: [{ fixtureId: 'fx1', label: 'ARS v CHE', kickedOff: true, isFinal: false }] }
  assert.equal(deriveMoments(prev, kicked).filter(m => m.type === 'kickoff').length, 1)
  const final: MomentInput = { roomId: 'r1', slips: [], games: [{ fixtureId: 'fx1', label: 'ARS v CHE', kickedOff: true, isFinal: true }] }
  assert.equal(deriveMoments(kicked, final).filter(m => m.type === 'final').length, 1)
})

test('lead change emits when the leader busts and the next slip takes over', () => {
  // Callum leads (x10 vs Sarah x3); then Callum busts → Sarah leads.
  const prev: MomentInput = { roomId: 'r1', slips: [
    slip('s1', 'm1', 'Callum', ['hit', 'pending'], { odds: ['+400', '+100'] }),
    slip('s2', 'm2', 'Sarah', ['hit'], { odds: ['+200'] }),
  ], games: noGames }
  const next: MomentInput = { roomId: 'r1', slips: [
    slip('s1', 'm1', 'Callum', ['hit', 'miss'], { odds: ['+400', '+100'] }),
    slip('s2', 'm2', 'Sarah', ['hit'], { odds: ['+200'] }),
  ], games: noGames }
  const out = deriveMoments(prev, next)
  const lead = out.filter(m => m.type === 'lead_change')
  assert.equal(lead.length, 1)
  assert.equal(lead[0].dedupe_key, 'r1:lead:m2')
})

test('DEDUPE: two clients observing the same transition produce identical keys', () => {
  const prev: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Callum', ['pending', 'pending'])], games: noGames }
  const next: MomentInput = { roomId: 'r1', slips: [slip('s1', 'm1', 'Callum', ['hit', 'hit'])], games: noGames }
  const clientA = deriveMoments(prev, next).map(m => m.dedupe_key).sort()
  const clientB = deriveMoments(prev, next).map(m => m.dedupe_key).sort()
  assert.deepEqual(clientA, clientB)
  // And the keys are unique within one emit (Set size === length).
  assert.equal(new Set(clientA).size, clientA.length)
})
