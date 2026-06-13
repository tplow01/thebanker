import type { MatchPlayer, MatchTeamSide, RosterStatus } from '@/types'

type ApiFootballEnvelope<T> = {
  errors: Record<string, string>
  results: number
  response: T
}

export interface ApiFootballFixture {
  fixture: {
    id: number
    date: string
    status: {
      long: string
      short: string
      elapsed: number | null
    }
  }
  league: {
    id: number
    name: string
    country: string
    season: number
  }
  teams: {
    home: { id: number; name: string }
    away: { id: number; name: string }
  }
  goals: {
    home: number | null
    away: number | null
  }
}

export interface ApiFootballTeamStatistics {
  team: { id: number; name: string }
  statistics: { type: string; value: number | string | null }[]
}

export interface ApiFootballPlayerStatistics {
  team: { id: number; name: string }
  players: {
    player: { id: number; name: string }
    statistics: {
      games?: { minutes?: number | null }
      shots?: { total?: number | null; on?: number | null }
      goals?: { total?: number | null; assists?: number | null }
      cards?: { yellow?: number | null; red?: number | null }
      fouls?: { committed?: number | null; drawn?: number | null }
    }[]
  }[]
}

export interface ApiFootballLineup {
  team: { id: number; name: string }
  startXI: {
    player: { id: number; name: string; number?: number | null; pos?: string | null }
  }[]
  substitutes: {
    player: { id: number; name: string; number?: number | null; pos?: string | null }
  }[]
}

export interface ApiFootballSquad {
  team: { id: number; name: string }
  players: {
    id: number
    name: string
    number?: number | null
    position?: string | null
  }[]
}

export interface ResolvedFixture {
  fixtureId: number
  homeProviderId: number
  awayProviderId: number
}

export interface MatchRosterResult {
  players: MatchPlayer[]
  rosterStatus: RosterStatus
  rosterError?: string | null
}

export const API_FOOTBALL_LEAGUES = [
  { competition: 'Premier League', leagueId: 39 },
  { competition: 'Champions League', leagueId: 2 },
  { competition: 'LaLiga', leagueId: 140 },
  { competition: 'Serie A', leagueId: 135 },
  { competition: 'Bundesliga', leagueId: 78 },
  { competition: 'Ligue 1', leagueId: 61 },
  { competition: 'Eredivisie', leagueId: 88 },
  { competition: 'Primeira Liga', leagueId: 94 },
  { competition: 'Europa League', leagueId: 3 },
  { competition: 'Conference League', leagueId: 848 },
] as const

const BASE_URL = 'https://v3.football.api-sports.io'

function getApiKey(): string {
  const apiKey = process.env.API_FOOTBALL_KEY
  if (!apiKey) throw new Error('Missing API_FOOTBALL_KEY')
  return apiKey
}

export async function fetchApiFootball<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'x-apisports-key': getApiKey(),
      Accept: 'application/json',
      ...init?.headers,
    },
    next: { revalidate: 30 },
  })
  const data = (await res.json()) as ApiFootballEnvelope<T>

  if (!res.ok || Object.keys(data.errors ?? {}).length > 0) {
    throw new Error(`API-Football request failed: ${JSON.stringify(data.errors)}`)
  }

  return data.response
}

export function getLeagueIdForCompetition(competition: string): number | undefined {
  return API_FOOTBALL_LEAGUES.find((league) => league.competition === competition)?.leagueId
}

export async function fetchLiveFixtures(leagueId?: number): Promise<ApiFootballFixture[]> {
  const params = new URLSearchParams({ live: 'all' })
  if (leagueId) params.set('league', String(leagueId))

  return fetchApiFootball<ApiFootballFixture[]>(`/fixtures?${params}`)
}

export async function fetchFixturesByDate(options: {
  date: string
  leagueId?: number
  season?: number
}): Promise<ApiFootballFixture[]> {
  const params = new URLSearchParams({ date: options.date })
  if (options.leagueId) params.set('league', String(options.leagueId))
  if (options.season) params.set('season', String(options.season))

  return fetchApiFootball<ApiFootballFixture[]>(`/fixtures?${params}`)
}

export async function fetchFixtureLineups(fixtureId: number): Promise<ApiFootballLineup[]> {
  return fetchApiFootball<ApiFootballLineup[]>(`/fixtures/lineups?fixture=${fixtureId}`)
}

