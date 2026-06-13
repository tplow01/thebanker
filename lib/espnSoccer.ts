import type { PlayerMatchStats, MatchRosterResult } from '@/lib/thestatsapi'
import type { MatchPlayer, MatchTeamSide } from '@/types'

// ─── ESPN free soccer summary API ───────────────────────────────────────────────
//
// Mirrors the NBA free path (app/api/live-stats/nba/[gameId]/route.ts) but for
// soccer. ESPN's hidden `summary?event=` endpoint returns full match + player
// stats for World Cup with NO api key. Unlike NBA, soccer player stats live under
// `rosters[].roster[].stats` (not `boxscore.players`) and match stats under
// `boxscore.teams[].statistics`.

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer'

type ESPNStatItem = { name: string; value?: number; displayValue?: string }

type ESPNCompetitor = {
  homeAway: 'home' | 'away'
  score?: string
  team: { id: string; abbreviation?: string; displayName?: string }
}

type ESPNRosterAthlete = {
  athlete: { id: string; displayName: string }
  jersey?: string
  starter?: boolean
  subbedIn?: boolean
  active?: boolean
  position?: { name?: string; abbreviation?: string }
  stats?: ESPNStatItem[]
}

type ESPNRosterTeam = {
  homeAway: 'home' | 'away'
  team: { abbreviation?: string; displayName?: string }
  roster?: ESPNRosterAthlete[]
}

type ESPNKeyEvent = {
  scoringPlay?: boolean
  period?: { number?: number }
  team?: { id: string }
}

export interface EspnSoccerSummary {
  header?: { competitions?: { competitors?: ESPNCompetitor[]; status?: { displayClock?: string; type?: { state?: string } } }[] }
  boxscore?: { teams?: { homeAway: 'home' | 'away'; statistics?: ESPNStatItem[] }[] }
  rosters?: ESPNRosterTeam[]
  keyEvents?: ESPNKeyEvent[]
}

export async function fetchEspnSoccerSummary(
  eventId: string,
  league = 'fifa.world'
): Promise<EspnSoccerSummary | null> {
  const res = await fetch(`${ESPN_BASE}/${league}/summary?event=${eventId}`, {
    next: { revalidate: 15 },
  })
  if (!res.ok) return null
  return (await res.json()) as EspnSoccerSummary
}

// ─── helpers ────────────────────────────────────────────────────────────────────

function statsToMap(stats: ESPNStatItem[] | undefined): Record<string, number> {
  const map: Record<string, number> = {}
  for (const s of stats ?? []) {
    map[s.name] = s.value ?? Number(s.displayValue) ?? 0
  }
  return map
}

function teamSideById(summary: EspnSoccerSummary): { homeId?: string; awayId?: string } {
  const comps = summary.header?.competitions?.[0]?.competitors ?? []
  return {
    homeId: comps.find((c) => c.homeAway === 'home')?.team.id,
    awayId: comps.find((c) => c.homeAway === 'away')?.team.id,
  }
}

// ─── match patch (score, clock, match stats, first scoring side, half time) ───────

export interface EspnSoccerMatchPatch {
  time: number
  homeScore: number
  awayScore: number
  halfTimeHomeScore: number | null
  halfTimeAwayScore: number | null
  firstScoringSide: MatchTeamSide | null
  stats: [string, string][]
}

function pair(home: Record<string, number>, away: Record<string, number>, key: string, suffix = ''): string {
  const h = home[key]
  const a = away[key]
  if (h == null && a == null) return '—'
  return `${h ?? 0}${suffix} - ${a ?? 0}${suffix}`
}

