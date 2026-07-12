import type { MatchPlayer, MatchTeamSide, RosterStatus, TrackableMarket } from '@/types'

const BASE = 'https://api.thestatsapi.com/api'

function getApiKey(): string {
  const key = process.env.THESTATSAPI_KEY
  if (!key) throw new Error('Missing THESTATSAPI_KEY')
  return key
}

// ─── Internal API response types ──────────────────────────────────────────────

interface TSAMatch {
  id: string
  status: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled'
  utc_date: string
  home_team: { id: string; name: string }
  away_team: { id: string; name: string }
  score: { home: number | null; away: number | null }
}

interface TSAMatchDetail extends TSAMatch {
  score: {
    home: number | null
    away: number | null
    half_time_home: number | null
    half_time_away: number | null
  }
  xg_available?: boolean
}

interface TSALiveStatsMeta {
  match_status: string | null
  elapsed_minutes: number | null
  home_goals: number
  away_goals: number
  ht_score: string | null
  period: 'first_half' | 'halftime' | 'second_half' | 'finished' | null
}

interface TSAStatItem {
  all: { home: number; away: number }
  first_half?: { home: number; away: number } | null
  second_half?: { home: number; away: number } | null
}

interface TSAMatchStats {
  match_id?: string
  overview?: {
    ball_possession?: TSAStatItem
    expected_goals?: TSAStatItem
    total_shots?: TSAStatItem
    shots_on_target?: TSAStatItem
    goalkeeper_saves?: TSAStatItem
    corner_kicks?: TSAStatItem
    fouls?: TSAStatItem
    yellow_cards?: TSAStatItem
    passes?: TSAStatItem
    accurate_passes?: TSAStatItem
    tackles?: TSAStatItem
    free_kicks?: TSAStatItem
  }
  shots?: {
    total_shots?: TSAStatItem
    shots_on_target?: TSAStatItem
  }
  defending?: {
    tackles?: TSAStatItem
    interceptions?: TSAStatItem
    clearances?: TSAStatItem
  }
  goalkeeping?: {
    saves?: TSAStatItem
  }
}

interface TSAPlayerStats {
  player_id: string
  player_name: string
  team_id: string
  position: string
  rating: number | null
  minutes_played: number
  started: boolean
  played: boolean
  passing: {
    total_passes: number
    accurate_passes: number
    key_passes: number
    assists: number
  } | null
  shooting: {
    goals: number
    total_shots: number
    shots_on_target: number
  } | null
  duels: {
    duel_won: number
    duel_lost: number
  } | null
  defending: {
    tackles: number
    interceptions: number
  } | null
  goalkeeping: { saves: number } | null
  general: {
    fouls: number
    was_fouled: number
    yellow_cards: number
    red_cards: number
  } | null
}

interface TSALineupPlayer {
  id: string
  name: string
  position: string
  jersey_number: number
}

interface TSALineupTeam {
  id: string
  name: string
  formation: string | null
  starting_xi: TSALineupPlayer[]
  substitutes: TSALineupPlayer[]
}

interface TSALineups {
  match_id: string
  confirmed: boolean
  home: TSALineupTeam
  away: TSALineupTeam
}

interface TSATimelineEvent {
  sequence: number
  minute: number
  extra_time: number
  period: string
  type: string
  team: { id: string; name: string }
  player: { id: string; name: string }
}

interface TSASquadPlayer {
  id: string
  name: string
  position: string
  current_team: { id: string; name: string; jersey_number: number | null } | null
}

// ─── Provider-agnostic fixture type ───────────────────────────────────────────

export interface ProviderMatch {
  id: string
  status: string
  utc_date: string
  home_team: { id: string; name: string }
  away_team: { id: string; name: string }
  score?: {
    home: number | null
    away: number | null
    half_time_home?: number | null
    half_time_away?: number | null
  }
  live_meta?: TSALiveStatsMeta
  player_stats?: TSAPlayerStats[]
  match_stats?: TSAMatchStats
  lineups?: TSALineups
  timeline_events?: TSATimelineEvent[]
}

// Compat alias — games/route.ts imports this name
export type SportmonksFixture = ProviderMatch

