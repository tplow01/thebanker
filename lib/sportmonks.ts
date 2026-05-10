import type { MatchPlayer, MatchTeamSide, RosterStatus, TrackableMarket } from '@/types'

const BASE = 'https://api.sportmonks.com/v3/football'

function getApiKey(): string {
  const key = process.env.SPORTMONKS_API_KEY
  if (!key) throw new Error('Missing SPORTMONKS_API_KEY')
  return key
}

// ─── Stat type IDs ────────────────────────────────────────────────────────────

const STAT = {
  GOALS: 52,
  ASSISTS: 79,
  SHOTS_TOTAL: 42,
  SHOTS_ON_TARGET: 86,
  SHOTS_BLOCKED: 58,
  SAVES: 57,
  FOULS_COMMITTED: 56,
  FOULS_DRAWN: 96,
  YELLOW_CARDS: 84,
  RED_CARDS: 83,
  CORNERS: 34,
  POSSESSION: 45,
  PASSES: 80,
  TACKLES: 78,
  FREE_KICKS: 55,
} as const

// Goal event type IDs (14 = regular, 16 = penalty; 15 = own goal — excluded for first scorer)
const GOAL_EVENT_TYPES = new Set([14, 16])

// ─── Sportmonks response types ────────────────────────────────────────────────

interface SportmonksParticipant {
  id: number
  name: string
  short_code: string
  meta: {
    location: 'home' | 'away'
    winner?: boolean
  }
}

interface SportmonksScore {
  fixture_id: number
  type_id: number
  participant_id: number
  score: {
    goals: number
    participant: 'home' | 'away'
  }
  description: string
}

interface SportmonksState {
  id: number
  state: string
  name: string
  developer_name: string
}

interface SportmonksStatistic {
  fixture_id: number
  type_id: number
  participant_id: number
  data: { value: number }
  location: 'home' | 'away'
}

interface SportmonksLineupDetail {
  player_id: number
  team_id: number
  lineup_id: number
  type_id: number
  data: { value: number }
}

export interface SportmonksLineup {
  id: number
  fixture_id: number
  player_id: number
  team_id: number
  type_id: number
  jersey_number: number
  player_name: string
  details?: SportmonksLineupDetail[]
}

interface SportmonksPeriod {
  id: number
  fixture_id: number
  minutes: number
  ticking: boolean
}

interface SportmonksEvent {
  id: number
  fixture_id: number
  participant_id: number
  type_id: number
  player_id: number | null
  player_name: string | null
  related_player_id: number | null
  related_player_name: string | null
  minute: number
  extra_minute: number | null
  sort_order: number
}

export interface SportmonksFixture {
  id: number
  name: string
  starting_at: string
  participants?: SportmonksParticipant[]
  scores?: SportmonksScore[]
  state?: SportmonksState
  statistics?: SportmonksStatistic[]
  lineups?: SportmonksLineup[]
  periods?: SportmonksPeriod[]
  events?: SportmonksEvent[]
}

// ─── Provider-agnostic types (used by legTracking and routes) ─────────────────

export interface PlayerMatchStats {
  id: string
  name: string
  teamSide: MatchTeamSide
  teamName: string
  teamCode: string
  goals: number
  assists: number
  shotsOnTarget: number
  shotsTotal: number
  saves: number
  foulsCommitted: number
  foulsDrawn: number
  yellowCards: number
  redCards: number
  passes: number
  tackles: number
}

export interface ResolvedFixture {
  fixtureId: string
  homeProviderId: string
  awayProviderId: string
}

export interface MatchRosterResult {
  players: MatchPlayer[]
  rosterStatus: RosterStatus
  rosterError?: string | null
}

// ─── Utilities ────────────────────────────────────────────────────────────────

