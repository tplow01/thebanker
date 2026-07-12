# Universal Slips + Multi-Sport (Phase 1: NFL + MLB) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any sportsbook's slip parses, and NFL + MLB rooms track live via a sport registry backed by ESPN's free endpoints.

**Architecture:** A sport registry (`lib/sports/registry.ts`) holds per-sport config (ESPN path, stat catalog, clock shape, vision market vocab). A universal ESPN provider (`lib/espn.ts`) normalises any registry sport into the existing `PlayerMatchStats`/match-patch shapes. Slip parsing stays Claude-vision-primary; the prompt gains NFL/MLB action maps and an unknown-book rule. New `TrackableMarket` values + `getStatValue` cases make `legTracking.ts` grade the new sports with zero changes to its resolver logic.

**Tech Stack:** Next.js 16.2.4 App Router, React 19, TypeScript, Vitest (existing `*.test.ts` pattern), Anthropic SDK, ESPN public site API.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-12-universal-slips-multisport-design.md`. Canon: `context/strategy.md`.
- Design values only from `lib/tokens.ts` (`C`, `T`, `S`, `R`); label tags follow existing RoomHome vocabulary; `R.base = 4`; UPPERCASE labels.
- Lime is the only accent; new badges use neutral surface2/borderAccent styling, red only for miss.
- No new npm dependencies. No paid providers. ESPN base: `https://site.api.espn.com/apis/site/v2/sports`.
- Run tests with `npx vitest run <file>`. Type check with `npx tsc --noEmit`.
- Commit after every task with the message given in the task.
- This Next.js version has breaking changes — if touching route handlers, `params` is a Promise (`{ params }: { params: Promise<{...}> }`) as in existing routes.

---

### Task 1: Sport registry

**Files:**
- Create: `lib/sports/registry.ts`
- Test: `lib/sports/registry.test.ts`

**Interfaces:**
- Produces: `SPORT_REGISTRY: Record<string, SportConfig>`, `getSportConfig(sport: string | undefined): SportConfig | null`, `isRegistrySport(sport: string | undefined): boolean`, and the `SportConfig` type below. Later tasks rely on fields exactly as named.

- [ ] **Step 1: Write the failing test**

```ts
// lib/sports/registry.test.ts
import { describe, it, expect } from 'vitest'
import { SPORT_REGISTRY, getSportConfig, isRegistrySport } from './registry'

describe('sport registry', () => {
  it('has nfl and mlb entries with ESPN paths', () => {
    expect(SPORT_REGISTRY.nfl.espnPath).toBe('football/nfl')
    expect(SPORT_REGISTRY.mlb.espnPath).toBe('baseball/mlb')
  })

  it('getSportConfig resolves case-insensitively and returns null for unknown', () => {
    expect(getSportConfig('NFL')?.key).toBe('nfl')
    expect(getSportConfig('soccer')).toBeNull()
    expect(getSportConfig(undefined)).toBeNull()
  })

  it('isRegistrySport is true only for registry sports', () => {
    expect(isRegistrySport('mlb')).toBe(true)
    expect(isRegistrySport('basketball')).toBe(false)
  })

  it('every entry has a non-empty stat catalog and icon', () => {
    for (const cfg of Object.values(SPORT_REGISTRY)) {
      expect(cfg.statCatalog.length).toBeGreaterThan(0)
      expect(cfg.icon.length).toBeGreaterThan(0)
      expect(cfg.pollMs).toBeGreaterThanOrEqual(15000)
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/sports/registry.test.ts`
Expected: FAIL — cannot resolve `./registry`

- [ ] **Step 3: Write the implementation**

```ts
// lib/sports/registry.ts
// Sport registry — one entry per ESPN-backed sport. Soccer (Sportmonks) and
// NBA (theStatsAPI) are NOT here; they keep their existing dedicated paths.
// Adding a sport = one entry here + PlayerMatchStats fields + getStatValue cases.

export interface SportStatDef {
  /** Display label in the STATS tab, UPPERCASE. */
  label: string
  /** ESPN boxscore team-statistics `name` keys, first match wins. */
  keys: string[]
}

export interface SportConfig {
  key: string
  label: string
  espnPath: string
  /** parlay.ts / Odds API sport key for market discovery. */
  oddsApiKey: string
  icon: string
  clockShape: 'quarters' | 'innings'
  pollMs: number
  statCatalog: SportStatDef[]
}

export const SPORT_REGISTRY: Record<string, SportConfig> = {
  nfl: {
    key: 'nfl',
    label: 'NFL',
    espnPath: 'football/nfl',
    oddsApiKey: 'americanfootball_nfl',
    icon: '🏈',
    clockShape: 'quarters',
    pollMs: 20_000,
    statCatalog: [
      { label: 'TOTAL YARDS', keys: ['totalYards'] },
      { label: 'PASS YDS', keys: ['netPassingYards', 'passingYards'] },
      { label: 'RUSH YDS', keys: ['rushingYards'] },
      { label: 'FIRST DOWNS', keys: ['firstDowns'] },
      { label: 'TURNOVERS', keys: ['turnovers'] },
      { label: 'SACKS', keys: ['sacksYardsLost', 'sacks'] },
      { label: 'POSS', keys: ['possessionTime'] },
      { label: 'PENALTIES', keys: ['totalPenaltiesYards'] },
    ],
  },
  mlb: {
    key: 'mlb',
    label: 'MLB',
    espnPath: 'baseball/mlb',
    oddsApiKey: 'baseball_mlb',
    icon: '⚾',
    clockShape: 'innings',
    pollMs: 20_000,
    statCatalog: [
      { label: 'HITS', keys: ['hits'] },
      { label: 'RUNS', keys: ['runs'] },
      { label: 'ERRORS', keys: ['errors'] },
      { label: 'HOME RUNS', keys: ['homeRuns'] },
      { label: 'STRIKEOUTS', keys: ['strikeouts'] },
      { label: 'WALKS', keys: ['walks'] },
      { label: 'LOB', keys: ['leftOnBase'] },
    ],
  },
}

export function getSportConfig(sport: string | undefined): SportConfig | null {
  if (!sport) return null
  return SPORT_REGISTRY[sport.toLowerCase()] ?? null
}

export function isRegistrySport(sport: string | undefined): boolean {
  return getSportConfig(sport) !== null
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/sports/registry.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/sports/registry.ts lib/sports/registry.test.ts
git commit -m "feat: sport registry for ESPN-backed sports (nfl, mlb)"
```