// ─── Provider-agnostic result types ───────────────────────────────────────────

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
  passes: number | null
  tackles: number | null
  offsides?: number | null
  points?: number
  rebounds?: number
  threes?: number
  blocks?: number
  steals?: number
  turnovers?: number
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

// ─── Team name normalization ───────────────────────────────────────────────────

export function normalizeName(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

const CLUB_AFFIX_RE = /\b(fc|cf|ac|as|ss|sc|sv|rb|vfb|bvb|tsg|bsc|afc|rcd?|ud|cd|ssc|acf|bfc)\b/gi

function normalizeForMatch(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\b(de|di|del|van|von|den)\b/g, '')
    .replace(CLUB_AFFIX_RE, '')
    .replace(/\d+/g, '')
    .replace(/[^a-z]/g, '')
}

const CITY_TRANSLATIONS: Record<string, string> = {
  munich: 'munchen',
  cologne: 'koln',
}

const CANONICAL_TEAMS: Record<string, string> = {
  inter: 'internazionale',
  intermilan: 'internazionale',
}

function canonicalTeamName(name: string): string {
  let n = normalizeForMatch(name)
  for (const [k, v] of Object.entries(CITY_TRANSLATIONS)) n = n.replace(k, v)
  return CANONICAL_TEAMS[n] ?? n
}

function isSameTeam(a: string, b: string): boolean {
  const na = canonicalTeamName(a)
  const nb = canonicalTeamName(b)
  if (na === nb) return true
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return true
  return false
}

// ─── API fetcher ──────────────────────────────────────────────────────────────

