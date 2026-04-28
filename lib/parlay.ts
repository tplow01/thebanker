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

export const EUROPEAN_SOCCER_SPORTS = [
  { competition: 'Premier League', sportKey: 'soccer_epl' },
  { competition: 'Champions League', sportKey: 'soccer_uefa_champs_league' },
  { competition: 'Europa League', sportKey: 'soccer_uefa_europa_league' },
  { competition: 'Conference League', sportKey: 'soccer_uefa_europa_conference_league' },
  { competition: 'LaLiga', sportKey: 'soccer_spain_la_liga' },
  { competition: 'Serie A', sportKey: 'soccer_italy_serie_a' },
  { competition: 'Bundesliga', sportKey: 'soccer_germany_bundesliga' },
  { competition: 'Ligue 1', sportKey: 'soccer_france_ligue_one' },
  { competition: 'Eredivisie', sportKey: 'soccer_netherlands_eredivisie' },
  { competition: 'Primeira Liga', sportKey: 'soccer_portugal_primeira_liga' },
] as const

const BASE_URL = 'https://parlay-api.com'

function getApiKey(): string {
  const apiKey = process.env.PARLAY_API_KEY
  if (!apiKey) throw new Error('Missing PARLAY_API_KEY')
  return apiKey
}

export async function fetchParlay<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'X-API-Key': getApiKey(),
      Accept: 'application/json',
      ...init?.headers,
    },
    next: { revalidate: 60 },
  })

  if (!res.ok) {
    throw new Error(`Parlay API request failed: ${res.status}`)
  }

  return res.json() as Promise<T>
}

export async function fetchParlayOdds(sportKey: string): Promise<ParlayOddsEvent[]> {
  const params = new URLSearchParams({
    regions: 'eu',
    markets: 'h2h,spreads,totals',
    oddsFormat: 'american',
  })

  return fetchParlay<ParlayOddsEvent[]>(`/v1/sports/${sportKey}/odds?${params}`)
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

export function getSportKeyForCompetition(competition: string): string | undefined {
  return EUROPEAN_SOCCER_SPORTS.find((sport) => sport.competition === competition)?.sportKey
}
