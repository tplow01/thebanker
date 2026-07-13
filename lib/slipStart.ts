import type { Game, Leg, Match } from '@/types'
import { legMatchup, matchupMatchesGame } from '@/lib/slips/gameAssignment'
import { SPORT_REGISTRY } from '@/lib/sports/registry'

// ─── Game ⇄ Match conversion (mirrors UploadBet's local converter) ────────────

export function gameToMatch(g: Game): Match {
  return {
    sport: g.sport,
    competition: g.competition,
    provider: g.provider,
    fixtureId: g.fixtureId,
    homeProviderId: g.homeProviderId,
    awayProviderId: g.awayProviderId,
    startDate: g.startDate,
    time: g.live ? 1 : 0,
    homeName: g.homeName,
    homeCode: g.homeCode,
    homeScore: g.homeScore,
    awayName: g.awayName,
    awayCode: g.awayCode,
    awayScore: g.awayScore,
    stats: g.stats,
    players: g.players,
    rosterStatus: g.rosterStatus,
    rosterError: g.rosterError,
  }
}

export function stampLegGame(leg: Leg, match: Match): Leg {
  const fixtureId = match.fixtureId ?? null
  return {
    ...leg,
    fixtureId,
    game: {
      sport: match.sport,
      provider: match.provider,
      competition: match.competition,
      homeCode: match.homeCode,
      awayCode: match.awayCode,
      homeTeam: match.homeName,
      awayTeam: match.awayName,
    },
    tracking: leg.tracking ? { ...leg.tracking, fixtureId } : leg.tracking,
  }
}

// ─── Cross-sport game loading ─────────────────────────────────────────────────
// The base /api/games payload carries soccer + NBA; registry sports (NFL, MLB…)
// load per-sport. Merge them so "ALL" genuinely means all.

export async function fetchAllGames(): Promise<Game[]> {
  const registryKeys = Object.keys(SPORT_REGISTRY)
  const [base, ...registry] = await Promise.all([
    fetch('/api/games').then(r => (r.ok ? (r.json() as Promise<Game[]>) : [])).catch(() => [] as Game[]),
    ...registryKeys.map(key =>
      fetch(`/api/games?sport=${key}`).then(r => (r.ok ? (r.json() as Promise<Game[]>) : [])).catch(() => [] as Game[])
    ),
  ])
  const seen = new Set<string>()
  const all: Game[] = []
  for (const g of [...base, ...registry.flat()]) {
    if (seen.has(g.id)) continue
    seen.add(g.id)
    all.push(g)
  }
  return all
}

// ─── Slip image encoding (same downscale rules as UploadBet) ─────────────────

export function encodeSlipImage(file: File): Promise<{ base64: string; mediaType: 'image/jpeg' }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const encode = (maxDim: number): string | null => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return null
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
      }
      let b64 = encode(1568)
      if (b64 && b64.length > 6_000_000) b64 = encode(1200)
      if (!b64) { reject(new Error('Canvas not available')); return }
      resolve({ base64: b64, mediaType: 'image/jpeg' })
    }
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Could not read image')) }
    img.src = objectUrl
  })
}

// ─── Detect which games a parsed slip references ──────────────────────────────

export interface DetectedGame {
  game: Game
  /** Indices into the parsed legs array that belong to this game. */
  legIdx: number[]
}

export interface SlipDetection {
  /** Keyed by game id, insertion-ordered. */
  matched: DetectedGame[]
  /** Leg indices whose game could not be identified. */
  unmatchedIdx: number[]
}

export function detectSlipGames(legs: Leg[], games: Game[]): SlipDetection {
  const matched = new Map<string, DetectedGame>()
  const unmatchedIdx: number[] = []
  legs.forEach((leg, i) => {
    const m = legMatchup(leg)
    const game = m ? games.find(g => g.fixtureId && matchupMatchesGame(m, g)) ?? null : null
    if (game) {
      const entry = matched.get(game.id)
      if (entry) entry.legIdx.push(i)
      else matched.set(game.id, { game, legIdx: [i] })
    } else {
      unmatchedIdx.push(i)
    }
  })
  return { matched: Array.from(matched.values()), unmatchedIdx }
}

// ─── Auto session name ────────────────────────────────────────────────────────

function dayLabel(g: Pick<Game, 'live' | 'startDate'>): string {
  if (g.live) return 'Today'
  if (!g.startDate) return 'Today'
  const d = new Date(g.startDate)
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (d.toDateString() === now.toDateString()) return 'Today'
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return d.toLocaleDateString(undefined, { weekday: 'short' })
}

function sportLabel(sport: string): string {
  const cfg = SPORT_REGISTRY[sport]
  if (cfg) return cfg.label
  if (sport === 'basketball') return 'NBA'
  return sport.charAt(0).toUpperCase() + sport.slice(1)
}

export function autoRoomName(games: Pick<Game, 'live' | 'startDate' | 'sport' | 'homeCode' | 'awayCode'>[]): string {
  if (games.length === 0) return 'New Session'
  const earliest = [...games].sort((a, b) =>
    new Date(a.startDate ?? 0).getTime() - new Date(b.startDate ?? 0).getTime()
  )[0]
  const day = dayLabel(earliest)
  if (games.length === 1) {
    const g = games[0]
    return `${g.homeCode} v ${g.awayCode} · ${day}`
  }
  const sports = new Set(games.map(g => g.sport))
  const prefix = sports.size === 1 ? `${sportLabel(games[0].sport)} ` : ''
  return `${prefix}${day} · ${games.length} games`
}