export function normalizeName(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

function isSameTeam(a: string, b: string): boolean {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  return na.includes(nb) || nb.includes(na)
}

function getDetailValue(details: SportmonksLineupDetail[], typeId: number): number {
  return details.find((d) => d.type_id === typeId)?.data?.value ?? 0
}

// ─── API fetcher ──────────────────────────────────────────────────────────────

async function fetchSportmonks<T>(path: string, options?: { live?: boolean }): Promise<T> {
  const sep = path.includes('?') ? '&' : '?'
  const res = await fetch(`${BASE}${path}${sep}api_token=${getApiKey()}`, {
    ...(options?.live ? { cache: 'no-store' } : { next: { revalidate: 60 } }),
  })
  if (!res.ok) throw new Error(`Sportmonks ${path} → ${res.status}`)
  return res.json() as Promise<T>
}

// ─── Schedule ─────────────────────────────────────────────────────────────────

export async function fetchDailySchedule(date: string): Promise<SportmonksFixture[]> {
  const data = await fetchSportmonks<{ data?: SportmonksFixture[] }>(
    `/fixtures/date/${date}?include=participants;scores;state&per_page=200`
  )
  return data.data ?? []
}

export async function fetchLiveFixtures(): Promise<SportmonksFixture[]> {
  try {
    const data = await fetchSportmonks<{ data?: SportmonksFixture[] }>(
      '/livescores/inplay?include=participants;scores;state',
      { live: true }
    )
    return data.data ?? []
  } catch {
    return []
  }
}

// ─── Fixture resolution ───────────────────────────────────────────────────────

export function findMatchInSchedule(
  fixtures: SportmonksFixture[],
  homeName: string,
  awayName: string
): SportmonksFixture | null {
  return (
    fixtures.find((f) => {
      const home = f.participants?.find((p) => p.meta.location === 'home')
      const away = f.participants?.find((p) => p.meta.location === 'away')
      return home && away && isSameTeam(home.name, homeName) && isSameTeam(away.name, awayName)
    }) ?? null
  )
}

export async function resolveFixtureForMatch(options: {
  startDate?: string
  homeName: string
  awayName: string
}): Promise<ResolvedFixture | null> {
  const date = options.startDate
    ? new Date(options.startDate).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10)

  const fixtures = await fetchDailySchedule(date)
  const match = findMatchInSchedule(fixtures, options.homeName, options.awayName)
  if (!match) return null

  const homeTeam = match.participants?.find((p) => p.meta.location === 'home')
  const awayTeam = match.participants?.find((p) => p.meta.location === 'away')
  if (!homeTeam || !awayTeam) return null

  return {
    fixtureId: String(match.id),
    homeProviderId: String(homeTeam.id),
    awayProviderId: String(awayTeam.id),
  }
}

// ─── Live fixture summary ─────────────────────────────────────────────────────

export async function fetchFixtureSummary(fixtureId: string): Promise<SportmonksFixture | null> {
  try {
    const data = await fetchSportmonks<{ data?: SportmonksFixture }>(
      `/fixtures/${encodeURIComponent(fixtureId)}?include=participants;scores;state;statistics;lineups;lineups.details;events;periods`,
      { live: true }
    )
    return data.data ?? null
  } catch {
    return null
  }
}

// ─── Lineups only (cached) ────────────────────────────────────────────────────

export async function fetchFixtureLineups(fixtureId: string): Promise<SportmonksFixture | null> {
  try {
    const data = await fetchSportmonks<{ data?: SportmonksFixture }>(
      `/fixtures/${encodeURIComponent(fixtureId)}?include=lineups;participants`
    )
    return data.data ?? null
  } catch {
    return null
  }
}

// ─── Score helpers ────────────────────────────────────────────────────────────

export function getCurrentScore(fixture: SportmonksFixture): { home: number; away: number } {
  const current = (fixture.scores ?? []).filter((s) => s.description === 'CURRENT')
  return {
    home: current.find((s) => s.score.participant === 'home')?.score.goals ?? 0,
    away: current.find((s) => s.score.participant === 'away')?.score.goals ?? 0,
  }
}

