import type { Game, PricedOutcome } from '@/types'
import { fetchDailySchedule, fetchLiveFixtures, findMatchInSchedule } from '@/lib/sportmonks'
import type { SportmonksFixture } from '@/lib/sportmonks'
import { fetchOddsApiEvents, fetchParlayOdds, getSportKeyForCompetition, type ParlayMarket, type ParlayOddsEvent } from '@/lib/parlay'
import { fetchSgoEvents, SGO_LEAGUES } from '@/lib/sportsGameOdds'
import { fetchEspnScoreboard } from '@/lib/espn'
import { getSportConfig } from '@/lib/sports/registry'

const LEAGUES = [
  { sport: 'soccer', league: 'eng.1', competition: 'Premier League' },
  { sport: 'soccer', league: 'eng.fa', competition: 'FA Cup' },
  { sport: 'soccer', league: 'uefa.champions', competition: 'Champions League' },
  { sport: 'soccer', league: 'esp.1', competition: 'LaLiga' },
  { sport: 'soccer', league: 'ita.1', competition: 'Serie A' },
  { sport: 'soccer', league: 'ger.1', competition: 'Bundesliga' },
  { sport: 'soccer', league: 'fra.1', competition: 'Ligue 1' },
  { sport: 'soccer', league: 'ned.1', competition: 'Eredivisie' },
  { sport: 'soccer', league: 'por.1', competition: 'Primeira Liga' },
  { sport: 'soccer', league: 'uefa.europa', competition: 'Europa League' },
  { sport: 'soccer', league: 'uefa.europa.conf', competition: 'Conference League' },
  { sport: 'soccer', league: 'fifa.world', competition: 'World Cup', daysAhead: 14 },
  { sport: 'basketball', league: 'nba', competition: 'NBA' },
]

type ESPNStatus = { type: { name: string; state?: string }; displayClock: string; period: number }
type ESPNCompetitor = {
  homeAway: 'home' | 'away'
  team: { abbreviation: string; displayName: string }
  score: string
  records?: { summary: string }[]
}
type ESPNMoneylineSide = { close?: { odds: string } }
type ESPNOddsEntry = {
  details?: string
  overUnder?: number
  drawOdds?: { moneyLine: number }
  moneyline?: {
    home?: ESPNMoneylineSide
    away?: ESPNMoneylineSide
    draw?: ESPNMoneylineSide
  }
  pointSpread?: {
    home?: { close?: { line: string; odds: string } }
  }
  total?: {
    over?: { close?: { line: string } }
  }
}
type ESPNComp = {
  competitors: ESPNCompetitor[]
  venue?: { fullName: string }
  status: ESPNStatus
  odds?: ESPNOddsEntry[]
}
type ESPNEvent = { id: string; date: string; competitions: ESPNComp[] }
type League = (typeof LEAGUES)[number] & { daysAhead?: number }

function getScoreboardDates(daysAhead = 3): string[] {
  const dates: string[] = []
  const now = new Date()

  // Start at yesterday (offset -1): ESPN files US games (NBA) by US Eastern date,
  // so an evening game tipping just after UTC midnight (e.g. 00:30Z) is filed
  // under the *previous* UTC day. Without this, an about-to-start NBA game
  // vanishes from the picker between UTC midnight and ~5am UTC. Only pre/in
  // games are shown, so this never surfaces stale finished games.
  for (let offset = -1; offset <= daysAhead; offset += 1) {
    const date = new Date(now)
    date.setDate(now.getDate() + offset)
    dates.push(date.toISOString().slice(0, 10).replace(/-/g, ''))
  }

  return dates
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const t = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
  if (date.toDateString() === now.toDateString()) return `Today ${t}`
  if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow ${t}`
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) + ` ${t}`
}

function liveLabel(status: ESPNStatus, sport: string): string {
  if (sport === 'basketball') return `Q${status.period} ${status.displayClock}`
  return `LIVE ${status.displayClock}'`
}

function isVisibleStatus(status?: ESPNStatus): boolean {
  const state = status?.type.state
  if (state === 'pre' || state === 'in') return true

  return [
    'STATUS_SCHEDULED',
    'STATUS_FIRST_HALF',
    'STATUS_HALFTIME',
    'STATUS_SECOND_HALF',
    'STATUS_IN_PROGRESS',
  ].includes(status?.type.name ?? '')
}