async function fetchTSA<T>(path: string, options?: { live?: boolean }): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${getApiKey()}` },
    ...(options?.live ? { cache: 'no-store' } : { next: { revalidate: 60 } }),
  })
  if (!res.ok) throw new Error(`TheStatsAPI ${path} → ${res.status}`)
  return res.json() as Promise<T>
}

// ─── Schedule ─────────────────────────────────────────────────────────────────

export async function fetchDailySchedule(date: string): Promise<ProviderMatch[]> {
  const data = await fetchTSA<{ data?: TSAMatch[] }>(
    `/football/matches?date_from=${date}&date_to=${date}&per_page=100`
  )
  return data.data ?? []
}

export async function fetchLiveFixtures(): Promise<ProviderMatch[]> {
  try {
    const data = await fetchTSA<{ data?: TSAMatch[] }>(
      '/football/matches?status=live&per_page=100',
      { live: true }
    )
    return data.data ?? []
  } catch {
    return []
  }
}

// ─── Fixture resolution ───────────────────────────────────────────────────────

export function findMatchInSchedule(
  fixtures: ProviderMatch[],
  homeName: string,
  awayName: string
): ProviderMatch | null {
  return (
    fixtures.find(
      (f) => isSameTeam(f.home_team.name, homeName) && isSameTeam(f.away_team.name, awayName)
    ) ?? null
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

  return {
    fixtureId: match.id,
    homeProviderId: match.home_team.id,
    awayProviderId: match.away_team.id,
  }
}

// ─── Full fixture summary ─────────────────────────────────────────────────────

export async function fetchFixtureSummary(matchId: string): Promise<ProviderMatch | null> {
  try {
    const encoded = encodeURIComponent(matchId)
    const [detail, liveStats, playerStats, matchStats, lineups, timeline] =
      await Promise.allSettled([
        fetchTSA<{ data?: TSAMatchDetail }>(`/football/matches/${encoded}`, { live: true }),
        fetchTSA<{ data?: { meta: TSALiveStatsMeta } }>(
          `/football/matches/${encoded}/live-stats`,
          { live: true }
        ),
        fetchTSA<{ data?: TSAPlayerStats[] }>(
          `/football/matches/${encoded}/player-stats`,
          { live: true }
        ),
        fetchTSA<{ data?: TSAMatchStats }>(`/football/matches/${encoded}/stats`, { live: true }),
        fetchTSA<{ data?: TSALineups }>(`/football/matches/${encoded}/lineups`),
        fetchTSA<{ data?: { events?: TSATimelineEvent[] } }>(
          `/football/matches/${encoded}/timeline?event_type=goal`,
          { live: true }
        ),
      ])

    const base = detail.status === 'fulfilled' ? detail.value.data : null
    if (!base) return null

    return {
      id: base.id,
      status: base.status,
      utc_date: base.utc_date,
      home_team: base.home_team,
      away_team: base.away_team,
      score: base.score,
      live_meta:
        liveStats.status === 'fulfilled' ? liveStats.value.data?.meta : undefined,
      player_stats:
        playerStats.status === 'fulfilled' ? (playerStats.value.data ?? undefined) : undefined,
      match_stats:
        matchStats.status === 'fulfilled' ? (matchStats.value.data ?? undefined) : undefined,
      lineups:
        lineups.status === 'fulfilled' ? (lineups.value.data ?? undefined) : undefined,
      timeline_events:
        timeline.status === 'fulfilled'
          ? (timeline.value.data?.events ?? undefined)
          : undefined,
    }
  } catch {
    return null
  }
}

// ─── Lineups only (for pre-match roster) ─────────────────────────────────────

export async function fetchFixtureLineups(matchId: string): Promise<ProviderMatch | null> {
  try {
    const encoded = encodeURIComponent(matchId)
    const [detail, lineups] = await Promise.allSettled([
      fetchTSA<{ data?: TSAMatch }>(`/football/matches/${encoded}`),
      fetchTSA<{ data?: TSALineups }>(`/football/matches/${encoded}/lineups`),
    ])

    const base = detail.status === 'fulfilled' ? detail.value.data : null
    if (!base) return null

    return {
      id: base.id,
      status: base.status,
      utc_date: base.utc_date,
      home_team: base.home_team,
      away_team: base.away_team,
      score: base.score,
      lineups: lineups.status === 'fulfilled' ? (lineups.value.data ?? undefined) : undefined,
    }
  } catch {
    return null
  }
}

// ─── Score helpers ────────────────────────────────────────────────────────────

export function getCurrentScore(fixture: ProviderMatch): { home: number; away: number } {
  if (fixture.live_meta) {
    return { home: fixture.live_meta.home_goals, away: fixture.live_meta.away_goals }
  }
  return { home: fixture.score?.home ?? 0, away: fixture.score?.away ?? 0 }
}

export function extractHalfTimeScore(
  fixture: ProviderMatch
): { home: number | null; away: number | null } {
  if (fixture.score?.half_time_home != null) {
    return {
      home: fixture.score.half_time_home,
      away: fixture.score.half_time_away ?? null,
    }
  }
  const ht = fixture.live_meta?.ht_score
  if (ht) {
    const parts = ht.split('-').map(Number)
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return { home: parts[0], away: parts[1] }
    }
  }
  return { home: null, away: null }
}

export function extractFirstScoringSide(fixture: ProviderMatch): 'home' | 'away' | null {
  const events = fixture.timeline_events ?? []
  const goals = events
    .filter((e) => e.type === 'goal')
    .sort((a, b) => a.minute - b.minute || a.extra_time - b.extra_time)

  const first = goals[0]
  if (!first) return null
  if (first.team.id === fixture.home_team.id) return 'home'
  if (first.team.id === fixture.away_team.id) return 'away'
  return null
}

export function getElapsedMinutes(fixture: ProviderMatch): number | null {
  return fixture.live_meta?.elapsed_minutes ?? null
}

export function isFinalState(status: string): boolean {
  return status === 'finished'
}

export function isNotStartedState(status: string): boolean {
  return status === 'scheduled'
}

// ─── Player stats ─────────────────────────────────────────────────────────────

export function getPlayerMatchStats(
  fixture: ProviderMatch,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): PlayerMatchStats[] {
  const players = fixture.player_stats ?? []
  return players.map((p) => {
    const side: MatchTeamSide = p.team_id === fixture.home_team.id ? 'home' : 'away'
    return {
      id: p.player_id,
      name: p.player_name,
      teamSide: side,
      teamName: side === 'home' ? homeName : awayName,
      teamCode: side === 'home' ? homeCode : awayCode,
      goals: p.shooting?.goals ?? 0,
      assists: p.passing?.assists ?? 0,
      shotsOnTarget: p.shooting?.shots_on_target ?? 0,
      shotsTotal: p.shooting?.total_shots ?? 0,
      saves: p.goalkeeping?.saves ?? 0,
      foulsCommitted: p.general?.fouls ?? 0,
      foulsDrawn: p.general?.was_fouled ?? 0,
      yellowCards: p.general?.yellow_cards ?? 0,
      redCards: p.general?.red_cards ?? 0,
      passes: p.passing?.total_passes ?? 0,
      tackles: p.defending?.tackles ?? 0,
    }
  })
}

export function findPlayerMatchStats(
  players: PlayerMatchStats[],
  playerName: string
): PlayerMatchStats | null {
  const target = normalizeName(playerName)

  let found = players.find((p) => normalizeName(p.name) === target)
  if (found) return found

  found = players.find((p) => {
    const name = normalizeName(p.name)
    return name.includes(target) || target.includes(name)
  })
  if (found) return found

  const targetParts = playerName.trim().split(/\s+/)
  const targetLast = normalizeName(targetParts[targetParts.length - 1])
  if (targetLast.length >= 4) {
    found = players.find((p) => {
      const parts = p.name.trim().split(/\s+/)
      return normalizeName(parts[parts.length - 1]) === targetLast
    })
  }
  return found ?? null
}

export function getStatValue(player: PlayerMatchStats, market: TrackableMarket): number | null {
  switch (market) {
    case 'goals': return player.goals
    case 'assists': return player.assists
    case 'to_score_or_assist': return player.goals + player.assists
    case 'shots_on_goal': return player.shotsOnTarget
    case 'shots': return player.shotsTotal
    case 'saves': return player.saves
    case 'cards': return player.yellowCards + player.redCards
    case 'yellow_cards': return player.yellowCards
    case 'red_cards': return player.redCards
    case 'fouls_committed': return player.foulsCommitted
    case 'fouls_drawn': return player.foulsDrawn
    case 'passes': return player.passes ?? null
    case 'tackles': return player.tackles ?? null
    case 'offsides': return player.offsides ?? null
    case 'points': return player.points ?? null
    case 'rebounds': return player.rebounds ?? null
    case 'threes': return player.threes ?? null
    case 'blocks': return player.blocks ?? null
    case 'steals': return player.steals ?? null
    case 'turnovers': return player.turnovers ?? null
    case 'pra': {
      const pts = player.points ?? null
      const reb = player.rebounds ?? null
      const ast = player.assists ?? null
      return pts !== null && reb !== null && ast !== null ? pts + reb + ast : null
    }
    case 'points_rebounds': {
      const pts = player.points ?? null
      const reb = player.rebounds ?? null
      return pts !== null && reb !== null ? pts + reb : null
    }
    case 'points_assists': {
      const pts = player.points ?? null
      const ast = player.assists ?? null
      return pts !== null && ast !== null ? pts + ast : null
    }
    case 'rebounds_assists': {
      const reb = player.rebounds ?? null
      const ast = player.assists ?? null
      return reb !== null && ast !== null ? reb + ast : null
    }
    case 'steals_blocks': {
      const stl = player.steals ?? null
      const blk = player.blocks ?? null
      return stl !== null && blk !== null ? stl + blk : null
    }
    case 'double_double': {
      const cats = [player.points, player.rebounds, player.assists, player.steals, player.blocks]
      const tens = cats.filter(v => v != null && v >= 10).length
      return tens >= 2 ? 1 : 0
    }
    case 'triple_double': {
      const cats = [player.points, player.rebounds, player.assists, player.steals, player.blocks]
      const tens = cats.filter(v => v != null && v >= 10).length
      return tens >= 3 ? 1 : 0
    }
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
    case 'custom': return null
  }
}

// ─── Match stats for display ──────────────────────────────────────────────────

export function getMatchStats(fixture: ProviderMatch): [string, string][] {
  const ov = fixture.match_stats?.overview
  if (!ov) return []

  // Only emit stats the provider actually returned — the display sheet hides
  // any catalog row with no entry here, so an omitted stat reads as "not
  // tracked" instead of a fake 0-0.
  const rows: [string, TSAStatItem | undefined][] = [
    ['POSS', ov.ball_possession],
    ['XG', ov.expected_goals],
    ['SHOTS', ov.total_shots],
    ['SOT', ov.shots_on_target],
    ['SAVES', ov.goalkeeper_saves],
    ['CORNERS', ov.corner_kicks],
    ['FOULS', ov.fouls],
    ['YELLOW CARDS', ov.yellow_cards],
    ['FREE KICKS', ov.free_kicks],
    ['PASSES', ov.passes],
    ['TACKLES', ov.tackles],
  ]

  return rows
    .filter(([, item]) => item?.all != null)
    .map(([label, item]) => [label, `${item!.all.home} - ${item!.all.away}`])
}

// ─── Roster helpers ───────────────────────────────────────────────────────────

function lineupsToPlayers(
  lineups: TSALineups,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchPlayer[] {
  const addSide = (list: TSALineupPlayer[], side: MatchTeamSide): MatchPlayer[] =>
    list.map((p) => ({
      id: p.id,
      name: p.name,
      teamSide: side,
      teamName: side === 'home' ? homeName : awayName,
      teamCode: side === 'home' ? homeCode : awayCode,
      position: p.position || null,
      shirtNumber: p.jersey_number ?? null,
    }))

  return [
    ...addSide([...lineups.home.starting_xi, ...lineups.home.substitutes], 'home'),
    ...addSide([...lineups.away.starting_xi, ...lineups.away.substitutes], 'away'),
  ]
}

export function getRosterFromLineups(
  fixture: ProviderMatch,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  if (!fixture.lineups) {
    return {
      players: [],
      rosterStatus: 'pending',
      rosterError: 'Lineup not yet available for this match.',
    }
  }
  const players = lineupsToPlayers(fixture.lineups, homeName, homeCode, awayName, awayCode)
  if (players.length > 0) return { players, rosterStatus: 'ready', rosterError: null }
  return {
    players: [],
    rosterStatus: 'pending',
    rosterError: 'Lineup not yet available for this match.',
  }
}

export function getRosterFromSummary(
  fixture: ProviderMatch,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  return getRosterFromLineups(fixture, homeName, homeCode, awayName, awayCode)
}

// ─── Team squad (pre-match fallback) ─────────────────────────────────────────

async function fetchTeamSquad(teamId: string): Promise<TSASquadPlayer[]> {
  try {
    const data = await fetchTSA<{ data?: TSASquadPlayer[] }>(
      `/football/teams/${encodeURIComponent(teamId)}/players`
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
    ...homeSquad.map((p) => ({
      id: p.id,
      name: p.name,
      teamSide: 'home' as MatchTeamSide,
      teamName: homeName,
      teamCode: homeCode,
      position: p.position || null,
      shirtNumber: p.current_team?.jersey_number ?? null,
    })),
    ...awaySquad.map((p) => ({
      id: p.id,
      name: p.name,
      teamSide: 'away' as MatchTeamSide,
      teamName: awayName,
      teamCode: awayCode,
      position: p.position || null,
      shirtNumber: p.current_team?.jersey_number ?? null,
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
    const data = await fetchTSA<{ data?: TSAMatch[] }>(
      `/football/matches?team_id=${encodeURIComponent(teamId)}&status=finished&per_page=${limit + 5}`
    )

    const matches = (data.data ?? [])
      .sort((a, b) => new Date(b.utc_date).getTime() - new Date(a.utc_date).getTime())
      .slice(0, limit)

    return matches
      .map((m) => {
        const isHome = m.home_team.id === teamId
        const teamScore = isHome ? (m.score?.home ?? 0) : (m.score?.away ?? 0)
        const oppScore = isHome ? (m.score?.away ?? 0) : (m.score?.home ?? 0)
        if (teamScore === oppScore) return 'D'
        return teamScore > oppScore ? 'W' : 'L'
      })
      .join('')
  } catch {
    return ''
  }
}