export function extractHalfTimeScore(
  fixture: SportmonksFixture
): { home: number | null; away: number | null } {
  const firstHalf = (fixture.scores ?? []).filter((s) => s.description === '1ST_HALF')
  return {
    home: firstHalf.find((s) => s.score.participant === 'home')?.score.goals ?? null,
    away: firstHalf.find((s) => s.score.participant === 'away')?.score.goals ?? null,
  }
}

export function extractFirstScoringSide(
  fixture: SportmonksFixture
): 'home' | 'away' | null {
  const homeId = fixture.participants?.find((p) => p.meta.location === 'home')?.id
  const awayId = fixture.participants?.find((p) => p.meta.location === 'away')?.id

  const goals = (fixture.events ?? [])
    .filter((e) => GOAL_EVENT_TYPES.has(e.type_id))
    .sort((a, b) => a.minute - b.minute || a.sort_order - b.sort_order)

  const first = goals[0]
  if (!first) return null
  if (first.participant_id === homeId) return 'home'
  if (first.participant_id === awayId) return 'away'
  return null
}

export function getElapsedMinutes(fixture: SportmonksFixture): number | null {
  const active = (fixture.periods ?? []).find((p) => p.ticking)
  return active ? active.minutes : null
}

export function isFinalState(state: string): boolean {
  return ['FT', 'FT_PEN', 'AET', 'WO', 'ABAN'].includes(state)
}

export function isNotStartedState(state: string): boolean {
  return state === 'NS'
}

// ─── Player stats ─────────────────────────────────────────────────────────────

export function getPlayerMatchStats(
  fixture: SportmonksFixture,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): PlayerMatchStats[] {
  const lineups = fixture.lineups ?? []
  const homeTeam = fixture.participants?.find((p) => p.meta.location === 'home')
  const result: PlayerMatchStats[] = []

  for (const lineup of lineups) {
    const side: MatchTeamSide = lineup.team_id === homeTeam?.id ? 'home' : 'away'
    const teamName = side === 'home' ? homeName : awayName
    const teamCode = side === 'home' ? homeCode : awayCode
    const details = lineup.details ?? []

    result.push({
      id: String(lineup.player_id),
      name: lineup.player_name,
      teamSide: side,
      teamName,
      teamCode,
      goals: getDetailValue(details, STAT.GOALS),
      assists: getDetailValue(details, STAT.ASSISTS),
      shotsOnTarget: getDetailValue(details, STAT.SHOTS_ON_TARGET),
      shotsTotal: getDetailValue(details, STAT.SHOTS_TOTAL),
      saves: getDetailValue(details, STAT.SAVES),
      foulsCommitted: getDetailValue(details, STAT.FOULS_COMMITTED),
      foulsDrawn: getDetailValue(details, STAT.FOULS_DRAWN),
      yellowCards: getDetailValue(details, STAT.YELLOW_CARDS),
      redCards: getDetailValue(details, STAT.RED_CARDS),
      passes: getDetailValue(details, STAT.PASSES),
      tackles: getDetailValue(details, STAT.TACKLES),
    })
  }

  return result
}

export function findPlayerMatchStats(
  players: PlayerMatchStats[],
  playerName: string
): PlayerMatchStats | null {
  const target = normalizeName(playerName)

  // 1. Exact match
  let found = players.find((p) => normalizeName(p.name) === target)
  if (found) return found

  // 2. Substring match
  found = players.find((p) => {
    const name = normalizeName(p.name)
    return name.includes(target) || target.includes(name)
  })
  if (found) return found

  // 3. Last-name match — handles "M. Salah" → "Mohamed Salah"
  const targetParts = playerName.trim().split(/\s+/)
  const targetLast = normalizeName(targetParts[targetParts.length - 1])
  if (targetLast.length >= 4) {
    found = players.find((p) => {
      const parts = p.name.trim().split(/\s+/)
      return normalizeName(parts[parts.length - 1]) === targetLast
    })
    if (found) return found
  }

  return null
}

