import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getGameStatus } from './helpers'

test('getGameStatus: final when time < 0', () => {
  assert.equal(getGameStatus({ time: -1 }), 'final')
})

test('getGameStatus: upcoming when time is 0', () => {
  assert.equal(getGameStatus({ time: 0 }), 'upcoming')
})

test('getGameStatus: live when time > 0', () => {
  assert.equal(getGameStatus({ time: 1 }), 'live')
  assert.equal(getGameStatus({ time: 67 }), 'live')
})
