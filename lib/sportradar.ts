import type { MatchPlayer, MatchTeamSide, RosterStatus, TrackableMarket } from '@/types'

const BASE = 'https://api.sportradar.com/soccer/trial/v4/en'

function getApiKey(): string {
  const key = process.env.SPORTRADAR_API_KEY
  if (!key) throw new Error('Missing SPORTRADAR_API_KEY')
  return key
}

// ─── Sportradar response types ───────────────────────────────────────────────

export interface SportradarPlayerStats {
  assists?: number
  corner_kicks?: number
  fouls_committed?: number
  fouls_drawn?: number
  saves?: number
  goals_scored?: number
  offsides?: number
  own_goals?: number
  red_cards?: number
  shots_blocked?: number
  shots_off_target?: number
  shots_on_target?: number
  substituted_in?: number
  substituted_out?: number
  yellow_cards?: number
  yellow_red_cards?: number
}

export interface SportradarTeamStats {
  ball_possession?: number
  big_chances?: number
  big_chances_created?: number
  cards_given?: number
  corner_kicks?: number
  expected_goals?: number
  fouls?: number
  free_kicks?: number
  goalkeeper_saves?: number
  offsides?: number
  passes?: number
  red_cards?: number
  shots_blocked?: number
  shots_off_target?: number
  shots_on_target?: number
  shots_total?: number
  tackles?: number
  xg?: number
  yellow_cards?: number
}

export interface SportradarRawPlayer {
  id: string
  name: string
  starter: boolean
  statistics: SportradarPlayerStats
}

export interface SportradarStatCompetitor {
  id: string
  name: string
  abbreviation: string
  qualifier: 'home' | 'away'
  statistics?: SportradarTeamStats
  players?: SportradarRawPlayer[]
}

export interface SportradarEventCompetitor {
  id: string
  name: string
  abbreviation: string
  qualifier: 'home' | 'away'
}

export interface SportradarEventStatus {
  status: string
  match_status: string
  home_score: number
  away_score: number
  clock?: { played: string }
}

export interface SportradarSummary {
  sport_event: {
    id: string
    start_time: string
    competitors: SportradarEventCompetitor[]
    sport_event_context: {
      competition: { id: string; name: string }
    }
    coverage?: {
      sport_event_properties?: {
        basic_player_stats?: boolean
        deeper_player_stats?: boolean
        goal_scorers_live?: boolean
        scores?: string
      }
    }
  }
  sport_event_status: SportradarEventStatus
  statistics?: {
    totals: {
      competitors: SportradarStatCompetitor[]
    }
  }
}

// ─── Provider-agnostic player stats (used by legTracking) ────────────────────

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

// ─── Utilities ───────────────────────────────────────────────────────────────

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isSameTeam(a: string, b: string): boolean {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  return na.includes(nb) || nb.includes(na)
}

