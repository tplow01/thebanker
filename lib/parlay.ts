export interface ParlaySport {
  key: string
  group: string
  title: string
  description?: string
  active: boolean
}

export interface ParlayOutcome {
  name: string
  price: number
  point?: number
}

export interface ParlayMarket {
  key: string
  last_update?: string
  outcomes: ParlayOutcome[]
}

export interface ParlayBookmaker {
  key: string
  title: string
  last_update?: string
  markets: ParlayMarket[]
}

export interface ParlayOddsEvent {
  id: string
  canonical_event_id?: string
  sport_key: string
  sport_title: string
  commence_time: string
  home_team: string
  away_team: string
  bookmakers: ParlayBookmaker[]
}

export interface ParlayPropBook {
  bookmaker: string
  bookmaker_title: string
  over_price?: number
  under_price?: number
  last_update?: string
}

export interface ParlayProp {
  sport_key: string
  game_date?: string
  home_team?: string
  away_team?: string
  canonical_event_id?: string
  commence_time?: string
  player: string
  market_key: string
  market: string
  line?: number
  books: ParlayPropBook[]
}

// UEFA competitions (Champions League, Europa League, Conference League)
// are not available from this provider — domestic leagues only.
export const EUROPEAN_SOCCER_SPORTS = [
  { competition: 'Premier League', sportKey: 'soccer_epl' },
  { competition: 'LaLiga', sportKey: 'soccer_spain_la_liga' },
  { competition: 'Serie A', sportKey: 'soccer_italy_serie_a' },
  { competition: 'Bundesliga', sportKey: 'soccer_germany_bundesliga' },
  { competition: 'Ligue 1', sportKey: 'soccer_france_ligue_one' },
  { competition: 'Eredivisie', sportKey: 'soccer_netherlands_eredivisie' },
  { competition: 'Primeira Liga', sportKey: 'soccer_portugal_primeira_liga' },
] as const

export const NBA_SPORTS = [
  { competition: 'NBA', sportKey: 'basketball_nba' },
] as const

export const NFL_SPORTS = [
  { competition: 'NFL', sportKey: 'americanfootball_nfl' },
]

export const MLB_SPORTS = [
  { competition: 'MLB', sportKey: 'baseball_mlb' },
]

const BASE_URL = 'https://parlay-api.com'
const ODDS_CACHE_TTL_MS = 60_000
const oddsCache = new Map<string, { expiresAt: number; data: ParlayOddsEvent[] }>()

function getApiKey(): string {
  const apiKey = process.env.PARLAY_API_KEY?.trim().replace(/^['"]|['"]$/g, '')
  if (!apiKey) throw new Error('Missing PARLAY_API_KEY')
  return apiKey
}

export async function fetchParlay<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'X-API-Key': getApiKey(),
        Accept: 'application/json',
        ...init?.headers,
      },
      cache: 'no-store',
      signal: init?.signal ?? controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Parlay API request failed: ${res.status}${body ? ` ${body.slice(0, 180)}` : ''}`)
  }

  return res.json() as Promise<T>
}

export async function fetchParlayOdds(sportKey: string): Promise<ParlayOddsEvent[]> {
  const cached = oddsCache.get(sportKey)
  if (cached && cached.expiresAt > Date.now() && Array.isArray(cached.data)) {
    return cached.data
  }

  const markets = sportKey.startsWith('soccer_') ? 'h2h,spreads,totals,btts' : 'h2h,spreads,totals'
  const params = new URLSearchParams({
    regions: 'eu',
    markets,
    oddsFormat: 'american',
  })

  const raw = await fetchParlay<ParlayOddsEvent[] | { data?: ParlayOddsEvent[] }>(`/v1/sports/${sportKey}/odds?${params}`)
  const data = Array.isArray(raw) ? raw : (raw.data ?? [])
  oddsCache.set(sportKey, { data, expiresAt: Date.now() + ODDS_CACHE_TTL_MS })
  return data
}

export async function fetchParlayProps(options: {
  sportKey: string
  markets?: string
  eventId?: string
  player?: string
  bookmakers?: string
  limit?: number
}): Promise<ParlayProp[]> {
  const params = new URLSearchParams({
    oddsFormat: 'american',
    grouped: 'true',
    limit: String(options.limit ?? 100),
  })

  if (options.markets) params.set('markets', options.markets)
  if (options.eventId) params.set('eventId', options.eventId)
  if (options.player) params.set('player', options.player)
  if (options.bookmakers) params.set('bookmakers', options.bookmakers)

  return fetchParlay<ParlayProp[]>(`/v1/sports/${options.sportKey}/props?${params}`)
}

// ── The Odds API (free tier) ────────────────────────────────────────────────
// parlay-api mirrors The Odds API v4 schema exactly (same sport keys, same
// event/bookmaker/market shape), so its responses parse as ParlayOddsEvent[]
// with no mapping. Free tier = 500 credits/month and one eu-region call with
// h2h+spreads+totals costs 3 credits, so this tier is cached hard (5 min) and
// only consulted when parlay-api came back empty.
const ODDS_API_BASE = 'https://api.the-odds-api.com/v4'
const ODDS_API_CACHE_TTL_MS = 5 * 60_000
const oddsApiCache = new Map<string, { expiresAt: number; data: ParlayOddsEvent[] }>()

export async function fetchOddsApiEvents(sportKey: string): Promise<ParlayOddsEvent[]> {
  const apiKey = process.env.ODDS_API_KEY?.trim().replace(/^['"]|['"]$/g, '')
  if (!apiKey) return []

  const cached = oddsApiCache.get(sportKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const params = new URLSearchParams({
    apiKey,
    regions: 'eu',
    // Bulk endpoint accepts featured markets only — btts/draw_no_bet/team_totals
    // 422 with INVALID_MARKET here (they're per-event "additional markets").
    markets: 'h2h,spreads,totals',
    oddsFormat: 'american',
  })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(`${ODDS_API_BASE}/sports/${sportKey}/odds?${params}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`The Odds API request failed: ${res.status}`)
    const data = (await res.json()) as ParlayOddsEvent[]
    const remaining = res.headers.get('x-requests-remaining')
    if (remaining) console.info(`the-odds-api credits remaining: ${remaining}`)
    // Cache even an empty result — no games priced now won't change within the TTL,
    // and re-asking burns free-tier credits.
    oddsApiCache.set(sportKey, { data: Array.isArray(data) ? data : [], expiresAt: Date.now() + ODDS_API_CACHE_TTL_MS })
    return Array.isArray(data) ? data : []
  } catch (err) {
    console.error(`the-odds-api error for ${sportKey}:`, err)
    return cached?.data ?? []
  } finally {
    clearTimeout(timeout)
  }
}