export function getStatValue(player: PlayerMatchStats, market: TrackableMarket): number | null {
  switch (market) {
    case 'goals':
      return player.goals
    case 'assists':
      return player.assists
    case 'shots_on_goal':
      return player.shotsOnTarget
    case 'shots':
      return player.shotsTotal
    case 'saves':
      return player.saves
    case 'cards':
      return player.yellowCards + player.redCards
    case 'fouls_committed':
      return player.foulsCommitted
    case 'fouls_drawn':
      return player.foulsDrawn
    case 'passes':
      return player.passes
    case 'tackles':
      return player.tackles
    case 'custom':
      return null
  }
}

// ─── Match stats for display ──────────────────────────────────────────────────

export function getMatchStats(fixture: SportmonksFixture): [string, string][] {
  const stats = fixture.statistics ?? []

  const getTeamStat = (typeId: number, location: 'home' | 'away'): number | undefined =>
    stats.find((s) => s.type_id === typeId && s.location === location)?.data?.value

  const pair = (h: number | undefined, a: number | undefined): string =>
    h != null || a != null ? `${h ?? '—'} - ${a ?? '—'}` : '—'

  return [
    ['POSS', pair(
      getTeamStat(STAT.POSSESSION, 'home'),
      getTeamStat(STAT.POSSESSION, 'away')
    )],
    ['SOT', pair(
      getTeamStat(STAT.SHOTS_ON_TARGET, 'home'),
      getTeamStat(STAT.SHOTS_ON_TARGET, 'away')
    )],
    ['SHOTS', pair(
      getTeamStat(STAT.SHOTS_TOTAL, 'home'),
      getTeamStat(STAT.SHOTS_TOTAL, 'away')
    )],
    ['Goalkeeper saves', pair(
      getTeamStat(STAT.SAVES, 'home'),
      getTeamStat(STAT.SAVES, 'away')
    )],
    ['CORNERS', pair(
      getTeamStat(STAT.CORNERS, 'home'),
      getTeamStat(STAT.CORNERS, 'away')
    )],
    ['Fouls', pair(
      getTeamStat(STAT.FOULS_COMMITTED, 'home'),
      getTeamStat(STAT.FOULS_COMMITTED, 'away')
    )],
    ['Passes', pair(
      getTeamStat(STAT.PASSES, 'home'),
      getTeamStat(STAT.PASSES, 'away')
    )],
    ['Tackles', pair(
      getTeamStat(STAT.TACKLES, 'home'),
      getTeamStat(STAT.TACKLES, 'away')
    )],
    ['Free kicks', pair(
      getTeamStat(STAT.FREE_KICKS, 'home'),
      getTeamStat(STAT.FREE_KICKS, 'away')
    )],
    ['Yellow cards', pair(
      getTeamStat(STAT.YELLOW_CARDS, 'home'),
      getTeamStat(STAT.YELLOW_CARDS, 'away')
    )],
    ['Red cards', pair(
      getTeamStat(STAT.RED_CARDS, 'home'),
      getTeamStat(STAT.RED_CARDS, 'away')
    )],
  ]
}

// ─── Roster helpers ───────────────────────────────────────────────────────────

export function getRosterFromLineups(
  fixture: SportmonksFixture,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  const lineups = fixture.lineups ?? []
  const homeTeam = fixture.participants?.find((p) => p.meta.location === 'home')
  const players: MatchPlayer[] = []

  for (const lineup of lineups) {
    const side: MatchTeamSide = lineup.team_id === homeTeam?.id ? 'home' : 'away'
    const teamName = side === 'home' ? homeName : awayName
    const teamCode = side === 'home' ? homeCode : awayCode

    players.push({
      id: lineup.player_id,
      name: lineup.player_name,
      teamSide: side,
      teamName,
      teamCode,
      position: null,
      shirtNumber: lineup.jersey_number ?? null,
    })
  }

  if (players.length > 0) {
    return { players, rosterStatus: 'ready', rosterError: null }
  }

  return {
    players: [],
    rosterStatus: 'pending',
    rosterError: 'Lineup not yet available for this match.',
  }
}

