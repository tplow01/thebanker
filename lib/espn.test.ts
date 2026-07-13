import test from 'node:test'
import assert from 'node:assert/strict'
import { parseEspnMatchPatch, parseEspnPlayers, type EspnSummary } from './espn'
import { SPORT_REGISTRY } from './sports/registry'

// Minimal synthetic NFL summary mirroring ESPN's real shape:
// boxscore.players[team].statistics[group].{labels, athletes[].stats}
const nflSummary: EspnSummary = {
  header: {
    competitions: [{
      competitors: [
        { homeAway: 'home', score: '21', team: { id: '1', abbreviation: 'KC', displayName: 'Chiefs' } },
        { homeAway: 'away', score: '17', team: { id: '2', abbreviation: 'BUF', displayName: 'Bills' } },
      ],
      status: { displayClock: '8:12', period: 3, type: { state: 'in' } },
    }],
  },
  boxscore: {
    teams: [
      { homeAway: 'home', team: { id: '1' }, statistics: [{ name: 'totalYards', displayValue: '312' }] },
      { homeAway: 'away', team: { id: '2' }, statistics: [{ name: 'totalYards', displayValue: '288' }] },
    ],
    players: [
      {
        team: { id: '1', abbreviation: 'KC', displayName: 'Chiefs' },
        statistics: [
          {
            name: 'passing',
            labels: ['C/ATT', 'YDS', 'AVG', 'TD', 'INT'],
            athletes: [{ athlete: { id: '10', displayName: 'Patrick Mahomes' }, stats: ['22/30', '287', '9.6', '3', '1'] }],
          },
          {
            name: 'rushing',
            labels: ['CAR', 'YDS', 'AVG', 'TD'],
            athletes: [{ athlete: { id: '11', displayName: 'Isiah Pacheco' }, stats: ['14', '68', '4.9', '1'] }],
          },
          {
            name: 'receiving',
            labels: ['REC', 'YDS', 'AVG', 'TD'],
            athletes: [{ athlete: { id: '12', displayName: 'Travis Kelce' }, stats: ['7', '89', '12.7', '1'] }],
          },
        ],
      },
    ],
  },
}

const mlbSummary: EspnSummary = {
  header: {
    competitions: [{
      competitors: [
        { homeAway: 'home', score: '4', team: { id: '5', abbreviation: 'NYY', displayName: 'Yankees' } },
        { homeAway: 'away', score: '2', team: { id: '6', abbreviation: 'BOS', displayName: 'Red Sox' } },
      ],
      status: { displayClock: '', period: 7, type: { state: 'in', shortDetail: 'Top 7th' } },
    }],
  },
  boxscore: {
    teams: [
      { homeAway: 'home', team: { id: '5' }, statistics: [{ name: 'hits', displayValue: '8' }] },
      { homeAway: 'away', team: { id: '6' }, statistics: [{ name: 'hits', displayValue: '5' }] },
    ],
    players: [
      {
        team: { id: '5', abbreviation: 'NYY', displayName: 'Yankees' },
        statistics: [
          {
            name: 'batting',
            labels: ['AB', 'R', 'H', 'RBI', 'HR', 'BB', 'K'],
            athletes: [{ athlete: { id: '20', displayName: 'Aaron Judge' }, stats: ['3', '1', '2', '2', '1', '1', '0'] }],
          },
          {
            name: 'pitching',
            labels: ['IP', 'H', 'R', 'ER', 'BB', 'K', 'HR'],
            athletes: [{ athlete: { id: '21', displayName: 'Gerrit Cole' }, stats: ['6.1', '5', '2', '2', '1', '8', '0'] }],
          },
        ],
      },
    ],
  },
}

test('parseEspnMatchPatch: parses NFL live state with quarter clock', () => {
  const patch = parseEspnMatchPatch(nflSummary, SPORT_REGISTRY.nfl)
  assert.equal(patch.homeScore, 21)
  assert.equal(patch.awayScore, 17)
  assert.ok(patch.time > 0)
  assert.equal(patch.timeDisplay, 'Q3 8:12')
  assert.deepEqual(
    patch.stats.find(([label]) => label === 'TOTAL YARDS'),
    ['TOTAL YARDS', '312 - 288']
  )
})

test('parseEspnMatchPatch: parses MLB innings display', () => {
  const patch = parseEspnMatchPatch(mlbSummary, SPORT_REGISTRY.mlb)
  assert.equal(patch.timeDisplay, 'Top 7th')
  assert.deepEqual(
    patch.stats.find(([label]) => label === 'HITS'),
    ['HITS', '8 - 5']
  )
})

test('parseEspnPlayers: maps NFL passing/rushing/receiving into PlayerMatchStats', () => {
  const players = parseEspnPlayers(nflSummary, SPORT_REGISTRY.nfl)
  const mahomes = players.find(p => p.name === 'Patrick Mahomes')!
  assert.equal(mahomes.passingYards, 287)
  assert.equal(mahomes.passingTds, 3)
  assert.equal(mahomes.interceptionsThrown, 1)
  const kelce = players.find(p => p.name === 'Travis Kelce')!
  assert.equal(kelce.receptions, 7)
  assert.equal(kelce.receivingYards, 89)
  assert.equal(kelce.receivingTds, 1)
})

test('parseEspnPlayers: maps MLB batting and pitching (IP → outs)', () => {
  const players = parseEspnPlayers(mlbSummary, SPORT_REGISTRY.mlb)
  const judge = players.find(p => p.name === 'Aaron Judge')!
  assert.equal(judge.hits, 2)
  assert.equal(judge.homeRuns, 1)
  assert.equal(judge.rbis, 2)
  const cole = players.find(p => p.name === 'Gerrit Cole')!
  assert.equal(cole.pitcherStrikeouts, 8)
  assert.equal(cole.outsRecorded, 19) // 6.1 IP = 6*3 + 1
})