---

### Task 2: NFL/MLB trackable markets and stat values

**Files:**
- Modify: `types/index.ts` (the `TrackableMarket` union, lines 8–39)
- Modify: `lib/thestatsapi.ts` (`PlayerMatchStats` interface ~line 179; `getStatValue` ~line 517)
- Test: `lib/statValues.test.ts` (create)

**Interfaces:**
- Consumes: existing `TrackableMarket`, `PlayerMatchStats`, `getStatValue(player, market): number | null`.
- Produces: new `TrackableMarket` values (exact strings): `passing_yards`, `passing_tds`, `interceptions_thrown`, `rushing_yards`, `receiving_yards`, `receptions`, `anytime_td`, `kicking_points`, `hits`, `total_bases`, `home_runs`, `rbis`, `runs_scored`, `stolen_bases`, `pitcher_strikeouts`, `outs_recorded`, `hits_allowed`, `walks_allowed`. New optional `PlayerMatchStats` fields (all `number | null | undefined`): `passingYards`, `passingTds`, `interceptionsThrown`, `rushingYards`, `rushingTds`, `receivingYards`, `receivingTds`, `receptions`, `kickingPoints`, `hits`, `totalBases`, `homeRuns`, `rbis`, `runsScored`, `stolenBases`, `pitcherStrikeouts`, `outsRecorded`, `hitsAllowed`, `walksAllowed`.

- [ ] **Step 1: Write the failing test**

```ts
// lib/statValues.test.ts
import { describe, it, expect } from 'vitest'
import { getStatValue, type PlayerMatchStats } from './thestatsapi'

const base: PlayerMatchStats = {
  id: '1', name: 'Test Player', teamSide: 'home', teamName: 'Home', teamCode: 'HOM',
  goals: 0, assists: 0, shotsOnTarget: 0, shotsTotal: 0, saves: 0,
  foulsCommitted: 0, foulsDrawn: 0, yellowCards: 0, redCards: 0, passes: null, tackles: null,
}

describe('getStatValue — NFL markets', () => {
  it('reads passing yards and tds', () => {
    const p = { ...base, passingYards: 287, passingTds: 3 }
    expect(getStatValue(p, 'passing_yards')).toBe(287)
    expect(getStatValue(p, 'passing_tds')).toBe(3)
  })

  it('anytime_td sums rushing + receiving TDs', () => {
    const p = { ...base, rushingTds: 1, receivingTds: 1 }
    expect(getStatValue(p, 'anytime_td')).toBe(2)
  })

  it('returns null when the stat is absent (final-grade tier)', () => {
    expect(getStatValue(base, 'receiving_yards')).toBeNull()
    expect(getStatValue(base, 'anytime_td')).toBeNull()
  })
})

describe('getStatValue — MLB markets', () => {
  it('reads batter and pitcher stats', () => {
    const p = { ...base, hits: 2, totalBases: 5, pitcherStrikeouts: 8, outsRecorded: 18 }
    expect(getStatValue(p, 'hits')).toBe(2)
    expect(getStatValue(p, 'total_bases')).toBe(5)
    expect(getStatValue(p, 'pitcher_strikeouts')).toBe(8)
    expect(getStatValue(p, 'outs_recorded')).toBe(18)
  })

  it('returns null for absent MLB stats', () => {
    expect(getStatValue(base, 'home_runs')).toBeNull()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/statValues.test.ts`
Expected: FAIL — TS errors: `'passing_yards'` not assignable to `TrackableMarket`, unknown fields.

- [ ] **Step 3: Extend the types and getStatValue**

In `types/index.ts`, inside the `TrackableMarket` union after the `| 'triple_double'` line and before `| 'custom'`, add:

```ts
  // NFL player props
  | 'passing_yards'
  | 'passing_tds'
  | 'interceptions_thrown'
  | 'rushing_yards'
  | 'receiving_yards'
  | 'receptions'
  | 'anytime_td'
  | 'kicking_points'
  // MLB player props
  | 'hits'
  | 'total_bases'
  | 'home_runs'
  | 'rbis'
  | 'runs_scored'
  | 'stolen_bases'
  | 'pitcher_strikeouts'
  | 'outs_recorded'
  | 'hits_allowed'
  | 'walks_allowed'
```

In `lib/thestatsapi.ts`, at the end of the `PlayerMatchStats` interface (after `turnovers?: number`), add:

```ts
  // NFL (undefined/null = stat not provided → final-grade tier)
  passingYards?: number | null
  passingTds?: number | null
  interceptionsThrown?: number | null
  rushingYards?: number | null
  rushingTds?: number | null
  receivingYards?: number | null
  receivingTds?: number | null
  receptions?: number | null
  kickingPoints?: number | null
  // MLB
  hits?: number | null
  totalBases?: number | null
  homeRuns?: number | null
  rbis?: number | null
  runsScored?: number | null
  stolenBases?: number | null
  pitcherStrikeouts?: number | null
  outsRecorded?: number | null
  hitsAllowed?: number | null
  walksAllowed?: number | null
```

In `getStatValue`, before `case 'custom': return null`, add:

