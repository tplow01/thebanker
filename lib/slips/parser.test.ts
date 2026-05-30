import test from 'node:test'
import assert from 'node:assert/strict'
import type { Match } from '@/types'
import { analyzeOcrTextQuality, parseSlipFromOcrText } from './parser'

const match: Match = {
  competition: 'Premier League',
  time: 0,
  homeName: 'Arsenal',
  homeCode: 'ARS',
  homeScore: 0,
  awayName: 'Chelsea',
  awayCode: 'CHE',
  awayScore: 0,
  stats: [],
  fixtureId: '12345',
  rosterStatus: 'ready',
  players: [
    { id: 'ars-saka', name: 'Bukayo Saka', teamSide: 'home', teamName: 'Arsenal', teamCode: 'ARS', position: 'FW' },
    { id: 'ars-odegaard', name: 'Martin Odegaard', teamSide: 'home', teamName: 'Arsenal', teamCode: 'ARS', position: 'MF' },
    { id: 'che-palmer', name: 'Cole Palmer', teamSide: 'away', teamName: 'Chelsea', teamCode: 'CHE', position: 'FW' },
    { id: 'che-jackson', name: 'Nicolas Jackson', teamSide: 'away', teamName: 'Chelsea', teamCode: 'CHE', position: 'FW' },
  ],
}

const fixtureLines = [
  'DraftKings Same Game Parlay',
  'Bukayo Saka Over 1.5 Shots +120',
  'Cole Palmer Over 0.5 Shots on Target +105',
  'Martin Odegaard Under 0.5 Assists +140',
  'Nicolas Jackson Over 1.5 Fouls Committed +100',
  'Total Goals Over 2.5 -110',
  'Both Teams to Score Yes -125',
  'Total Corners Over 9.5 -115',
  'Total Cards Over 4.5 -120',
  'Arsenal Moneyline -105',
  'Chelsea Team Total Goals Over 0.5 -135',
  'Arsenal Draw No Bet -170',
  'Arsenal to Win Either Half -160',
  'Cole Palmer Over 1.5 Shots +115',
  'Bukayo Saka To Score Anytime +190',
  'Martin Odegaard Over 0.5 Fouls Received +125',
  'Nicolas Jackson Over 0.5 Cards +300',
  'Arsenal Team Total Goals Over 1.5 +110',
  'Stake $20.00',
  'Potential Payout $142.00',
  'Total Odds +610',
  'Open Bets',
]

test('quality guard accepts typical sportsbook OCR text', () => {
  const quality = analyzeOcrTextQuality(fixtureLines.join('\n'))
  assert.equal(quality.ok, true)
})

test('quality guard rejects text without odds', () => {
  const quality = analyzeOcrTextQuality('DraftKings\nArsenal vs Chelsea\nStake $20')
  assert.equal(quality.ok, false)
  assert.match(quality.reason, /(No odds tokens|recognizable betting markets)/i)
})

test('deterministic parser returns many structured legs', () => {
  const parsed = parseSlipFromOcrText(fixtureLines.join('\n'), match)
  assert.ok(parsed.legs.length >= 14)
  assert.equal(parsed.sportsbook, 'DraftKings')
  assert.equal(parsed.betType, 'parlay')
})

test('parser maps player props to tracking payload', () => {
  const parsed = parseSlipFromOcrText('Bukayo Saka Over 1.5 Shots +120', match)
  assert.equal(parsed.legs.length, 1)
  const leg = parsed.legs[0]
  assert.equal(leg.pickType, 'player')
  assert.equal(leg.tracking?.playerName, 'Bukayo Saka')
  assert.equal(leg.tracking?.market, 'shots')
})

test('parser marks unknown line as unmatched diagnostic', () => {
  const parsed = parseSlipFromOcrText('Some random unrelated text', match)
  assert.equal(parsed.legs.length, 0)
  assert.ok(parsed.diagnostics.unmatchedLines.length >= 1)
})

test('parses PaddyPower fractional and "or more" player phrases', () => {
  const text = [
    'PP.',
    'Bet Builder (3 legs) 1.56/1',
    'Chelsea v Leeds',
    'Yes',
    'Both teams to Score?',
    'Dominic Calvert-Lewin',
    'Player Shots on Target 1 or More',
    'Over 7.5 Corners',
    'Stake £0.20',
  ].join('\n')

  const parsed = parseSlipFromOcrText(text, match)
  assert.equal(parsed.sportsbook, 'PaddyPower')
  assert.ok(parsed.legs.length >= 2)
  const playerLeg = parsed.legs.find(leg => leg.pickType === 'player')
  assert.ok(playerLeg)
  assert.equal(playerLeg?.tracking?.market, 'shots_on_goal')
  assert.equal(playerLeg?.overUnder, 'over')
  assert.equal(playerLeg?.target, 0.5)
  assert.ok(Boolean(playerLeg?.odds))
})