export function parseEspnSoccerMatchPatch(summary: EspnSoccerSummary): EspnSoccerMatchPatch {
  const comp = summary.header?.competitions?.[0]
  const home = comp?.competitors?.find((c) => c.homeAway === 'home')
  const away = comp?.competitors?.find((c) => c.homeAway === 'away')
  const state = comp?.status?.type?.state ?? 'pre'

  const homeScore = parseInt(home?.score ?? '0') || 0
  const awayScore = parseInt(away?.score ?? '0') || 0

  // elapsed minutes: pre → 0, post → -1, in → leading number of displayClock ("66'", "45+2'")
  let time = 0
  if (state === 'post') time = -1
  else if (state === 'in') time = parseInt(comp?.status?.displayClock ?? '1') || 1

  const teams = summary.boxscore?.teams ?? []
  const homeStats = statsToMap(teams.find((t) => t.homeAway === 'home')?.statistics)
  const awayStats = statsToMap(teams.find((t) => t.homeAway === 'away')?.statistics)

  // Free kicks awarded to a team = fouls committed by their opponent.
  const homeFreeKicks = awayStats['foulsCommitted'] ?? 0
  const awayFreeKicks = homeStats['foulsCommitted'] ?? 0

  const stats: [string, string][] = [
    ['POSS', pair(homeStats, awayStats, 'possessionPct', '%')],
    ['SHOTS', pair(homeStats, awayStats, 'totalShots')],
    ['SOT', pair(homeStats, awayStats, 'shotsOnTarget')],
    ['SAVES', pair(homeStats, awayStats, 'saves')],
    ['CORNERS', pair(homeStats, awayStats, 'wonCorners')],
    ['FOULS', pair(homeStats, awayStats, 'foulsCommitted')],
    ['PASSES', pair(homeStats, awayStats, 'totalPasses')],
    ['TACKLES', pair(homeStats, awayStats, 'totalTackles')],
    ['FREE KICKS', `${homeFreeKicks} - ${awayFreeKicks}`],
    ['YELLOW CARDS', pair(homeStats, awayStats, 'yellowCards')],
    ['RED CARDS', pair(homeStats, awayStats, 'redCards')],
  ]

  // first scoring side + half-time score from keyEvents goal timeline
  const { homeId, awayId } = teamSideById(summary)
  const goals = (summary.keyEvents ?? [])
    .filter((e) => e.scoringPlay && e.team?.id)
  let firstScoringSide: MatchTeamSide | null = null
  let htHome = 0
  let htAway = 0
  for (const g of goals) {
    const side: MatchTeamSide | null =
      g.team?.id === homeId ? 'home' : g.team?.id === awayId ? 'away' : null
    if (!side) continue
    if (!firstScoringSide) firstScoringSide = side
    if ((g.period?.number ?? 99) <= 1) {
      if (side === 'home') htHome += 1
      else htAway += 1
    }
  }
  const reachedHalfTime = time === -1 || time >= 45 || (summary.keyEvents ?? []).some((e) => (e.period?.number ?? 0) >= 2)

  return {
    time,
    homeScore,
    awayScore,
    halfTimeHomeScore: reachedHalfTime ? htHome : null,
    halfTimeAwayScore: reachedHalfTime ? htAway : null,
    firstScoringSide,
    stats,
  }
}

// ─── player stats (rosters[].roster[].stats) ──────────────────────────────────────

export function parseEspnSoccerPlayers(summary: EspnSoccerSummary): PlayerMatchStats[] {
  const players: PlayerMatchStats[] = []

  for (const team of summary.rosters ?? []) {
    const teamSide: MatchTeamSide = team.homeAway === 'home' ? 'home' : 'away'
    const teamName = team.team?.displayName ?? ''
    const teamCode = team.team?.abbreviation ?? ''

    for (const entry of team.roster ?? []) {
      const s = statsToMap(entry.stats)
      players.push({
        id: entry.athlete?.id ?? '',
        name: entry.athlete?.displayName ?? '',
        teamSide,
        teamName,
        teamCode,
        goals: s.totalGoals ?? 0,
        assists: s.goalAssists ?? 0,
        shotsOnTarget: s.shotsOnTarget ?? 0,
        shotsTotal: s.totalShots ?? 0,
        saves: s.saves ?? 0,
        foulsCommitted: s.foulsCommitted ?? 0,
        foulsDrawn: s.foulsSuffered ?? 0,
        yellowCards: s.yellowCards ?? 0,
        redCards: s.redCards ?? 0,
        passes: null, // not exposed per-player in ESPN free feed → settled manually
        tackles: null, // not exposed per-player in ESPN free feed → settled manually
        offsides: null, // not exposed per-player → settled manually
      })
    }
  }

  return players
}

// ─── roster / lineups (rosters[].roster[]) ────────────────────────────────────────

export function parseEspnSoccerRoster(summary: EspnSoccerSummary): MatchRosterResult {
  const players: MatchPlayer[] = []
  let hasStarter = false

  for (const team of summary.rosters ?? []) {
    const teamSide: MatchTeamSide = team.homeAway === 'home' ? 'home' : 'away'
    const teamName = team.team?.displayName ?? ''
    const teamCode = team.team?.abbreviation ?? ''

    for (const entry of team.roster ?? []) {
      if (entry.starter) hasStarter = true
      players.push({
        id: entry.athlete?.id ?? '',
        name: entry.athlete?.displayName ?? '',
        teamSide,
        teamName,
        teamCode,
        position: entry.position?.abbreviation ?? entry.position?.name ?? null,
        shirtNumber: entry.jersey != null ? Number(entry.jersey) : null,
      })
    }
  }

  if (players.length > 0 && hasStarter) {
    return { players, rosterStatus: 'ready', rosterError: null }
  }
  if (players.length > 0) {
    return { players, rosterStatus: 'ready', rosterError: 'Using squad list — official lineup not yet confirmed.' }
  }
  return { players: [], rosterStatus: 'pending', rosterError: 'Lineup not yet available for this match.' }
}