```ts
    // NFL
    case 'passing_yards': return player.passingYards ?? null
    case 'passing_tds': return player.passingTds ?? null
    case 'interceptions_thrown': return player.interceptionsThrown ?? null
    case 'rushing_yards': return player.rushingYards ?? null
    case 'receiving_yards': return player.receivingYards ?? null
    case 'receptions': return player.receptions ?? null
    case 'anytime_td': {
      const rush = player.rushingTds ?? null
      const rec = player.receivingTds ?? null
      if (rush === null && rec === null) return null
      return (rush ?? 0) + (rec ?? 0)
    }
    case 'kicking_points': return player.kickingPoints ?? null
    // MLB
    case 'hits': return player.hits ?? null
    case 'total_bases': return player.totalBases ?? null
    case 'home_runs': return player.homeRuns ?? null
    case 'rbis': return player.rbis ?? null
    case 'runs_scored': return player.runsScored ?? null
    case 'stolen_bases': return player.stolenBases ?? null
    case 'pitcher_strikeouts': return player.pitcherStrikeouts ?? null
    case 'outs_recorded': return player.outsRecorded ?? null
    case 'hits_allowed': return player.hitsAllowed ?? null
    case 'walks_allowed': return player.walksAllowed ?? null
```

- [ ] **Step 4: Run tests and type check**

Run: `npx vitest run lib/statValues.test.ts && npx tsc --noEmit`
Expected: PASS, no type errors. (Existing `getStatValue` switch is exhaustive over the union — if tsc flags missing cases elsewhere, those are real omissions from this step; add them.)

- [ ] **Step 5: Run the full existing test suite for regressions**

Run: `npx vitest run`
Expected: all existing tests still PASS.

- [ ] **Step 6: Commit**

```bash
git add types/index.ts lib/thestatsapi.ts lib/statValues.test.ts
git commit -m "feat: NFL and MLB trackable markets + stat values"
```

---

### Task 3: Universal ESPN provider

**Files:**
- Create: `lib/espn.ts`
- Test: `lib/espn.test.ts`

**Interfaces:**
- Consumes: `SportConfig`, `getSportConfig` from Task 1; `PlayerMatchStats` from `@/lib/thestatsapi`.
- Produces:
  - `fetchEspnSummary(espnPath: string, eventId: string): Promise<EspnSummary | null>`
  - `fetchEspnScoreboard(espnPath: string, date?: string): Promise<EspnScoreboardEvent[]>` (date `YYYYMMDD`)
  - `parseEspnMatchPatch(summary: EspnSummary, cfg: SportConfig): EspnMatchPatch` where `EspnMatchPatch = { time: number; timeDisplay: string | null; homeScore: number; awayScore: number; stats: [string, string][] }` (`time`: 0 = pre, -1 = final, ≥1 = live)
  - `parseEspnPlayers(summary: EspnSummary, cfg: SportConfig): PlayerMatchStats[]`

- [ ] **Step 1: Write the failing test (synthetic ESPN fixtures)**

```ts
// lib/espn.test.ts
import { describe, it, expect } from 'vitest'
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

describe('parseEspnMatchPatch', () => {
  it('parses NFL live state with quarter clock', () => {
    const patch = parseEspnMatchPatch(nflSummary, SPORT_REGISTRY.nfl)
    expect(patch.homeScore).toBe(21)
    expect(patch.awayScore).toBe(17)
    expect(patch.time).toBeGreaterThan(0)
    expect(patch.timeDisplay).toBe('Q3 8:12')
    expect(patch.stats).toContainEqual(['TOTAL YARDS', '312 - 288'])
  })

  it('parses MLB innings display', () => {
    const patch = parseEspnMatchPatch(mlbSummary, SPORT_REGISTRY.mlb)
    expect(patch.timeDisplay).toBe('Top 7th')
    expect(patch.stats).toContainEqual(['HITS', '8 - 5'])
  })
})

describe('parseEspnPlayers', () => {
  it('maps NFL passing/rushing/receiving into PlayerMatchStats', () => {
    const players = parseEspnPlayers(nflSummary, SPORT_REGISTRY.nfl)
    const mahomes = players.find(p => p.name === 'Patrick Mahomes')!
    expect(mahomes.passingYards).toBe(287)
    expect(mahomes.passingTds).toBe(3)
    expect(mahomes.interceptionsThrown).toBe(1)
    const kelce = players.find(p => p.name === 'Travis Kelce')!
    expect(kelce.receptions).toBe(7)
    expect(kelce.receivingYards).toBe(89)
    expect(kelce.receivingTds).toBe(1)
  })

  it('maps MLB batting and pitching (IP → outs)', () => {
    const players = parseEspnPlayers(mlbSummary, SPORT_REGISTRY.mlb)
    const judge = players.find(p => p.name === 'Aaron Judge')!
    expect(judge.hits).toBe(2)
    expect(judge.homeRuns).toBe(1)
    expect(judge.rbis).toBe(2)
    const cole = players.find(p => p.name === 'Gerrit Cole')!
    expect(cole.pitcherStrikeouts).toBe(8)
    expect(cole.outsRecorded).toBe(19) // 6.1 IP = 6*3 + 1
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/espn.test.ts`
Expected: FAIL — cannot resolve `./espn`

- [ ] **Step 3: Write the implementation**