function isLiveStatus(status: ESPNStatus): boolean {
  if (status.type.state === 'in') return true

  return [
    'STATUS_FIRST_HALF',
    'STATUS_HALFTIME',
    'STATUS_SECOND_HALF',
    'STATUS_IN_PROGRESS',
  ].includes(status.type.name)
}

function formatMoneylineOdds(raw: string | number | undefined): string {
  if (raw == null || raw === '') return ''
  const n = typeof raw === 'string' ? Number(raw) : raw
  if (!Number.isFinite(n)) return String(raw)
  return n > 0 ? `+${n}` : String(n)
}

function getESPNOdds(comp: ESPNComp): Game['odds'] | undefined {
  const entry = comp.odds?.[0]
  if (!entry) return undefined

  const ml = entry.moneyline
  const homeOdds = ml?.home?.close?.odds
  const awayOdds = ml?.away?.close?.odds
  const drawOdds = ml?.draw?.close?.odds
    ?? (entry.drawOdds?.moneyLine != null ? formatMoneylineOdds(entry.drawOdds.moneyLine) : undefined)

  if (!homeOdds && !awayOdds) return undefined
  return {
    home: formatMoneylineOdds(homeOdds),
    draw: formatMoneylineOdds(drawOdds),
    away: formatMoneylineOdds(awayOdds),
  }
}

function getStats(comp: ESPNComp): [string, string][] {
  const venue = (comp.venue?.fullName ?? '').slice(0, 14)
  const entry = comp.odds?.[0]

  if (entry?.moneyline) {
    const homeOdds = formatMoneylineOdds(entry.moneyline.home?.close?.odds)
    const awayOdds = formatMoneylineOdds(entry.moneyline.away?.close?.odds)
    const spreadLine = entry.pointSpread?.home?.close?.line
    const totalLine = entry.total?.over?.close?.line?.replace(/^[ou]/i, '')
    return [
      ['ML', [homeOdds, awayOdds].filter(Boolean).join(' / ')],
      ['SPREAD', spreadLine ?? '—'],
      ['O/U', totalLine ?? (entry.overUnder != null ? String(entry.overUnder) : '—')],
    ]
  }

  if (entry?.details) {
    return [
      ['SPREAD', entry.details],
      ['O/U', entry.overUnder != null ? String(entry.overUnder) : '—'],
      ['VENUE', venue],
    ]
  }

  const home = comp.competitors.find(c => c.homeAway === 'home')
  const away = comp.competitors.find(c => c.homeAway === 'away')
  return [
    ['VENUE', venue],
    [home?.team.abbreviation ?? 'HOME', home?.records?.[0]?.summary ?? ''],
    [away?.team.abbreviation ?? 'AWAY', away?.records?.[0]?.summary ?? ''],
  ]
}

function getTeamCode(team: ESPNCompetitor['team']): string {
  if (team.displayName === 'Bayern Munich') return 'FCB'
  return team.abbreviation
}

// Known ESPN→Parlay name mismatches that survive normalization
const TEAM_ALIASES: Record<string, string> = {
  internazionale: 'intermilan',
  inter: 'intermilan',
}

function normalizeTeamName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')                         // decompose accented chars (ü → u + combining)
    .replace(/[̀-ͯ]/g, '')          // strip combining diacritics
    .replace(/\b(fc|cf|sc|afc|united fc)\b/g, '')
    .replace(/\bde\b|\bdi\b/g, '')            // strip prepositions: "Atletico de Madrid" → "atleticomadrid"
    .replace(/[^a-z0-9]/g, '')
}

function resolveAlias(normalized: string): string {
  return TEAM_ALIASES[normalized] ?? normalized
}

function price(price?: number): string {
  if (price == null) return ''
  return price > 0 ? `+${price}` : String(price)
}

function pickBookmaker(event: ParlayOddsEvent) {
  const books = event.bookmakers ?? []
  return (
    books.find((book) => book.key === 'pinnacle') ??
    books.find((book) => book.key === 'draftkings') ??
    books[0]
  )
}