test('detects new US sportsbooks', () => {
  assert.equal(parseSlipFromOcrText('ESPN BET\nArsenal Win +120\nStake $10', match).sportsbook, 'ESPN Bet')
  assert.equal(parseSlipFromOcrText('BetRivers\nArsenal Win +120\nStake $10', match).sportsbook, 'BetRivers')
  assert.equal(parseSlipFromOcrText('SugarHouse\nArsenal Win +120\nStake $10', match).sportsbook, 'BetRivers')
  assert.equal(parseSlipFromOcrText('Hard Rock Bet\nArsenal Win +120\nStake $10', match).sportsbook, 'Hard Rock Bet')
  assert.equal(parseSlipFromOcrText('WynnBet\nArsenal Win +120\nStake $10', match).sportsbook, 'WynnBET')
})

test('detects international sportsbooks', () => {
  assert.equal(parseSlipFromOcrText('Betano\nArsenal Win 2.50\nStake €10', match).sportsbook, 'Betano')
  assert.equal(parseSlipFromOcrText('LiveScore Bet\nArsenal Win 2.50\nStake £10', match).sportsbook, 'LiveScore Bet')
})

test('detects UK system bets as parlay', () => {
  const parsed = parseSlipFromOcrText('Lucky 15\nArsenal Win +120\nStake $10', match)
  assert.equal(parsed.betType, 'parlay')
})

test('detects wager from "Your Stake" pattern', () => {
  const parsed = parseSlipFromOcrText('Arsenal Win +120\nYour Stake £5.00\nReturns £11.00', match)
  assert.equal(parsed.wager, 5)
})

test('detects wager from "Total bet" pattern', () => {
  const parsed = parseSlipFromOcrText('Arsenal Win +120\nTotal bet $10.00', match)
  assert.equal(parsed.wager, 10)
})

test('parses offsides market', () => {
  const parsed = parseSlipFromOcrText('Bukayo Saka Over 0.5 Offsides +200', match)
  assert.equal(parsed.legs.length, 1)
  assert.equal(parsed.legs[0].action, 'offsides')
})

test('parses interceptions market', () => {
  const parsed = parseSlipFromOcrText('Declan Rice Over 0.5 Interceptions +150', match)
  assert.equal(parsed.legs.length, 1)
  assert.equal(parsed.legs[0].action, 'interceptions')
})

test('parses key passes market', () => {
  const parsed = parseSlipFromOcrText('Cole Palmer Over 2.5 Key Passes +130', match)
  assert.equal(parsed.legs.length, 1)
  assert.equal(parsed.legs[0].action, 'key_passes')
})

test('parses Goals + Assists combined market', () => {
  const parsed = parseSlipFromOcrText('Cole Palmer Goals + Assists More 0.5', match)
  assert.equal(parsed.legs.length, 1)
  assert.equal(parsed.legs[0].action, 'score_or_assist')
})

test('parses Shot Attempted (Underdog label)', () => {
  const parsed = parseSlipFromOcrText('Bukayo Saka Shot Attempted 1.5 More', match)
  assert.equal(parsed.legs.length, 1)
  assert.equal(parsed.legs[0].action, 'shots')
})

test('noise filter blocks common UI strings', () => {
  const noise = [
    'Odds Boost',
    'Build A Bet',
    'Gamble Responsibly',
    'Bet Placed',
    'Betslip',
    'Add To Betslip',
    'Sign In',
  ]
  for (const line of noise) {
    const parsed = parseSlipFromOcrText(`Arsenal Win +120\nStake $10\n${line}`, match)
    const legs = parsed.legs
    const noiseLeg = legs.find(l => l.text.toLowerCase().includes(line.toLowerCase()))
    assert.ok(!noiseLeg, `Expected "${line}" to be filtered but it appeared as a leg`)
  }
})

test('parses PrizePicks "More" props without odds', () => {
  const text = [
    'PRIZEPICKS',
    'Current Lineup',
    'Andrey Santos',
    '1.5 Fouls',
    'More',
    'Ao Tanaka',
    '0.5 Shots',
    'More',
    'Cole Palmer',
    '0.5 Goals',
    'More',
  ].join('\n')
  const quality = analyzeOcrTextQuality(text)
  assert.equal(quality.ok, true)
  const parsed = parseSlipFromOcrText(text, match)
  assert.equal(parsed.sportsbook, 'PrizePicks')
  assert.ok(parsed.legs.length >= 1)
  assert.ok(parsed.legs.every(leg => leg.odds === 'N/A' || leg.pickType !== 'player'))
})