```ts
// lib/espn.ts
// Universal ESPN provider for registry sports (NFL, MLB, later NHL).
// Soccer keeps espnSoccer.ts (different roster shape); NBA keeps its route.
import type { PlayerMatchStats } from '@/lib/thestatsapi'
import type { MatchTeamSide } from '@/types'
import type { SportConfig } from '@/lib/sports/registry'

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports'

type ESPNTeamStat = { name: string; displayValue?: string }
type ESPNCompetitor = {
  homeAway: 'home' | 'away'
  score?: string
  team: { id: string; abbreviation?: string; displayName?: string }
}
type ESPNStatus = {
  displayClock?: string
  period?: number
  type?: { state?: string; shortDetail?: string; completed?: boolean }
}
type ESPNPlayerGroup = {
  name: string
  labels?: string[]
  athletes?: { athlete: { id: string; displayName: string }; stats?: string[] }[]
}
type ESPNPlayersTeam = {
  team: { id: string; abbreviation?: string; displayName?: string }
  statistics?: ESPNPlayerGroup[]
}

export interface EspnSummary {
  header?: { competitions?: { competitors?: ESPNCompetitor[]; status?: ESPNStatus }[] }
  boxscore?: {
    teams?: { homeAway: 'home' | 'away'; team?: { id: string }; statistics?: ESPNTeamStat[] }[]
    players?: ESPNPlayersTeam[]
  }
}

export interface EspnScoreboardEvent {
  id: string
  date: string
  name: string
  status: { type: { state: string; shortDetail?: string } }
  competitions: { competitors: ESPNCompetitor[] }[]
}

export async function fetchEspnSummary(espnPath: string, eventId: string): Promise<EspnSummary | null> {
  const res = await fetch(`${ESPN_BASE}/${espnPath}/summary?event=${encodeURIComponent(eventId)}`, {
    next: { revalidate: 15 },
  })
  if (!res.ok) return null
  return (await res.json()) as EspnSummary
}

export async function fetchEspnScoreboard(espnPath: string, date?: string): Promise<EspnScoreboardEvent[]> {
  const qs = date ? `?dates=${date}` : ''
  const res = await fetch(`${ESPN_BASE}/${espnPath}/scoreboard${qs}`, { next: { revalidate: 60 } })
  if (!res.ok) return []
  const data = (await res.json()) as { events?: EspnScoreboardEvent[] }
  return data.events ?? []
}

export interface EspnMatchPatch {
  time: number // 0 = pre, -1 = final, >=1 = live
  timeDisplay: string | null
  homeScore: number
  awayScore: number
  stats: [string, string][]
}

function teamStatValue(stats: ESPNTeamStat[] | undefined, keys: string[]): string | null {
  for (const key of keys) {
    const hit = (stats ?? []).find(s => s.name === key)
    if (hit?.displayValue != null) return hit.displayValue
  }
  return null
}

export function parseEspnMatchPatch(summary: EspnSummary, cfg: SportConfig): EspnMatchPatch {
  const comp = summary.header?.competitions?.[0]
  const home = comp?.competitors?.find(c => c.homeAway === 'home')
  const away = comp?.competitors?.find(c => c.homeAway === 'away')
  const status = comp?.status
  const state = status?.type?.state ?? 'pre'

  let time = 0
  if (state === 'post') time = -1
  else if (state === 'in') time = Math.max(1, status?.period ?? 1)

  let timeDisplay: string | null = null
  if (state === 'in') {
    timeDisplay = cfg.clockShape === 'innings'
      ? (status?.type?.shortDetail ?? (status?.period ? `Inning ${status.period}` : null))
      : (status?.period ? `Q${status.period} ${status?.displayClock ?? ''}`.trim() : null)
  } else if (state === 'post') {
    timeDisplay = 'FINAL'
  }

  const teams = summary.boxscore?.teams ?? []
  const homeStats = teams.find(t => t.homeAway === 'home')?.statistics
  const awayStats = teams.find(t => t.homeAway === 'away')?.statistics
  const stats: [string, string][] = []
  for (const def of cfg.statCatalog) {
    const h = teamStatValue(homeStats, def.keys)
    const a = teamStatValue(awayStats, def.keys)
    if (h == null && a == null) continue // omitted = "not tracked", never fake 0-0
    stats.push([def.label, `${h ?? 0} - ${a ?? 0}`])
  }

  return {
    time,
    timeDisplay,
    homeScore: parseInt(home?.score ?? '0') || 0,
    awayScore: parseInt(away?.score ?? '0') || 0,
    stats,
  }
}

// ── player stats ────────────────────────────────────────────────────────────

function num(v: string | undefined): number | null {
  if (v == null || v === '' || v === '--') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** "6.1" innings pitched → 19 outs (whole innings ×3 + partial outs). */
function ipToOuts(v: string | undefined): number | null {
  if (v == null || v === '') return null
  const m = v.match(/^(\d+)(?:\.(\d))?$/)
  if (!m) return null
  return Number(m[1]) * 3 + (m[2] ? Number(m[2]) : 0)
}

type StatWriter = (p: PlayerMatchStats, stats: string[], labels: string[]) => void

function labelIdx(labels: string[], label: string): number {
  return labels.findIndex(l => l.toUpperCase() === label.toUpperCase())
}
function read(stats: string[], labels: string[], label: string): number | null {
  const i = labelIdx(labels, label)
  return i >= 0 ? num(stats[i]) : null
}

// Per-sport group writers: ESPN group name → how its columns land on PlayerMatchStats.
const GROUP_WRITERS: Record<string, Record<string, StatWriter>> = {
  nfl: {
    passing: (p, s, l) => {
      p.passingYards = read(s, l, 'YDS')
      p.passingTds = read(s, l, 'TD')
      p.interceptionsThrown = read(s, l, 'INT')
    },
    rushing: (p, s, l) => {
      p.rushingYards = read(s, l, 'YDS')
      p.rushingTds = read(s, l, 'TD')
    },
    receiving: (p, s, l) => {
      p.receptions = read(s, l, 'REC')
      p.receivingYards = read(s, l, 'YDS')
      p.receivingTds = read(s, l, 'TD')
    },
    kicking: (p, s, l) => {
      p.kickingPoints = read(s, l, 'PTS')
    },
  },
  mlb: {
    batting: (p, s, l) => {
      p.hits = read(s, l, 'H')
      p.runsScored = read(s, l, 'R')
      p.rbis = read(s, l, 'RBI')
      p.homeRuns = read(s, l, 'HR')
      p.stolenBases = read(s, l, 'SB')
    },
    pitching: (p, s, l) => {
      const ip = labelIdx(l, 'IP')
      p.outsRecorded = ip >= 0 ? ipToOuts(s[ip]) : null
      p.pitcherStrikeouts = read(s, l, 'K')
      p.hitsAllowed = read(s, l, 'H')
      p.walksAllowed = read(s, l, 'BB')
    },
  },
}

export function parseEspnPlayers(summary: EspnSummary, cfg: SportConfig): PlayerMatchStats[] {
  const comp = summary.header?.competitions?.[0]
  const homeId = comp?.competitors?.find(c => c.homeAway === 'home')?.team.id
  const writers = GROUP_WRITERS[cfg.key] ?? {}
  const byId = new Map<string, PlayerMatchStats>()

  for (const team of summary.boxscore?.players ?? []) {
    const teamSide: MatchTeamSide = team.team.id === homeId ? 'home' : 'away'
    const comps = comp?.competitors ?? []
    const teamMeta = comps.find(c => c.team.id === team.team.id)?.team
    const teamName = teamMeta?.displayName ?? team.team.displayName ?? ''
    const teamCode = teamMeta?.abbreviation ?? team.team.abbreviation ?? ''

    for (const group of team.statistics ?? []) {
      const writer = writers[group.name]
      if (!writer) continue
      for (const entry of group.athletes ?? []) {
        const id = entry.athlete.id
        let p = byId.get(id)
        if (!p) {
          p = {
            id, name: entry.athlete.displayName, teamSide, teamName, teamCode,
            goals: 0, assists: 0, shotsOnTarget: 0, shotsTotal: 0, saves: 0,
            foulsCommitted: 0, foulsDrawn: 0, yellowCards: 0, redCards: 0,
            passes: null, tackles: null,
          }
          byId.set(id, p)
        }
        writer(p, entry.stats ?? [], group.labels ?? [])
      }
    }
  }
  return Array.from(byId.values())
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/espn.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/espn.ts lib/espn.test.ts
git commit -m "feat: universal ESPN provider (summary, scoreboard, NFL/MLB player stats)"
```