function getMarket(markets: ParlayMarket[] | undefined, key: string): ParlayMarket | undefined {
  return markets?.find((market) => market.key === key)
}

function findParlayEvent(game: Game, odds: ParlayOddsEvent[]): ParlayOddsEvent | undefined {
  const home = resolveAlias(normalizeTeamName(game.homeName))
  const away = resolveAlias(normalizeTeamName(game.awayName))

  return odds.find((event) => {
    const eventHome = resolveAlias(normalizeTeamName(event.home_team))
    const eventAway = resolveAlias(normalizeTeamName(event.away_team))

    return (
      (eventHome.includes(home) || home.includes(eventHome)) &&
      (eventAway.includes(away) || away.includes(eventAway))
    )
  })
}

/**
 * Structured priced outcomes a predictor can pick, with the leg fields the live
 * resolver (lib/legTracking) needs so a prediction leg tracks identically to a
 * real slip leg. Market keys mirror legTracking: soccer uses match_result /
 * total_goals / asian_handicap, basketball uses match_winner / total_points /
 * point_spread.
 */
function buildPriceOutcomes(
  game: Game,
  h2h: ParlayMarket | undefined,
  spread: ParlayMarket | undefined,
  total: ParlayMarket | undefined,
  homeTeam: string,
  awayTeam: string,
  btts?: ParlayMarket,
  teamTotals?: ParlayMarket,
): PricedOutcome[] {
  const isBasketball = game.competition === 'NBA' || game.sport === 'basketball'
  const mlAction = isBasketball ? 'match_winner' : 'match_result'
  const spreadAction = isBasketball ? 'point_spread' : 'asian_handicap'
  const totalAction = isBasketball ? 'total_points' : 'total_goals'
  const out: PricedOutcome[] = []

  const homeMl = h2h?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(homeTeam))
  const awayMl = h2h?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(awayTeam))
  const drawMl = h2h?.outcomes.find((o) => o.name.toLowerCase() === 'draw')
  if (homeMl) out.push({ id: `${game.id}:ml:home`, action: mlAction, label: `${game.homeName} win`, odds: price(homeMl.price), teamSide: 'home', teamName: game.homeName, teamCode: game.homeCode })
  if (drawMl) out.push({ id: `${game.id}:ml:draw`, action: 'match_result', label: 'Draw', odds: price(drawMl.price), outcome: 'draw' })
  if (awayMl) out.push({ id: `${game.id}:ml:away`, action: mlAction, label: `${game.awayName} win`, odds: price(awayMl.price), teamSide: 'away', teamName: game.awayName, teamCode: game.awayCode })

  const homeSpread = spread?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(homeTeam))
  const awaySpread = spread?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(awayTeam))
  if (homeSpread?.point != null) out.push({ id: `${game.id}:spread:home`, action: spreadAction, label: `${game.homeCode} ${homeSpread.point > 0 ? '+' : ''}${homeSpread.point}`, odds: price(homeSpread.price), teamSide: 'home', teamName: game.homeName, teamCode: game.homeCode, target: homeSpread.point })
  if (awaySpread?.point != null) out.push({ id: `${game.id}:spread:away`, action: spreadAction, label: `${game.awayCode} ${awaySpread.point > 0 ? '+' : ''}${awaySpread.point}`, odds: price(awaySpread.price), teamSide: 'away', teamName: game.awayName, teamCode: game.awayCode, target: awaySpread.point })

  const over = total?.outcomes.find((o) => o.name.toLowerCase() === 'over')
  const under = total?.outcomes.find((o) => o.name.toLowerCase() === 'under')
  const totalUnit = isBasketball ? 'points' : 'goals'
  if (over?.point != null) out.push({ id: `${game.id}:total:over`, action: totalAction, label: `Over ${over.point} ${totalUnit}`, odds: price(over.price), overUnder: 'over', target: over.point })
  if (under?.point != null) out.push({ id: `${game.id}:total:under`, action: totalAction, label: `Under ${under.point} ${totalUnit}`, odds: price(under.price), overUnder: 'under', target: under.point })

  if (!isBasketball && btts) {
    const bttsYes = btts.outcomes.find((o) => o.name.toLowerCase() === 'yes')
    const bttsNo = btts.outcomes.find((o) => o.name.toLowerCase() === 'no')
    if (bttsYes) out.push({ id: `${game.id}:btts:yes`, action: 'both_teams_to_score', label: 'Both Teams To Score', odds: price(bttsYes.price), outcome: 'yes' })
    if (bttsNo) out.push({ id: `${game.id}:btts:no`, action: 'both_teams_to_score', label: 'BTTS — No', odds: price(bttsNo.price), outcome: 'no' })
  }

  if (teamTotals) {
    const ttAction = isBasketball ? 'team_total_points' : 'team_total_goals'
    for (const o of teamTotals.outcomes as (typeof teamTotals.outcomes[number] & { description?: string })[]) {
      const side = o.description && normalizeTeamName(o.description) === normalizeTeamName(homeTeam)
        ? 'home' as const
        : o.description && normalizeTeamName(o.description) === normalizeTeamName(awayTeam)
          ? 'away' as const
          : null
      const ou = o.name.toLowerCase()
      if (!side || o.point == null || (ou !== 'over' && ou !== 'under')) continue
      const code = side === 'home' ? game.homeCode : game.awayCode
      out.push({
        id: `${game.id}:tt:${side}:${ou}`,
        action: ttAction,
        label: `${code} ${ou === 'over' ? 'Over' : 'Under'} ${o.point} ${totalUnit}`,
        odds: price(o.price),
        teamSide: side,
        teamName: side === 'home' ? game.homeName : game.awayName,
        teamCode: code,
        overUnder: ou,
        target: o.point,
      })
    }
  }

  return out.filter((o) => o.odds)
}