function readNumericStat(source: unknown, keys: string[]): number {
  if (!source || typeof source !== 'object') return 0
  const record = source as Record<string, unknown>
  for (const key of keys) {
    const raw = record[key]
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return 0
}

// ─── API fetchers ─────────────────────────────────────────────────────────────

async function fetchSportradar<T>(path: string, options?: { live?: boolean }): Promise<T> {
  const res = await fetch(`${BASE}${path}?api_key=${getApiKey()}`, {
    ...(options?.live ? { cache: 'no-store' } : { next: { revalidate: 60 } }),
  })
  if (!res.ok) throw new Error(`Sportradar ${path} → ${res.status}`)
  return res.json() as Promise<T>
}

export async function fetchDailySchedule(date: string): Promise<SportradarSummary[]> {
  const data = await fetchSportradar<{ summaries?: SportradarSummary[] }>(
    `/schedules/${date}/summaries.json`
  )
  return data.summaries ?? []
}

export async function fetchSportradarSummary(sportEventId: string): Promise<SportradarSummary | null> {
  try {
    return await fetchSportradar<SportradarSummary>(
      `/sport_events/${encodeURIComponent(sportEventId)}/summary.json`,
      { live: true }
    )
  } catch {
    return null
  }
}


// ─── Fixture resolution ───────────────────────────────────────────────────────

export function findMatchInSchedule(
  summaries: SportradarSummary[],
  homeName: string,
  awayName: string
): SportradarSummary | null {
  return (
    summaries.find((s) => {
      const home = s.sport_event.competitors.find((c) => c.qualifier === 'home')
      const away = s.sport_event.competitors.find((c) => c.qualifier === 'away')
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

  const summaries = await fetchDailySchedule(date)
  const match = findMatchInSchedule(summaries, options.homeName, options.awayName)
  if (!match) return null

  const homeComp = match.sport_event.competitors.find((c) => c.qualifier === 'home')
  const awayComp = match.sport_event.competitors.find((c) => c.qualifier === 'away')
  if (!homeComp || !awayComp) return null

  return {
    fixtureId: match.sport_event.id,
    homeProviderId: homeComp.id,
    awayProviderId: awayComp.id,
  }
}

// ─── Player stats ─────────────────────────────────────────────────────────────

export function getPlayerMatchStats(
  summary: SportradarSummary,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): PlayerMatchStats[] {
  const competitors = summary.statistics?.totals?.competitors ?? []
  const result: PlayerMatchStats[] = []

  for (const comp of competitors) {
    const side: MatchTeamSide = comp.qualifier === 'home' ? 'home' : 'away'
    const teamName = side === 'home' ? homeName : awayName
    const teamCode = side === 'home' ? homeCode : awayCode

    for (const player of comp.players ?? []) {
      const s = player.statistics
      result.push({
        id: player.id,
        name: player.name,
        teamSide: side,
        teamName,
        teamCode,
        goals: s.goals_scored ?? 0,
        assists: s.assists ?? 0,
        shotsOnTarget: s.shots_on_target ?? 0,
        shotsTotal:
          (s.shots_on_target ?? 0) + (s.shots_off_target ?? 0) + (s.shots_blocked ?? 0),
        saves: readNumericStat(s, ['saves', 'goalkeeper_saves', 'save', 'gk_saves']),
        foulsCommitted: readNumericStat(s, ['fouls_committed', 'fouls', 'fouls_given', 'committed_fouls']),
        foulsDrawn: readNumericStat(s, ['fouls_drawn', 'fouls_suffered', 'fouls_received', 'was_fouled']),
        yellowCards: s.yellow_cards ?? 0,
        redCards: s.red_cards ?? 0,
      })
    }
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

  // 3. Last-name match — handles "M. Salah" → "Mohamed Salah", "Mbappé" → "Kylian Mbappé"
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
    case 'to_score_or_assist':
      return player.goals + player.assists
    case 'offsides':
      return null
    case 'cards':
      return player.yellowCards + player.redCards
    case 'yellow_cards':
      return player.yellowCards
    case 'red_cards':
      return player.redCards
    case 'fouls_committed':
      return player.foulsCommitted
    case 'fouls_drawn':
      return player.foulsDrawn
    case 'passes':
      return null
    case 'tackles':
      return null
    case 'points':
      return null
    case 'rebounds':
      return null
    case 'threes':
      return null
    case 'blocks':
      return null
    case 'steals':
      return null
    case 'turnovers':
      return null
    case 'pra':
    case 'points_rebounds':
    case 'points_assists':
    case 'rebounds_assists':
    case 'steals_blocks':
    case 'double_double':
    case 'triple_double':
    case 'custom':
      return null
  }
}

// ─── Match stats for display ──────────────────────────────────────────────────

interface TimelineEventCounts {
  homeCorners: number
  awayCorners: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homeShotsTotal: number
  awayShotsTotal: number
  homeYellowCards: number
  awayYellowCards: number
  homeRedCards: number
  awayRedCards: number
  homeGoalkeeperSaves: number
  awayGoalkeeperSaves: number
  homeFouls: number
  awayFouls: number
}

function deriveStatsFromTimeline(summary: SportradarSummary): TimelineEventCounts {
  const raw = summary as unknown as {
    timeline?: unknown[]
    sport_event_timeline?: { events?: unknown[] }
  }
  const events: unknown[] = Array.isArray(raw.timeline)
    ? raw.timeline
    : Array.isArray(raw.sport_event_timeline?.events)
      ? (raw.sport_event_timeline?.events ?? [])
      : []

  const homeId = summary.sport_event.competitors.find((c) => c.qualifier === 'home')?.id
  const awayId = summary.sport_event.competitors.find((c) => c.qualifier === 'away')?.id

  const counts: TimelineEventCounts = {
    homeCorners: 0, awayCorners: 0,
    homeShotsOnTarget: 0, awayShotsOnTarget: 0,
    homeShotsTotal: 0, awayShotsTotal: 0,
    homeYellowCards: 0, awayYellowCards: 0,
    homeRedCards: 0, awayRedCards: 0,
    homeGoalkeeperSaves: 0, awayGoalkeeperSaves: 0,
    homeFouls: 0, awayFouls: 0,
  }

  for (const e of events) {
    const ev = e as {
      type?: string
      competitor?: { id?: string; qualifier?: 'home' | 'away' }
      competitor_id?: string
    }
    const type = (ev.type ?? '').toLowerCase()
    const qualifier: 'home' | 'away' | null =
      ev.competitor?.qualifier ??
      (ev.competitor?.id === homeId || ev.competitor_id === homeId ? 'home' :
       ev.competitor?.id === awayId || ev.competitor_id === awayId ? 'away' : null)

    if (!qualifier) continue
    const isHome = qualifier === 'home'

    if (type === 'corner_kick') {
      if (isHome) counts.homeCorners++ ; else counts.awayCorners++
    } else if (type === 'yellow_card') {
      if (isHome) counts.homeYellowCards++ ; else counts.awayYellowCards++
    } else if (type === 'red_card' || type === 'yellow_red_card') {
      if (isHome) counts.homeRedCards++ ; else counts.awayRedCards++
    } else if (type === 'shot_on_target' || type === 'saved_shot' || type === 'on_target') {
      if (isHome) { counts.homeShotsOnTarget++; counts.homeShotsTotal++ }
      else { counts.awayShotsOnTarget++; counts.awayShotsTotal++ }
    } else if (type === 'shot_off_target' || type === 'off_target' || type === 'blocked_shot' || type === 'shot_blocked') {
      if (isHome) counts.homeShotsTotal++ ; else counts.awayShotsTotal++
    } else if (type === 'goalkeeper_saves' || type === 'save') {
      if (isHome) counts.homeGoalkeeperSaves++ ; else counts.awayGoalkeeperSaves++
    } else if (type === 'free_kick_won' || type === 'foul_committed' || type === 'foul') {
      if (isHome) counts.homeFouls++ ; else counts.awayFouls++
    }
  }

  return counts
}

export function getMatchStats(summary: SportradarSummary): [string, string][] {
  const competitors = summary.statistics?.totals?.competitors ?? []
  const home = competitors.find((c) => c.qualifier === 'home')?.statistics ?? {}
  const away = competitors.find((c) => c.qualifier === 'away')?.statistics ?? {}
  const homeAny = home as Record<string, unknown>
  const awayAny = away as Record<string, unknown>
  const hasStatistics = competitors.length > 0
  const tl = hasStatistics ? null : deriveStatsFromTimeline(summary)

  const pickTeamStat = (record: Record<string, unknown>, keys: string[]): number | undefined => {
    const value = readNumericStat(record, keys)
    return Number.isFinite(value) ? value : undefined
  }

  const pair = (
    h: number | undefined,
    a: number | undefined,
    tlHome?: number,
    tlAway?: number
  ): string => {
    const hv = h ?? tlHome
    const av = a ?? tlAway
    return hv != null || av != null ? `${hv ?? '—'} - ${av ?? '—'}` : '—'
  }

  return [
    ['Expected goals (xG)', pair(
      pickTeamStat(homeAny, ['expected_goals', 'xg', 'expectedgoals']),
      pickTeamStat(awayAny, ['expected_goals', 'xg', 'expectedgoals'])
    )],
    ['Big chances', pair(
      pickTeamStat(homeAny, ['big_chances', 'big_chances_created', 'bigchances']),
      pickTeamStat(awayAny, ['big_chances', 'big_chances_created', 'bigchances'])
    )],
    ['POSS', pair(home.ball_possession as number | undefined, away.ball_possession as number | undefined)],
    ['SOT', pair(
      home.shots_on_target as number | undefined,
      away.shots_on_target as number | undefined,
      tl?.homeShotsOnTarget, tl?.awayShotsOnTarget
    )],
    ['SHOTS', pair(
      home.shots_total as number | undefined,
      away.shots_total as number | undefined,
      tl?.homeShotsTotal, tl?.awayShotsTotal
    )],
    ['Goalkeeper saves', pair(
      pickTeamStat(homeAny, ['goalkeeper_saves', 'saves', 'goalkeepersaves']),
      pickTeamStat(awayAny, ['goalkeeper_saves', 'saves', 'goalkeepersaves']),
      tl?.homeGoalkeeperSaves, tl?.awayGoalkeeperSaves
    )],
    ['CORNERS', pair(
      home.corner_kicks as number | undefined,
      away.corner_kicks as number | undefined,
      tl?.homeCorners, tl?.awayCorners
    )],
    ['Fouls', pair(
      home.fouls as number | undefined,
      away.fouls as number | undefined,
      tl?.homeFouls, tl?.awayFouls
    )],
    ['Passes', pair(
      pickTeamStat(homeAny, ['passes', 'total_passes']),
      pickTeamStat(awayAny, ['passes', 'total_passes'])
    )],
    ['Tackles', pair(
      pickTeamStat(homeAny, ['tackles', 'tackles_won']),
      pickTeamStat(awayAny, ['tackles', 'tackles_won'])
    )],
    ['Free kicks', pair(home.free_kicks as number | undefined, away.free_kicks as number | undefined)],
    ['Offsides', pair(home.offsides as number | undefined, away.offsides as number | undefined)],
    ['Yellow cards', pair(
      home.yellow_cards as number | undefined,
      away.yellow_cards as number | undefined,
      tl?.homeYellowCards, tl?.awayYellowCards
    )],
    ['Red cards', pair(
      home.red_cards as number | undefined,
      away.red_cards as number | undefined,
      tl?.homeRedCards, tl?.awayRedCards
    )],
  ]
}

// ─── Competitor squad (pre-match fallback) ───────────────────────────────────

interface SportradarSquadPlayer {
  id: string
  name: string
  type?: string
  jersey_number?: number
  position?: string
}

export async function fetchSportradarCompetitorSquad(competitorId: string): Promise<SportradarSquadPlayer[]> {
  try {
    const data = await fetchSportradar<{
      competitor?: { players?: SportradarSquadPlayer[] }
    }>(`/competitors/${encodeURIComponent(competitorId)}/profile.json`)
    return data.competitor?.players ?? []
  } catch {
    return []
  }
}

export async function getRosterFromCompetitorProfiles(
  homeCompetitorId: string,
  awayCompetitorId: string,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string,
): Promise<MatchRosterResult> {
  const [homePlayers, awayPlayers] = await Promise.all([
    fetchSportradarCompetitorSquad(homeCompetitorId),
    fetchSportradarCompetitorSquad(awayCompetitorId),
  ])

  const players: MatchPlayer[] = [
    ...homePlayers.map(p => ({
      id: p.id,
      name: p.name,
      teamSide: 'home' as MatchTeamSide,
      teamName: homeName,
      teamCode: homeCode,
      position: p.position ?? p.type ?? null,
      shirtNumber: p.jersey_number ?? null,
    })),
    ...awayPlayers.map(p => ({
      id: p.id,
      name: p.name,
      teamSide: 'away' as MatchTeamSide,
      teamName: awayName,
      teamCode: awayCode,
      position: p.position ?? p.type ?? null,
      shirtNumber: p.jersey_number ?? null,
    })),
  ]

  if (players.length > 0) {
    return { players, rosterStatus: 'ready', rosterError: 'Using squad list — official lineup not yet confirmed.' }
  }

  return { players: [], rosterStatus: 'pending', rosterError: 'Squad data unavailable.' }
}

// ─── Lineups ─────────────────────────────────────────────────────────────────

interface SportradarLineupPlayer {
  id: string
  name: string
  type?: string
  jersey_number?: number
  starter?: boolean
  position?: string
}

interface SportradarLineupCompetitor {
  id: string
  qualifier: 'home' | 'away'
  players?: SportradarLineupPlayer[]
}

export async function fetchSportradarLineups(sportEventId: string): Promise<SportradarLineupCompetitor[]> {
  try {
    const data = await fetchSportradar<{ lineups?: { competitors?: SportradarLineupCompetitor[] } }>(
      `/sport_events/${encodeURIComponent(sportEventId)}/lineups.json`
    )
    return data.lineups?.competitors ?? []
  } catch {
    return []
  }
}

export function getRosterFromLineups(
  competitors: SportradarLineupCompetitor[],
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  const players: MatchPlayer[] = []

  for (const comp of competitors) {
    const side: MatchTeamSide = comp.qualifier === 'home' ? 'home' : 'away'
    const teamName = side === 'home' ? homeName : awayName
    const teamCode = side === 'home' ? homeCode : awayCode

    for (const player of comp.players ?? []) {
      players.push({
        id: player.id,
        name: player.name,
        teamSide: side,
        teamName,
        teamCode,
        position: player.position ?? player.type ?? null,
        shirtNumber: player.jersey_number ?? null,
      })
    }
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

// ─── Team form ───────────────────────────────────────────────────────────────

export async function fetchCompetitorForm(competitorId: string, limit = 5): Promise<string> {
  try {
    const data = await fetchSportradar<{ summaries?: SportradarSummary[] }>(
      `/competitors/${encodeURIComponent(competitorId)}/summaries.json`
    )
    const closed = (data.summaries ?? [])
      .filter((s) => s.sport_event_status.status === 'closed')
      .slice(0, limit)

    return closed
      .map((s) => {
        const isHome = s.sport_event.competitors.find((c) => c.qualifier === 'home')?.id === competitorId
        const hs = s.sport_event_status.home_score
        const as_ = s.sport_event_status.away_score
        if (hs === as_) return 'D'
        if (isHome) return hs > as_ ? 'W' : 'L'
        return as_ > hs ? 'W' : 'L'
      })
      .join('')
  } catch {
    return ''
  }
}

// ─── Roster ───────────────────────────────────────────────────────────────────

export function getRosterFromSummary(
  summary: SportradarSummary,
  homeName: string,
  homeCode: string,
  awayName: string,
  awayCode: string
): MatchRosterResult {
  const competitors = summary.statistics?.totals?.competitors ?? []
  const players: MatchPlayer[] = []

  for (const comp of competitors) {
    const side: MatchTeamSide = comp.qualifier === 'home' ? 'home' : 'away'
    const teamName = side === 'home' ? homeName : awayName
    const teamCode = side === 'home' ? homeCode : awayCode

    for (const player of comp.players ?? []) {
      players.push({
        id: player.id,
        name: player.name,
        teamSide: side,
        teamName,
        teamCode,
        position: null,
        shirtNumber: null,
      })
    }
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
