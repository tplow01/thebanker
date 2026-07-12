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