function getParlayData(game: Game, odds: ParlayOddsEvent[]): { stats: [string, string][]; odds: Game['odds']; priceOutcomes: PricedOutcome[] } | null {
  const event = findParlayEvent(game, odds)
  const bookmaker = event ? pickBookmaker(event) : null
  if (!event || !bookmaker) return null

  const h2h = getMarket(bookmaker.markets, 'h2h')
  const spread = getMarket(bookmaker.markets, 'spreads')
  const total = getMarket(bookmaker.markets, 'totals')
  const btts = getMarket(bookmaker.markets, 'btts')
  const teamTotals = getMarket(bookmaker.markets, 'team_totals')
  const homeMoneyline = h2h?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(event.home_team))
  const awayMoneyline = h2h?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(event.away_team))
  const drawMoneyline = h2h?.outcomes.find((o) => o.name.toLowerCase() === 'draw')
  const homeSpread = spread?.outcomes.find((o) => normalizeTeamName(o.name) === normalizeTeamName(event.home_team))
  const totalLine = total?.outcomes[0]?.point

  return {
    stats: [
      ['ML', `${game.homeCode} ${price(homeMoneyline?.price)} / ${game.awayCode} ${price(awayMoneyline?.price)}`],
      ['SPREAD', homeSpread?.point != null ? `${game.homeCode} ${homeSpread.point} (${price(homeSpread.price)})` : '—'],
      ['O/U', totalLine != null ? String(totalLine) : '—'],
    ],
    odds: (homeMoneyline || drawMoneyline || awayMoneyline) ? {
      home: homeMoneyline ? price(homeMoneyline.price) : '',
      draw: drawMoneyline ? price(drawMoneyline.price) : '',
      away: awayMoneyline ? price(awayMoneyline.price) : '',
    } : undefined,
    priceOutcomes: buildPriceOutcomes(game, h2h, spread, total, event.home_team, event.away_team, btts, teamTotals),
  }
}

// Last-known-good parlay odds per competition. Fresh entries (< TTL) skip the
// network; stale entries still serve as a fallback when a refetch fails, so a
// single parlay-api hiccup never blanks the prediction builder.
const ODDS_CACHE_TTL_MS = 60_000
const parlayOddsCache = new Map<string, { at: number; events: ParlayOddsEvent[] }>()