---

### Task 4: ESPN live-stats route + RoomClient wiring

**Files:**
- Create: `app/api/live-stats/espn/[sport]/[gameId]/route.ts`
- Modify: `components/RoomClient.tsx` (poll URL selection, ~lines 410–480)

**Interfaces:**
- Consumes: `fetchEspnSummary`, `parseEspnMatchPatch`, `parseEspnPlayers` (Task 3); `getSportConfig`, `isRegistrySport` (Task 1).
- Produces: `GET /api/live-stats/espn/:sport/:gameId` → `{ patch: EspnMatchPatch, players: PlayerMatchStats[] } | { error: string }` (404 unknown sport, 502 ESPN unavailable). RoomClient uses it for any match whose `sport` is a registry sport.

- [ ] **Step 1: Read the existing NBA route as the reference pattern**

Run: `cat 'app/api/live-stats/nba/[gameId]/route.ts'`
Match its response envelope and error handling exactly; keep the same field names so RoomClient consumes both identically.

- [ ] **Step 2: Write the route**

```ts
// app/api/live-stats/espn/[sport]/[gameId]/route.ts
import { NextResponse } from 'next/server'
import { fetchEspnSummary, parseEspnMatchPatch, parseEspnPlayers } from '@/lib/espn'
import { getSportConfig } from '@/lib/sports/registry'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sport: string; gameId: string }> }
) {
  const { sport, gameId } = await params
  const cfg = getSportConfig(sport)
  if (!cfg) return NextResponse.json({ error: `Unknown sport: ${sport}` }, { status: 404 })

  const summary = await fetchEspnSummary(cfg.espnPath, gameId)
  if (!summary) return NextResponse.json({ error: 'ESPN summary unavailable' }, { status: 502 })

  return NextResponse.json({
    patch: parseEspnMatchPatch(summary, cfg),
    players: parseEspnPlayers(summary, cfg),
  })
}
```

Adjust the envelope in this step if the NBA route read in Step 1 uses different top-level field names — RoomClient consumption must stay uniform.

- [ ] **Step 3: Wire RoomClient**

In `components/RoomClient.tsx`, at both poll-URL selection sites (~line 415 and ~line 474), add a registry branch ahead of the existing ternaries. Import at top:

```ts
import { isRegistrySport } from '@/lib/sports/registry'
```

and change the URL selection to (second site shown; mirror at the first, which lacks the NBA branch):

```ts
const url = isRegistrySport(m.sport)
  ? `/api/live-stats/espn/${encodeURIComponent(m.sport!.toLowerCase())}/${encodeURIComponent(m.fixtureId ?? '')}`
  : m.sport === 'basketball'
    ? `/api/live-stats/nba/${encodeURIComponent(m.fixtureId ?? '')}`
    : isWorldCup(m)
      ? `/api/live-stats/world-cup/${encodeURIComponent(m.fixtureId ?? '')}`
      : `/api/live-stats/fixture/${encodeURIComponent(m.fixtureId ?? '')}?${params.toString()}`
```

Read the surrounding code first: reuse the exact local variable names and the existing response-handling for `patch`/`players` (the new route mirrors the NBA envelope, so the consumption path should be shared, not duplicated). Also apply `timeDisplay` from the patch if RoomClient currently derives it — registry sports must show `Q3 8:12` / `Top 7th` on the score card via `Match.timeDisplay`.

- [ ] **Step 3b: STATS tab catalog for registry sports**

`components/ui/MatchStatsSheet.tsx` selects a stat catalog per sport (soccer/NBA hardcoded). Add a registry branch where the catalog is chosen: for a registry sport, build the catalog from the config so NFL/MLB rows display instead of being filtered out:

```ts
import { getSportConfig } from '@/lib/sports/registry'
```

```ts
const registryCfg = getSportConfig(sport)
const catalog: StatDef[] = registryCfg
  ? registryCfg.statCatalog.map(d => ({ id: d.keys[0], label: d.label, keys: [d.label.toLowerCase().replace(/[^a-z0-9]/g, '')] }))
  : /* existing soccer/NBA catalog selection */
```

Note: `Match.stats` rows arrive as `[label, "h - a"]` pairs from `parseEspnMatchPatch`, and the sheet matches catalog `keys` against normalised stat labels (see how `legTracking.ts` normalises: `label.toLowerCase().replace(/[^a-z0-9]/g, '')`) — read the sheet's actual matching code first and mirror it exactly.

- [ ] **Step 4: Type check and manual smoke test**