export function getRosterFromSummary(
  fixture: SportmonksFixture,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  return getRosterFromLineups(fixture, homeName, homeCode, awayName, awayCode)
}

// ─── Team squad (pre-match fallback) ─────────────────────────────────────────

interface SportmonksSquadPlayer {
  player_id: number
  jersey_number: number
  player?: {
    id: number
    name: string
    display_name?: string
  }
}

export async function fetchTeamSquad(teamId: string): Promise<SportmonksSquadPlayer[]> {
  try {
    const data = await fetchSportmonks<{ data?: SportmonksSquadPlayer[] }>(
      `/squads/teams/${encodeURIComponent(teamId)}?include=player`
    )
    return data.data ?? []
  } catch {
    return []
  }
}

export async function getRosterFromTeamSquads(
  homeTeamId: string,
  awayTeamId: string,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): Promise<MatchRosterResult> {
  const [homeSquad, awaySquad] = await Promise.all([
    fetchTeamSquad(homeTeamId),
    fetchTeamSquad(awayTeamId),
  ])

  const players: MatchPlayer[] = [
    ...homeSquad
      .filter((p) => p.player)
      .map((p) => ({
        id: p.player_id,
        name: (p.player!.display_name ?? p.player!.name).trim(),
        teamSide: 'home' as MatchTeamSide,
        teamName: homeName,
        teamCode: homeCode,
        position: null,
        shirtNumber: p.jersey_number ?? null,
      })),
    ...awaySquad
      .filter((p) => p.player)
      .map((p) => ({
        id: p.player_id,
        name: (p.player!.display_name ?? p.player!.name).trim(),
        teamSide: 'away' as MatchTeamSide,
        teamName: awayName,
        teamCode: awayCode,
        position: null,
        shirtNumber: p.jersey_number ?? null,
      })),
  ]

  if (players.length > 0) {
    return {
      players,
      rosterStatus: 'ready',
      rosterError: 'Using squad list — official lineup not yet confirmed.',
    }
  }

  return { players: [], rosterStatus: 'pending', rosterError: 'Squad data unavailable.' }
}

// ─── Team form ────────────────────────────────────────────────────────────────

export async function fetchTeamForm(teamId: string, limit = 5): Promise<string> {
  try {
    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
    const from = sixMonthsAgo.toISOString().slice(0, 10)
    const to = new Date().toISOString().slice(0, 10)

    const data = await fetchSportmonks<{ data?: SportmonksFixture[] }>(
      `/fixtures/between/${from}/${to}/${encodeURIComponent(teamId)}?include=participants;scores;state&per_page=15`
    )

    const FINISHED = new Set(['FT', 'AET', 'FT_PEN', 'WO'])
    const finished = (data.data ?? [])
      .filter((f) => FINISHED.has(f.state?.state ?? ''))
      .sort((a, b) => new Date(b.starting_at).getTime() - new Date(a.starting_at).getTime())
      .slice(0, limit)

    return finished
      .map((f) => {
        const team = f.participants?.find((p) => String(p.id) === teamId)
        if (!team) return 'D'

        const current = (f.scores ?? []).filter((s) => s.description === 'CURRENT')
        const teamScore = current.find((s) => s.score.participant === team.meta.location)?.score.goals ?? 0
        const oppLoc = team.meta.location === 'home' ? 'away' : 'home'
        const oppScore = current.find((s) => s.score.participant === oppLoc)?.score.goals ?? 0

        if (teamScore === oppScore) return 'D'
        return teamScore > oppScore ? 'W' : 'L'
      })
      .join('')
  } catch {
    return ''
  }
}