async function fetchLeagueOdds(competition: string): Promise<ParlayOddsEvent[]> {
  const sportKey = getSportKeyForCompetition(competition)
  // Competitions without a sport key (e.g. Champions League) can still be
  // priced by SportsGameOdds — don't bail before trying it.
  if (!sportKey && !SGO_LEAGUES[competition]) return []

  const cached = parlayOddsCache.get(competition)
  if (cached && Date.now() - cached.at < ODDS_CACHE_TTL_MS) return cached.events

  let events: ParlayOddsEvent[] = []
  if (sportKey) {
    try {
      events = await fetchParlayOdds(sportKey)
    } catch (err) {
      console.error(`parlay odds error for ${competition}:`, err)
    }

    // Free-tier fallback: The Odds API serves the identical schema, so when
    // parlay-api has nothing the predictor still gets real book odds.
    if (events.length === 0) {
      events = await fetchOddsApiEvents(sportKey)
      if (events.length > 0) console.info(`odds fallback: the-odds-api priced ${competition}`)
    }
  }

  // SportsGameOdds free tier: consensus odds for NBA + Champions League — the
  // only source that prices UCL at all.
  if (events.length === 0) {
    events = await fetchSgoEvents(competition)
    if (events.length > 0) console.info(`odds fallback: sportsgameodds priced ${competition}`)
  }

  if (events.length > 0) parlayOddsCache.set(competition, { at: Date.now(), events })
  return events.length > 0 ? events : (cached?.events ?? [])
}

/**
 * Moneyline outcomes synthesized from ESPN's closing odds — the fallback when
 * parlay-api has no event for this game, so a predictor always has at least
 * the match-result market priced.
 */
function buildEspnFallbackOutcomes(game: Game): PricedOutcome[] {
  const odds = game.odds
  if (!odds) return []
  const isBasketball = game.competition === 'NBA' || game.sport === 'basketball'
  const mlAction = isBasketball ? 'match_winner' : 'match_result'
  const out: PricedOutcome[] = []
  if (odds.home) out.push({ id: `${game.id}:ml:home`, action: mlAction, label: `${game.homeName} win`, odds: odds.home, teamSide: 'home', teamName: game.homeName, teamCode: game.homeCode })
  if (odds.draw && !isBasketball) out.push({ id: `${game.id}:ml:draw`, action: 'match_result', label: 'Draw', odds: odds.draw, outcome: 'draw' })
  if (odds.away) out.push({ id: `${game.id}:ml:away`, action: mlAction, label: `${game.awayName} win`, odds: odds.away, teamSide: 'away', teamName: game.awayName, teamCode: game.awayCode })
  return out
}

// Competitions that ESPN serves full live + player stats for free (no paid
// fixture-matching needed — the ESPN event id IS the fixture id).
const ESPN_NATIVE_COMPETITIONS = new Set(['World Cup'])