Run: `npx tsc --noEmit`
Expected: clean.
Run: `npm run dev` then `curl -s http://localhost:3000/api/live-stats/espn/mlb/$(curl -s 'https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard' | python3 -c 'import json,sys; print(json.load(sys.stdin)["events"][0]["id"])') | head -c 400`
Expected: JSON with `patch.homeScore` and a `players` array (MLB is in season — live or recent games exist). Kill the dev server after.

- [ ] **Step 5: Commit**

```bash
git add 'app/api/live-stats/espn/[sport]/[gameId]/route.ts' components/RoomClient.tsx
git commit -m "feat: ESPN live-stats route + RoomClient polling for registry sports"
```

---

### Task 5: Games route + GamePicker sport expansion

**Files:**
- Modify: `app/api/games/route.ts`
- Modify: `components/screens/GamePicker.tsx`
- Modify: `app/api/rooms/create/route.ts` (provider stamp, ~line 148)

**Interfaces:**
- Consumes: `fetchEspnScoreboard` (Task 3), `SPORT_REGISTRY`/`getSportConfig` (Task 1), existing `Game` type from `@/types`.
- Produces: `GET /api/games?sport=nfl|mlb` returns `Game[]` with `provider: 'espn'`, `sport` = registry key, `fixtureId` = ESPN event id. GamePicker shows a sport tab per registry entry alongside existing soccer/basketball tabs.

- [ ] **Step 1: Read the existing games route and GamePicker sport handling**

Run: `grep -n "sport" app/api/games/route.ts | head -30 && grep -n "sport\|SPORT" components/screens/GamePicker.tsx | head -30`
Identify: how `sport` arrives as a query param, how soccer/basketball branch, and how GamePicker renders sport tabs.

- [ ] **Step 2: Add the registry branch to the games route**

In `app/api/games/route.ts`, import and branch before the existing soccer/basketball logic:

```ts
import { fetchEspnScoreboard } from '@/lib/espn'
import { getSportConfig } from '@/lib/sports/registry'
```

```ts
const registryCfg = getSportConfig(sportParam)
if (registryCfg) {
  const events = await fetchEspnScoreboard(registryCfg.espnPath)
  const games: Game[] = events.map((e) => {
    const comp = e.competitions[0]
    const home = comp.competitors.find(c => c.homeAway === 'home')
    const away = comp.competitors.find(c => c.homeAway === 'away')
    const state = e.status.type.state
    return {
      id: `espn-${registryCfg.key}-${e.id}`,
      sport: registryCfg.key,
      competition: registryCfg.label,
      provider: 'espn' as const,
      fixtureId: e.id,
      startDate: e.date,
      homeCode: home?.team.abbreviation ?? '',
      homeName: home?.team.displayName ?? '',
      awayCode: away?.team.abbreviation ?? '',
      awayName: away?.team.displayName ?? '',
      time: e.status.type.shortDetail ?? '',
      live: state === 'in',
      homeScore: parseInt(home?.score ?? '0') || 0,
      awayScore: parseInt(away?.score ?? '0') || 0,
      stats: [],
    }
  })
  return NextResponse.json({ games })
}
```

