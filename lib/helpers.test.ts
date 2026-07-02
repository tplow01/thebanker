import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getGameStatus, formatMult } from './helpers'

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

test('formatMult: one decimal below 100', () => {
  assert.equal(formatMult(1.5), 'x1.5')
  assert.equal(formatMult(12.34), 'x12.3')
  assert.equal(formatMult(99.9), 'x99.9')
})

test('formatMult: no decimal in the hundreds', () => {
  assert.equal(formatMult(100), 'x100')
  assert.equal(formatMult(523.7), 'x524')
})

test('formatMult: k suffix from 1000', () => {
  assert.equal(formatMult(1000), 'x1.0k')
  assert.equal(formatMult(1234.5), 'x1.2k')
  assert.equal(formatMult(15000), 'x15.0k')
})

test('formatMult: m suffix from 1e6', () => {
  assert.equal(formatMult(1_500_000), 'x1.5m')
})