async function fetchLeagueDate(sport: string, league: string, competition: string, date: string): Promise<Game[]> {
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard?dates=${date}`,
      { next: { revalidate: 60 } }
    )
    if (!res.ok) return []
    const data = await res.json()
    const events: ESPNEvent[] = data.events ?? []

    return events
      .filter(e => isVisibleStatus(e.competitions?.[0]?.status))
      .map<Game>(e => {
        const comp = e.competitions[0]
        const home = comp.competitors.find(c => c.homeAway === 'home')!
        const away = comp.competitors.find(c => c.homeAway === 'away')!
        const isLive = isLiveStatus(comp.status)
        const espnNative = ESPN_NATIVE_COMPETITIONS.has(competition)
        return {
          id: e.id,
          sport,
          competition,
          // ESPN-native competitions track live for free: the event id is the fixture id.
          provider: espnNative ? 'espn' : 'api-football',
          fixtureId: espnNative ? e.id : null,
          homeProviderId: null,
          awayProviderId: null,
          startDate: e.date,
          homeCode: getTeamCode(home.team),
          homeName: home.team.displayName,
          awayCode: getTeamCode(away.team),
          awayName: away.team.displayName,
          time: isLive ? liveLabel(comp.status, sport) : formatTime(e.date),
          live: isLive,
          homeScore: parseInt(home.score) || 0,
          awayScore: parseInt(away.score) || 0,
          stats: getStats(comp),
          odds: getESPNOdds(comp),
          rosterStatus: 'pending',
          rosterError: null,
        }
      })
  } catch {
    return []
  }
}

async function fetchLeague(sport: string, league: string, competition: string, daysAhead?: number): Promise<Game[]> {
  const results = await Promise.all(
    getScoreboardDates(daysAhead).map((date) => fetchLeagueDate(sport, league, competition, date))
  )
  const gamesById = new Map<string, Game>()

  for (const game of results.flat()) {
    gamesById.set(`${league}:${game.id}`, game)
  }

  return Array.from(gamesById.values())
}

async function enrichGamesWithFixtures(games: Game[]): Promise<Game[]> {
  // Group by date to fetch each daily schedule once
  const dateSet = new Set(
    games.map((g) => (g.startDate ? new Date(g.startDate).toISOString().slice(0, 10) : ''))
      .filter(Boolean)
  )

  const scheduleEntries = await Promise.all(
    Array.from(dateSet).map(async (date) => {
      try {
        return [date, await fetchDailySchedule(date)] as const
      } catch {
        return [date, [] as SportmonksFixture[]] as const
      }
    })
  )
  const scheduleByDate = new Map(scheduleEntries)

  // Fetch live fixtures once as a fallback pool — the daily schedule caps at 200
  // results and can miss popular games (e.g. El Clásico on a busy fixture day)
  const liveFixtures = games.some((g) => g.live) ? await fetchLiveFixtures() : []

  return games.map((game) => {
    // ESPN-native games already carry their fixture id — skip paid matching.
    if (game.provider === 'espn') return game

    const date = game.startDate ? new Date(game.startDate).toISOString().slice(0, 10) : ''
    const summaries = scheduleByDate.get(date) ?? []
    const match =
      findMatchInSchedule(summaries, game.homeName, game.awayName) ??
      (game.live ? findMatchInSchedule(liveFixtures, game.homeName, game.awayName) : null)

    if (!match) {
      return { ...game, rosterStatus: 'unavailable', rosterError: 'No fixture matched this game.' }
    }

    return {
      ...game,
      provider: 'thestatsapi' as const,
      fixtureId: match.id,
      homeProviderId: match.home_team.id,
      awayProviderId: match.away_team.id,
      rosterStatus: 'pending',
      rosterError: null,
    }
  })
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sportParam = searchParams.get('sport') ?? undefined
  const registryCfg = getSportConfig(sportParam)

  if (registryCfg) {
    try {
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
      return Response.json(games)
    } catch (err) {
      console.error('GET /api/games registry sport error:', err)
      return Response.json([], { status: 500 })
    }
  }

  try {
    const results = await Promise.all(
      LEAGUES.map(({ sport, league, competition, daysAhead }) => fetchLeague(sport, league, competition, daysAhead))
    )

    const oddsResults = await Promise.all(
      LEAGUES.map(({ competition }: League) => fetchLeagueOdds(competition))
    )
    const oddsByCompetition = new Map(
      LEAGUES.map(({ competition }: League, index) => [competition, oddsResults[index]])
    )

    const gamesWithOdds = results
      .flat()
      .map((game) => {
        const parlayData = getParlayData(game, oddsByCompetition.get(game.competition) ?? [])
        const priceOutcomes = parlayData?.priceOutcomes?.length
          ? parlayData.priceOutcomes
          : buildEspnFallbackOutcomes(game)
        if (!parlayData && priceOutcomes.length > 0) {
          console.info(`odds fallback: ESPN moneyline priced ${game.homeCode} v ${game.awayCode}`)
        }
        return {
          ...game,
          stats: parlayData?.stats ?? game.stats,
          odds: parlayData?.odds ?? game.odds,
          priceOutcomes,
        }
      })

    const soccerGames = gamesWithOdds.filter(g => g.competition !== 'NBA')
    const nbaGames = gamesWithOdds
      .filter(g => g.competition === 'NBA')
      .map(g => ({ ...g, rosterStatus: 'unavailable' as const }))

    const enriched = await enrichGamesWithFixtures(soccerGames)
    const games = [...enriched, ...nbaGames]
      .sort((a, b) => (a.live === b.live ? 0 : a.live ? -1 : 1))

    return Response.json(games)
  } catch (err) {
    console.error('GET /api/games error:', err)
    return Response.json([], { status: 500 })
  }
}
