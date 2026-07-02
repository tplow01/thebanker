import type { ParlayMarket, ParlayOddsEvent, ParlayOutcome } from '@/lib/parlay'

// ── SportsGameOdds (free tier) ──────────────────────────────────────────────
// Third odds source, mapped into the ParlayOddsEvent shape the games route
// already consumes. Free tier covers NBA + Champions League (+ US leagues) —
// notably UCL, which neither parlay-api nor The Odds API setup priced at all.
// Odds are the API's consensus bookOdds (byBookmaker is paywalled), served as
// a single synthetic bookmaker.

const SGO_BASE = 'https://api.sportsgameodds.com/v2'
const SGO_CACHE_TTL_MS = 5 * 60_000
const sgoCache = new Map<string, { expiresAt: number; data: ParlayOddsEvent[] }>()

/** Competitions the free tier prices, mapped to SGO league ids. */
export const SGO_LEAGUES: Record<string, string> = {
  'Champions League': 'UEFA_CHAMPIONS_LEAGUE',
  NBA: 'NBA',
}

type SgoOdd = {
  oddID?: string
  bookOdds?: string | null
  fairOdds?: string | null
  bookOverUnder?: string | number | null
  fairOverUnder?: string | number | null
  bookSpread?: string | number | null
  fairSpread?: string | number | null
}

type SgoEvent = {
  eventID: string
  leagueID?: string
  status?: { startsAt?: string; ended?: boolean }
  teams?: {
    home?: { teamID?: string; names?: { long?: string; medium?: string; short?: string } }
    away?: { teamID?: string; names?: { long?: string; medium?: string; short?: string } }
  }
  odds?: Record<string, SgoOdd>
}

function teamName(t?: { teamID?: string; names?: { long?: string; medium?: string } }): string {
  return t?.names?.long ?? t?.names?.medium ?? (t?.teamID ?? '').replace(/_/g, ' ').toLowerCase()
}

function num(v: string | number | null | undefined): number | null {
  if (v == null) return null
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v).replace('+', ''))
  return Number.isFinite(n) ? n : null
}

function americanToNumber(odds: string | null | undefined): number | null {
  if (!odds) return null
  const n = Number.parseInt(String(odds), 10)
  return Number.isFinite(n) && n !== 0 ? n : null
}

/**
 * Map one SGO event's flat oddID map into the bookmaker/markets shape.
 * oddID format: {statID}-{statEntityID}-{periodID}-{betTypeID}-{sideID};
 * only full-game `points` markets are taken.
 */
function mapEvent(e: SgoEvent): ParlayOddsEvent | null {
  const home = teamName(e.teams?.home)
  const away = teamName(e.teams?.away)
  if (!home || !away || !e.odds) return null

  const h2h: ParlayOutcome[] = []
  const spreads: ParlayOutcome[] = []
  const totals: ParlayOutcome[] = []
  const teamTotals: (ParlayOutcome & { description?: string })[] = []

  for (const [oddID, odd] of Object.entries(e.odds)) {
    const parts = oddID.split('-')
    if (parts.length < 5 || parts[0] !== 'points') continue
    const [, entity, period, betType, side] = parts
    if (period !== 'game') continue
    const price = americanToNumber(odd.bookOdds ?? odd.fairOdds)
    if (price == null) continue

    if (betType === 'ml' || betType === 'ml3way') {
      if (side === 'home') h2h.push({ name: home, price })
      else if (side === 'away') h2h.push({ name: away, price })
      else if (side === 'draw') h2h.push({ name: 'Draw', price })
    } else if (betType === 'sp' && (side === 'home' || side === 'away')) {
      const point = num(odd.bookSpread ?? odd.fairSpread)
      if (point != null) spreads.push({ name: side === 'home' ? home : away, price, point })
    } else if (betType === 'ou' && (side === 'over' || side === 'under')) {
      const point = num(odd.bookOverUnder ?? odd.fairOverUnder)
      if (point == null) continue
      const outcome = { name: side === 'over' ? 'Over' : 'Under', price, point }
      if (entity === 'all') totals.push(outcome)
      else if (entity === 'home' || entity === 'away') {
        teamTotals.push({ ...outcome, description: entity === 'home' ? home : away })
      }
    }
  }

  const markets: ParlayMarket[] = []
  if (h2h.length) markets.push({ key: 'h2h', outcomes: h2h })
  if (spreads.length) markets.push({ key: 'spreads', outcomes: spreads })
  if (totals.length) markets.push({ key: 'totals', outcomes: totals })
  if (teamTotals.length) markets.push({ key: 'team_totals', outcomes: teamTotals })
  if (!markets.length) return null

  return {
    id: e.eventID,
    sport_key: e.leagueID ?? '',
    sport_title: e.leagueID ?? '',
    commence_time: e.status?.startsAt ?? '',
    home_team: home,
    away_team: away,
    bookmakers: [{ key: 'sgo-consensus', title: 'Consensus', markets }],
  }
}

/** Live/upcoming events with odds for one competition; [] when unconfigured/unavailable. */
export async function fetchSgoEvents(competition: string): Promise<ParlayOddsEvent[]> {
  const apiKey = process.env.SPORTS_GAME_ODDS_API_KEY?.trim().replace(/^['"]|['"]$/g, '')
  const leagueID = SGO_LEAGUES[competition]
  if (!apiKey || !leagueID) return []

  const cached = sgoCache.get(leagueID)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(
      `${SGO_BASE}/events?leagueID=${leagueID}&oddsAvailable=true&limit=25&apiKey=${apiKey}`,
      { cache: 'no-store', signal: controller.signal }
    )
    if (!res.ok) throw new Error(`SportsGameOdds request failed: ${res.status}`)
    const payload = (await res.json()) as { success?: boolean; data?: SgoEvent[]; error?: string }
    if (payload.success === false) throw new Error(payload.error ?? 'SportsGameOdds error')
    const events = (payload.data ?? []).map(mapEvent).filter((e): e is ParlayOddsEvent => e !== null)
    sgoCache.set(leagueID, { expiresAt: Date.now() + SGO_CACHE_TTL_MS, data: events })
    return events
  } catch (err) {
    console.error(`sportsgameodds error for ${leagueID}:`, err)
    return cached?.data ?? []
  } finally {
    clearTimeout(timeout)
  }
}