Match the actual response envelope the route already uses (Step 1 tells you whether it's `{ games }` or a bare array) — mirror it exactly.

- [ ] **Step 3: Add sport tabs to GamePicker**

Following the existing soccer/basketball tab pattern found in Step 1, add one tab per `Object.values(SPORT_REGISTRY)` with `cfg.icon` + `cfg.label`, selecting `?sport=<cfg.key>`. Use existing pill-tab styling (lime fill active, per DESIGN.md tabs spec) — no new styles.

- [ ] **Step 4: Stamp the provider in rooms/create**

At `app/api/rooms/create/route.ts:148`, extend the provider selection so registry sports stamp `'espn'`:

```ts
provider: isRegistrySport(gameSport)
  ? ('espn' as const)
  : isBasketball ? ('api-football' as const) : isEspnSoccer ? ('espn' as const) : ('thestatsapi' as const),
```

(using the route's actual local variable for the game's sport — read the surrounding lines; do not rename existing locals).

- [ ] **Step 5: Type check + smoke test the picker**

Run: `npx tsc --noEmit && npm run dev`
Then: `curl -s 'http://localhost:3000/api/games?sport=mlb' | head -c 400`
Expected: MLB games JSON with `provider":"espn"`. Kill the dev server.

- [ ] **Step 6: Commit**

```bash
git add app/api/games/route.ts components/screens/GamePicker.tsx app/api/rooms/create/route.ts
git commit -m "feat: NFL/MLB game discovery via ESPN scoreboard + picker sport tabs"
```

---

### Task 6: Universal parser — vision prompt, actions, unknown books

**Files:**
- Modify: `lib/slips/claudeVision.ts` (`ALL_ACTIONS` ~line 6, `SYSTEM_PROMPT` ~line 30, `toTrackableMarket` ~line 451, `YES_NO_PLAYER_ACTIONS` ~line 483)
- Test: `lib/slips/visionActions.test.ts` (create)

**Interfaces:**
- Consumes: `TrackableMarket` values from Task 2.
- Produces: `toTrackableMarket` exported (currently module-private — export it); new actions in `ALL_ACTIONS`: `passing_yards`, `passing_tds`, `interceptions_thrown`, `rushing_yards`, `receiving_yards`, `receptions`, `anytime_td`, `kicking_points`, `hits`, `total_bases`, `home_runs`, `rbis`, `runs_scored`, `stolen_bases`, `pitcher_strikeouts`, `outs_recorded`, `hits_allowed`, `walks_allowed`.

- [ ] **Step 1: Write the failing test**

```ts
// lib/slips/visionActions.test.ts
import { describe, it, expect } from 'vitest'
import { toTrackableMarket, ALL_ACTIONS } from './claudeVision'

describe('vision action mapping — NFL/MLB', () => {
  it('exposes NFL and MLB actions', () => {
    for (const a of ['passing_yards', 'anytime_td', 'receptions', 'total_bases', 'pitcher_strikeouts', 'home_runs']) {
      expect(ALL_ACTIONS).toContain(a)
    }
  })

  it('maps new actions to their trackable markets', () => {
    expect(toTrackableMarket('passing_yards')).toBe('passing_yards')
    expect(toTrackableMarket('anytime_td')).toBe('anytime_td')
    expect(toTrackableMarket('total_bases')).toBe('total_bases')
    expect(toTrackableMarket('pitcher_strikeouts')).toBe('pitcher_strikeouts')
  })

  it('still falls back to custom for unknown actions', () => {
    expect(toTrackableMarket('quidditch_snitches')).toBe('custom')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/slips/visionActions.test.ts`
Expected: FAIL — `toTrackableMarket`/`ALL_ACTIONS` not exported.

- [ ] **Step 3: Extend claudeVision.ts**

1. Export `ALL_ACTIONS` (`export const ALL_ACTIONS`) and `toTrackableMarket` (`export function toTrackableMarket`).
2. Append to `ALL_ACTIONS` before `'custom'`:

```ts
  // NFL player props
  'passing_yards', 'passing_tds', 'interceptions_thrown', 'rushing_yards',
  'receiving_yards', 'receptions', 'anytime_td', 'kicking_points',
  // MLB player props
  'hits', 'total_bases', 'home_runs', 'rbis', 'runs_scored', 'stolen_bases',
  'pitcher_strikeouts', 'outs_recorded', 'hits_allowed', 'walks_allowed',
```

3. In `toTrackableMarket`, before `default:`, add a passthrough case block:

```ts
    // NFL / MLB — action names equal market names
    case 'passing_yards': case 'passing_tds': case 'interceptions_thrown':
    case 'rushing_yards': case 'receiving_yards': case 'receptions':
    case 'anytime_td': case 'kicking_points':
    case 'hits': case 'total_bases': case 'home_runs': case 'rbis':
    case 'runs_scored': case 'stolen_bases': case 'pitcher_strikeouts':
    case 'outs_recorded': case 'hits_allowed': case 'walks_allowed':
      return action as TrackableMarket
```

4. Add `'anytime_td'` to `YES_NO_PLAYER_ACTIONS`.
5. In `SYSTEM_PROMPT`, update the `VALID ACTIONS:` list to include all new actions, and append these sections after the basketball block:

```text
UNKNOWN SPORTSBOOKS — CRITICAL:
You may see slips from books not described in this prompt (regional books, new apps, crypto books, exchanges).
Extract them anyway using the same rules: identify each leg's selection, market, line, and odds from the layout.
Set sportsbook to the name visible in any branding; empty string if truly absent. Never refuse or return
zero legs just because the book is unfamiliar — layout conventions (selection line + odds column) generalise.

AMERICAN FOOTBALL (NFL / NCAAF) BETTING:
Signals: NFL team names (Chiefs, Bills, Eagles...), stat labels (Pass Yds, Rush Yds, Rec, ATTD), spreads like -6.5.
ACTION MAP — NFL PLAYER PROPS:
- passing_yards → Passing Yards, Pass Yds, Passing Yds O/U
- passing_tds → Passing Touchdowns, Pass TDs, Passing TDs
- interceptions_thrown → Interceptions Thrown, INTs Thrown
- rushing_yards → Rushing Yards, Rush Yds
- receiving_yards → Receiving Yards, Rec Yds
- receptions → Receptions, Total Receptions, Catches
- anytime_td → Anytime Touchdown Scorer, Anytime TD, ATTD, To Score A Touchdown (yes/no → overUnder=over, target=0.5)
- kicking_points → Kicking Points, Kicker Points
NFL GAME / TEAM MARKETS: use match_winner (Moneyline), point_spread (Spread e.g. "Chiefs -6.5"),
total_points (Game Total O/U), team_total_points (Team Total).

BASEBALL (MLB) BETTING:
Signals: MLB team names (Yankees, Dodgers...), stat labels (Total Bases, RBIs, Ks, Outs Recorded), run lines like -1.5.
ACTION MAP — MLB PLAYER PROPS:
- hits → Hits, Player Hits, To Record A Hit (yes/no → over 0.5)
- total_bases → Total Bases, TB
- home_runs → Home Runs, To Hit A Home Run, HR (yes/no → over 0.5)
- rbis → RBIs, Runs Batted In
- runs_scored → Runs Scored, Runs
- stolen_bases → Stolen Bases, To Record A Stolen Base
- pitcher_strikeouts → Pitcher Strikeouts, Strikeouts Thrown, Ks, Player Strikeouts (pitcher context)
- outs_recorded → Outs Recorded, Pitching Outs
- hits_allowed → Hits Allowed
- walks_allowed → Walks Allowed
MLB GAME / TEAM MARKETS: match_winner (Moneyline), point_spread (Run Line, e.g. "-1.5"),
total_points (Total Runs O/U), team_total_points (Team Total Runs).
```

- [ ] **Step 4: Run tests + type check**

Run: `npx vitest run lib/slips/visionActions.test.ts && npx vitest run && npx tsc --noEmit`
Expected: new tests PASS, full suite green, no type errors.

- [ ] **Step 5: Commit**

```bash
git add lib/slips/claudeVision.ts lib/slips/visionActions.test.ts
git commit -m "feat: universal slip parsing — NFL/MLB actions + unknown-book rule"
```

---

### Task 7: Grade-tier badges (FINAL GRADE / MANUAL)

**Files:**
- Modify: `lib/helpers.ts` (add `legGradeTier`)
- Modify: `components/screens/RoomHome.tsx` (leg row rendering)
- Test: `lib/gradeTier.test.ts` (create)

**Interfaces:**
- Consumes: `Leg` from `@/types`.
- Produces: `legGradeTier(leg: Leg): 'live' | 'final' | 'manual'` exported from `lib/helpers.ts`.

- [ ] **Step 1: Write the failing test**

```ts
// lib/gradeTier.test.ts
import { describe, it, expect } from 'vitest'
import { legGradeTier } from './helpers'
import type { Leg } from '@/types'

const leg = (over: Partial<Leg>): Leg => ({ text: 'x', odds: '2.0', status: 'pending', ...over })

describe('legGradeTier', () => {
  it('custom action or keptUntracked → manual', () => {
    expect(legGradeTier(leg({ action: 'custom' }))).toBe('manual')
    expect(legGradeTier(leg({ action: 'passing_yards', keptUntracked: true }))).toBe('manual')
  })

  it('tracked player leg with no live value yet → final', () => {
    expect(legGradeTier(leg({
      action: 'passing_yards',
      tracking: { playerName: 'P', market: 'passing_yards', target: 250.5, current: null },
    }))).toBe('final')
  })

  it('tracked leg with a live value → live', () => {
    expect(legGradeTier(leg({
      action: 'passing_yards',
      tracking: { playerName: 'P', market: 'passing_yards', target: 250.5, current: 187 },
    }))).toBe('live')
  })

  it('team/game markets → live (score-driven)', () => {
    expect(legGradeTier(leg({ action: 'match_winner' }))).toBe('live')
    expect(legGradeTier(leg({ action: 'total_points', overUnder: 'over', target: 44.5 }))).toBe('live')
  })

  it('resolved legs → live regardless', () => {
    expect(legGradeTier(leg({ action: 'custom', status: 'hit' }))).toBe('live')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/gradeTier.test.ts`
Expected: FAIL — `legGradeTier` not exported.

- [ ] **Step 3: Implement in lib/helpers.ts**

```ts
/**
 * Which grading tier a pending leg is on, for the slip-card badge:
 * 'live'   — score-driven or live stat available (no badge shown)
 * 'final'  — tracked player prop whose stat hasn't appeared in the live feed;
 *            resolves when the game goes FINAL (settlement guarantee)
 * 'manual' — untrackable market; host confirms at settle
 */
export function legGradeTier(leg: Leg): 'live' | 'final' | 'manual' {
  if (leg.status !== 'pending') return 'live'
  if (leg.action === 'custom' || leg.keptUntracked || leg.tracking?.market === 'custom') return 'manual'
  if (leg.tracking && leg.tracking.current == null) return 'final'
  return 'live'
}
```

(Import `Leg` if not already imported in helpers.ts.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/gradeTier.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Render the badge in RoomHome leg rows**

Find the leg-row render in `components/screens/RoomHome.tsx` (search for the `✓`/`✗`/`○` leg icons or `leg.text`). Next to the leg's status icon, for pending legs, add:

```tsx
{legGradeTier(leg) !== 'live' && (
  <span style={{
    fontSize: 9, fontWeight: 700, letterSpacing: '0.5px', borderRadius: 3,
    padding: '2px 5px', background: C.surface2, color: C.mutedAlt,
    border: `1px solid ${C.borderAccent}`, textTransform: 'uppercase',
    marginLeft: S[2], whiteSpace: 'nowrap',
  }}>
    {legGradeTier(leg) === 'final' ? 'FINAL GRADE' : 'MANUAL'}
  </span>
)}
```

This is the exact existing label-tag vocabulary (fontSize 9, radius 3, surface2 + borderAccent — see `context/strategy.md` type-scale deviation note). Import `legGradeTier` from `@/lib/helpers`. If RoomHome already renders label tags with a shared local component or style object, reuse it instead of inlining.

- [ ] **Step 6: Type check + visual smoke test**

Run: `npx tsc --noEmit`
Expected: clean. Then `npm run dev`, create a room, upload any slip screenshot with an unusual market, and confirm a MANUAL badge renders on the untracked leg. Kill the dev server.

- [ ] **Step 7: Commit**

```bash
git add lib/helpers.ts lib/gradeTier.test.ts components/screens/RoomHome.tsx
git commit -m "feat: FINAL GRADE / MANUAL grade-tier badges on pending legs"
```

---

### Task 8: Odds discovery, docs, and final verification

**Files:**
- Modify: `lib/parlay.ts` (~line 73, next to `NBA_SPORTS`)
- Modify: `TASKS.md`, `context/strategy.md`, `docs/thebanker-briefing.md`, `README.md`

**Interfaces:**
- Consumes: everything shipped in Tasks 1–7.
- Produces: `NFL_SPORTS` and `MLB_SPORTS` exports in parlay.ts; docs reconciled with reality.

- [ ] **Step 1: Add odds-API sport registries to parlay.ts**

Next to `NBA_SPORTS` in `lib/parlay.ts`:

```ts
export const NFL_SPORTS = [
  { competition: 'NFL', sportKey: 'americanfootball_nfl' },
]

export const MLB_SPORTS = [
  { competition: 'MLB', sportKey: 'baseball_mlb' },
]
```

- [ ] **Step 2: Update docs**

- `TASKS.md`: add a `## Sprint 6 · Universal Slips + Multi-Sport (Phase 1)` section with one checked line per shipped task (registry, ESPN provider, live-stats route, games/picker, vision actions, grade badges), dated 2026-07-12.
- `context/strategy.md`: in the provider table add row `| ESPN (universal) | lib/espn.ts | NFL + MLB live stats (registry sports) | Active |`; under "Later decisions" add: `**Multi-sport Phase 1 shipped (2026-07-12)** — NFL + MLB via sport registry + ESPN backbone; Phase 2 = NHL (October); Phase 3 = tennis/UFC/golf (own spec). Grading tiers: LIVE / FINAL GRADE / MANUAL.` Bump `Last updated`.
- `docs/thebanker-briefing.md`: update the Live stats stack line to include `lib/espn.ts (NFL/MLB universal provider)`; bump `Last updated`.
- `README.md`: stack line gains `ESPN (NFL/MLB)`; key-code map gains `lib/sports/registry.ts` and `lib/espn.ts`.

- [ ] **Step 3: Full verification**

Run: `npx tsc --noEmit && npx vitest run`
Expected: clean types, full suite green.
Run: `npm run build`
Expected: production build succeeds.

- [ ] **Step 4: Commit**

```bash
git add lib/parlay.ts TASKS.md context/strategy.md docs/thebanker-briefing.md README.md
git commit -m "feat: NFL/MLB odds keys + Phase 1 docs; multi-sport Phase 1 complete"
```