// ── Per-event extended markets (The Odds API) ──────────────────────────────
// btts / draw_no_bet / team_totals are "additional markets" only served by the
// per-event endpoint. Each call costs credits, so these are fetched lazily
// (when the prediction builder opens) and cached hard.

export function normalizeOddsTeamName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\b(fc|cf|sc|afc|united fc)\b/g, '')
    .replace(/\bde\b|\bdi\b/g, '')
    .replace(/[^a-z0-9]/g, '')
}

type OddsApiEventStub = { id: string; home_team: string; away_team: string; commence_time: string }

const EXTENDED_TTL_MS = 10 * 60_000
const oddsApiEventListCache = new Map<string, { expiresAt: number; data: OddsApiEventStub[] }>()
const oddsApiEventMarketsCache = new Map<string, { expiresAt: number; data: ParlayOddsEvent | null }>()

async function fetchOddsApiJson<T>(url: string): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller.signal })
    if (!res.ok) throw new Error(`The Odds API request failed: ${res.status}`)
    const remaining = res.headers.get('x-requests-remaining')
    if (remaining) console.info(`the-odds-api credits remaining: ${remaining}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Extended markets (btts, draw_no_bet, team_totals) for one fixture, matched by
 * team names. Returns null when the key is missing, the event isn't listed, or
 * the API errors — callers treat null as "no extra markets", never a failure.
 */
export async function fetchOddsApiEventMarkets(
  sportKey: string,
  homeTeam: string,
  awayTeam: string,
): Promise<ParlayOddsEvent | null> {
  const apiKey = process.env.ODDS_API_KEY?.trim().replace(/^['"]|['"]$/g, '')
  if (!apiKey) return null

  const cacheKey = `${sportKey}:${normalizeOddsTeamName(homeTeam)}:${normalizeOddsTeamName(awayTeam)}`
  const cached = oddsApiEventMarketsCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  try {
    let list = oddsApiEventListCache.get(sportKey)
    if (!list || list.expiresAt <= Date.now()) {
      const events = await fetchOddsApiJson<OddsApiEventStub[]>(
        `${ODDS_API_BASE}/sports/${sportKey}/events?apiKey=${apiKey}`
      )
      list = { expiresAt: Date.now() + EXTENDED_TTL_MS, data: Array.isArray(events) ? events : [] }
      oddsApiEventListCache.set(sportKey, list)
    }

    const home = normalizeOddsTeamName(homeTeam)
    const away = normalizeOddsTeamName(awayTeam)
    const event = list.data.find(e =>
      (normalizeOddsTeamName(e.home_team) === home && normalizeOddsTeamName(e.away_team) === away) ||
      (normalizeOddsTeamName(e.home_team) === away && normalizeOddsTeamName(e.away_team) === home)
    )
    if (!event) {
      oddsApiEventMarketsCache.set(cacheKey, { expiresAt: Date.now() + EXTENDED_TTL_MS, data: null })
      return null
    }

    const markets = sportKey.startsWith('soccer_') ? 'btts,draw_no_bet,team_totals' : 'team_totals'
    const data = await fetchOddsApiJson<ParlayOddsEvent>(
      `${ODDS_API_BASE}/sports/${sportKey}/events/${event.id}/odds?apiKey=${apiKey}&regions=eu&markets=${markets}&oddsFormat=american`
    )
    const result = data && Array.isArray(data.bookmakers) ? data : null
    oddsApiEventMarketsCache.set(cacheKey, { expiresAt: Date.now() + EXTENDED_TTL_MS, data: result })
    return result
  } catch (err) {
    console.error(`the-odds-api event markets error for ${sportKey}:`, err)
    return cached?.data ?? null
  }
}

export function getSportKeyForCompetition(competition: string): string | undefined {
  return (
    EUROPEAN_SOCCER_SPORTS.find((sport) => sport.competition === competition)?.sportKey ??
    NBA_SPORTS.find((sport) => sport.competition === competition)?.sportKey
  )
}