export async function fetchFixtureStatistics(fixtureId: number): Promise<ApiFootballTeamStatistics[]> {
  return fetchApiFootball<ApiFootballTeamStatistics[]>(`/fixtures/statistics?fixture=${fixtureId}`)
}

export async function fetchFixturePlayers(fixtureId: number): Promise<ApiFootballPlayerStatistics[]> {
  return fetchApiFootball<ApiFootballPlayerStatistics[]>(`/fixtures/players?fixture=${fixtureId}`)
}

export async function fetchFixtureById(fixtureId: number): Promise<ApiFootballFixture | null> {
  const fixtures = await fetchApiFootball<ApiFootballFixture[]>(`/fixtures?id=${fixtureId}`)
  return fixtures[0] ?? null
}

export async function fetchTeamSquad(teamId: number): Promise<ApiFootballSquad | null> {
  const squads = await fetchApiFootball<ApiFootballSquad[]>(`/players/squads?team=${teamId}`)
  return squads[0] ?? null
}

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function getDateParam(dateStr?: string): string | null {
  if (!dateStr) return null
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

function getSeasonFromDate(dateStr?: string): number | undefined {
  if (!dateStr) return undefined
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return undefined
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  return month >= 7 ? year : year - 1
}

function isSameTeam(providerName: string, appName: string): boolean {
  const provider = normalizeName(providerName)
  const app = normalizeName(appName)
  return provider.includes(app) || app.includes(provider)
}

function getTeamSide(
  team: { id: number; name: string },
  options: {
    homeName: string
    homeCode: string
    awayName: string
    awayCode: string
    homeProviderId?: number | null
    awayProviderId?: number | null
  }
): MatchTeamSide | null {
  if (options.homeProviderId && team.id === options.homeProviderId) return 'home'
  if (options.awayProviderId && team.id === options.awayProviderId) return 'away'
  if (isSameTeam(team.name, options.homeName)) return 'home'
  if (isSameTeam(team.name, options.awayName)) return 'away'
  return null
}

function teamMeta(side: MatchTeamSide, options: {
  homeName: string
  homeCode: string
  awayName: string
  awayCode: string
}) {
  return side === 'home'
    ? { teamName: options.homeName, teamCode: options.homeCode }
    : { teamName: options.awayName, teamCode: options.awayCode }
}

function dedupePlayers(players: MatchPlayer[]): MatchPlayer[] {
  const seen = new Set<string>()
  return players.filter((player) => {
    const key = `${player.teamSide}:${player.id}:${normalizeName(player.name)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function playersFromLineups(
  lineups: ApiFootballLineup[],
  options: {
    homeName: string
    homeCode: string
    awayName: string
    awayCode: string
    homeProviderId?: number | null
    awayProviderId?: number | null
  }
): MatchPlayer[] {
  return dedupePlayers(lineups.flatMap((lineup) => {
    const side = getTeamSide(lineup.team, options)
    if (!side) return []
    const meta = teamMeta(side, options)
    const entries = [...(lineup.startXI ?? []), ...(lineup.substitutes ?? [])]

    return entries.map(({ player }) => ({
      id: player.id,
      name: player.name,
      teamSide: side,
      teamName: meta.teamName,
      teamCode: meta.teamCode,
      position: player.pos ?? null,
      shirtNumber: player.number ?? null,
    }))
  }))
}

function playersFromFixtureStats(
  teams: ApiFootballPlayerStatistics[],
  options: {
    homeName: string
    homeCode: string
    awayName: string
    awayCode: string
    homeProviderId?: number | null
    awayProviderId?: number | null
  }
): MatchPlayer[] {
  return dedupePlayers(teams.flatMap((teamStats) => {
    const side = getTeamSide(teamStats.team, options)
    if (!side) return []
    const meta = teamMeta(side, options)

    return teamStats.players.map(({ player }) => ({
      id: player.id,
      name: player.name,
      teamSide: side,
      teamName: meta.teamName,
      teamCode: meta.teamCode,
      position: null,
      shirtNumber: null,
    }))
  }))
}

function playersFromSquad(
  squad: ApiFootballSquad | null,
  side: MatchTeamSide,
  options: {
    homeName: string
    homeCode: string
    awayName: string
    awayCode: string
  }
): MatchPlayer[] {
  if (!squad) return []
  const meta = teamMeta(side, options)

  return squad.players.map((player) => ({
    id: player.id,
    name: player.name,
    teamSide: side,
    teamName: meta.teamName,
    teamCode: meta.teamCode,
    position: player.position ?? null,
    shirtNumber: player.number ?? null,
  }))
}

export async function resolveFixtureForMatch(options: {
  competition: string
  startDate?: string
  live?: boolean
  homeName: string
  awayName: string
}): Promise<ResolvedFixture | null> {
  const leagueId = getLeagueIdForCompetition(options.competition)
  if (!leagueId) return null

  const date = getDateParam(options.startDate)
  const fixtures = options.live || !date
    ? await fetchLiveFixtures(leagueId)
    : await fetchFixturesByDate({
        date,
        leagueId,
        season: getSeasonFromDate(options.startDate),
      })

  const fixture = fixtures.find((candidate) => (
    isSameTeam(candidate.teams.home.name, options.homeName) &&
    isSameTeam(candidate.teams.away.name, options.awayName)
  ))

  if (!fixture) return null

  return {
    fixtureId: fixture.fixture.id,
    homeProviderId: fixture.teams.home.id,
    awayProviderId: fixture.teams.away.id,
  }
}

export async function fetchMatchRoster(options: {
  fixtureId: number
  homeName: string
  homeCode: string
  awayName: string
  awayCode: string
  homeProviderId?: number | null
  awayProviderId?: number | null
}): Promise<MatchRosterResult> {
  try {
    const lineups = await fetchFixtureLineups(options.fixtureId)
    const lineupPlayers = playersFromLineups(lineups, options)
    if (lineupPlayers.length > 0) {
      return { players: lineupPlayers, rosterStatus: 'ready', rosterError: null }
    }

    const fixtureStats = await fetchFixturePlayers(options.fixtureId)
    const statPlayers = playersFromFixtureStats(fixtureStats, options)
    if (statPlayers.length > 0) {
      return { players: statPlayers, rosterStatus: 'ready', rosterError: null }
    }

    if (options.homeProviderId && options.awayProviderId) {
      const [homeSquad, awaySquad] = await Promise.all([
        fetchTeamSquad(options.homeProviderId),
        fetchTeamSquad(options.awayProviderId),
      ])
      const squadPlayers = dedupePlayers([
        ...playersFromSquad(homeSquad, 'home', options),
        ...playersFromSquad(awaySquad, 'away', options),
      ])

      if (squadPlayers.length > 0) {
        return { players: squadPlayers, rosterStatus: 'ready', rosterError: null }
      }
    }

    return {
      players: [],
      rosterStatus: 'pending',
      rosterError: 'Lineups are not available yet for this match.',
    }
  } catch (err) {
    return {
      players: [],
      rosterStatus: 'unavailable',
      rosterError: err instanceof Error ? err.message : 'Roster provider unavailable',
    }
  }
}

export function findPlayerStats(playersByTeam: ApiFootballPlayerStatistics[], playerName: string) {
  const target = normalizeName(playerName)

  for (const team of playersByTeam) {
    const player = team.players.find((entry) => {
      const name = normalizeName(entry.player.name)
      return name.includes(target) || target.includes(name)
    })
    if (player) return { team: team.team, player }
  }

  return null
}

export function getPlayerStatValue(
  stats: ApiFootballPlayerStatistics['players'][number]['statistics'][number] | undefined,
  market: string
): number | null {
  if (!stats) return null

  switch (market) {
    case 'shots':
    case 'player_shots':
      return stats.shots?.total ?? null
    case 'shots_on_goal':
    case 'shots_on_target':
    case 'player_shots_on_goal':
      return stats.shots?.on ?? null
    case 'goals':
    case 'player_goals':
      return stats.goals?.total ?? null
    case 'assists':
    case 'player_assists':
      return stats.goals?.assists ?? null
    case 'to_score_or_assist': {
      const g = stats.goals?.total ?? null
      const a = stats.goals?.assists ?? null
      return g !== null && a !== null ? g + a : null
    }
    case 'cards':
    case 'player_cards':
      return (stats.cards?.yellow ?? 0) + (stats.cards?.red ?? 0)
    case 'yellow_cards':
      return stats.cards?.yellow ?? null
    case 'red_cards':
      return stats.cards?.red ?? null
    case 'fouls_committed':
    case 'fouls_given':
    case 'player_fouls_committed':
      return stats.fouls?.committed ?? null
    case 'fouls_drawn':
    case 'fouls_received':
    case 'player_fouls_drawn':
      return stats.fouls?.drawn ?? null
    default:
      return null
  }
}
