// Returns tonight's NBA player prop lines from The Odds API.
// Used by the NBA text matcher to validate exact over/under lines on uploaded slips.
// Cached for 1 hour — lines don't shift much intra-day.

const ODDS_API_KEY = process.env.ODDS_API_KEY?.trim()
const MARKETS = 'player_points,player_rebounds,player_assists,player_threes,player_blocks,player_steals,player_points_rebounds_assists,player_points_rebounds,player_points_assists,player_rebounds_assists'

interface PropLine {
  playerName: string
  market: string   // e.g. "player_points" → normalised to "points"
  line: number
  books: string[]
}

interface NbaLinesResponse {
  lines: PropLine[]
  events: { id: string; home: string; away: string; time: string }[]
  cachedAt: string
}

// In-process cache (Vercel serverless: per-instance, ~1h TTL)
let cache: { data: NbaLinesResponse; expiresAt: number } | null = null

const MARKET_KEY_MAP: Record<string, string> = {
  player_points: 'points',
  player_rebounds: 'rebounds',
  player_assists: 'assists',
  player_threes: 'threes',
  player_blocks: 'blocks',
  player_steals: 'steals',
  player_points_rebounds_assists: 'pra',
  player_points_rebounds: 'points_rebounds',
  player_points_assists: 'points_assists',
  player_rebounds_assists: 'rebounds_assists',
}

async function fetchLines(): Promise<NbaLinesResponse> {
  if (!ODDS_API_KEY) throw new Error('Missing ODDS_API_KEY')

  // 1. Get today's events
  const eventsRes = await fetch(
    `https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${ODDS_API_KEY}`,
    { next: { revalidate: 3600 } }
  )
  if (!eventsRes.ok) throw new Error(`Odds API events: ${eventsRes.status}`)
  const eventsData = await eventsRes.json() as Array<{ id: string; home_team: string; away_team: string; commence_time: string }>

  const events = eventsData.map(e => ({ id: e.id, home: e.home_team, away: e.away_team, time: e.commence_time }))
  const lineMap = new Map<string, PropLine>()

  // 2. Fetch props for each event (parallel, up to 5)
  const eventChunks = eventsData.slice(0, 5)
  await Promise.allSettled(eventChunks.map(async event => {
    const url = `https://api.the-odds-api.com/v4/sports/basketball_nba/events/${event.id}/odds?apiKey=${ODDS_API_KEY}&regions=us,uk&markets=${MARKETS}&oddsFormat=decimal`
    const res = await fetch(url)
    if (!res.ok) return
    const data = await res.json() as { bookmakers: Array<{ key: string; markets: Array<{ key: string; outcomes: Array<{ description: string; name: string; point: number }> }> }> }

    for (const bk of data.bookmakers ?? []) {
      for (const market of bk.markets ?? []) {
        const marketKey = MARKET_KEY_MAP[market.key]
        if (!marketKey) continue
        for (const outcome of market.outcomes ?? []) {
          if (outcome.name !== 'Over') continue  // only store over lines; under is same number
          const key = `${outcome.description}__${marketKey}__${outcome.point}`
          const existing = lineMap.get(key)
          if (existing) {
            if (!existing.books.includes(bk.key)) existing.books.push(bk.key)
          } else {
            lineMap.set(key, { playerName: outcome.description, market: marketKey, line: outcome.point, books: [bk.key] })
          }
        }
      }
    }
  }))

  return { lines: Array.from(lineMap.values()), events, cachedAt: new Date().toISOString() }
}

export async function GET() {
  try {
    const now = Date.now()
    if (cache && cache.expiresAt > now) {
      return Response.json(cache.data)
    }

    const data = await fetchLines()
    cache = { data, expiresAt: now + 60 * 60 * 1000 }
    return Response.json(data)
  } catch (err) {
    console.error('[nba-lines]', err)
    return Response.json({ error: 'Failed to fetch NBA lines', lines: [], events: [] }, { status: 500 })
  }
}
