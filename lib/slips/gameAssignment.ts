import type { Leg, Match } from '@/types'

// Sentinel fixtureId for a leg that clearly belongs to a *different* game on a
// multi-game (cross-match) parlay but whose fixture we can't identify. It will
// never be present in the live poll set, so the leg stays pending forever
// rather than resolving against whichever game happens to be live. That is the
// whole point: better a permanently-pending leg than a leg that falsely ticks
// off because it borrowed an unrelated live game's result.
export const UNKNOWN_FIXTURE = '__unknown_game__'

// The subset of Match fields we need to identify a game from a slip matchup.
export type GameLike = Pick<
  Match,
  'fixtureId' | 'homeName' | 'homeCode' | 'awayName' | 'awayCode' | 'sport' | 'provider' | 'competition'
>

export interface Matchup {
  home: string
  away: string
}

function norm(s?: string | null): string {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function tokens(s?: string | null): string[] {
  return norm(s).split(' ').filter((t) => t.length >= 3)
}

// Does one slip-side string refer to one game side (its name or code)?
function sideMatches(slipSide: string, gameName?: string | null, gameCode?: string | null): boolean {
  const a = norm(slipSide)
  if (!a) return false
  const codeN = norm(gameCode)
  if (codeN && a === codeN) return true
  const gn = norm(gameName)
  if (gn && (a === gn || a.includes(gn) || gn.includes(a))) return true
  // Token overlap with a prefix allowance so "Czech Republic" ~ "Czechia".
  const at = tokens(slipSide)
  const gt = tokens(gameName)
  for (const x of at) {
    for (const y of gt) {
      if (x === y) return true
      if (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x))) return true
    }
  }
  return false
}

export function matchupMatchesGame(m: Matchup, game: GameLike): boolean {
  const direct =
    sideMatches(m.home, game.homeName, game.homeCode) &&
    sideMatches(m.away, game.awayName, game.awayCode)
  const swapped =
    sideMatches(m.home, game.awayName, game.awayCode) &&
    sideMatches(m.away, game.homeName, game.homeCode)
  return direct || swapped
}

// Pull "Team A vs Team B" out of a leg's display text, stopping the away side at
// the first market separator ("-", "–", ":").
export function parseMatchupFromText(text?: string | null): Matchup | null {
  if (!text) return null
  const m = text.match(/^\s*(.+?)\s+v(?:s)?\.?\s+(.+?)\s*(?:[-–—:]|$)/i)
  if (!m) return null
  const home = m[1].trim()
  const away = m[2].trim()
  if (!home || !away) return null
  return { home, away }
}

// A leg's matchup: prefer the team names the parser captured for it, fall back
// to parsing its display text.
export function legMatchup(leg: Leg): Matchup | null {
  const g = leg.game
  if (g?.homeTeam && g?.awayTeam) return { home: g.homeTeam, away: g.awayTeam }
  return parseMatchupFromText(leg.text)
}

function findGame(m: Matchup | null, games: GameLike[]): GameLike | null {
  if (!m) return null
  return games.find((g) => g.fixtureId && matchupMatchesGame(m, g)) ?? null
}

function contextFromGame(g: GameLike): Leg['game'] {
  return {
    sport: g.sport,
    provider: g.provider,
    competition: g.competition,
    homeCode: g.homeCode,
    awayCode: g.awayCode,
    homeTeam: g.homeName,
    awayTeam: g.awayName,
  }
}

export interface AssignResult {
  legs: Leg[]
  // Games actually referenced by the slip (so the room can start tracking them).
  referencedGames: GameLike[]
}

/**
 * Stamp every leg with the fixture of the game it belongs to.
 *
 * Single-game slip (one matchup or none detected): every leg gets the anchor
 * fixture — unchanged legacy behavior.
 *
 * Multi-game slip: each leg is matched to its own game by matchup. A leg whose
 * game can't be identified is stamped with UNKNOWN_FIXTURE so it stays pending
 * instead of borrowing the anchor (live) game's result.
 */
export function assignLegGames(
  legs: Leg[],
  availableGames: GameLike[],
  anchor: GameLike,
): AssignResult {
  const games = availableGames.filter((g) => g.fixtureId)
  const byFixture = new Map(games.map((g) => [String(g.fixtureId), g]))

  // Per-leg matchup + matched game (or an already-stamped fixture).
  const perLeg = legs.map((leg) => {
    const existing = leg.fixtureId && leg.fixtureId !== UNKNOWN_FIXTURE ? byFixture.get(String(leg.fixtureId)) : undefined
    const matchup = legMatchup(leg)
    const matched = existing ?? findGame(matchup, games)
    return { leg, matchup, matched }
  })

  // How many distinct games does the slip span? A named-but-unmatched matchup
  // still counts as its own game so an un-trackable second game flips us into
  // multi-game mode (and out of the anchor-everything default).
  const distinct = new Set<string>()
  for (const { matchup, matched } of perLeg) {
    if (matched?.fixtureId) distinct.add(String(matched.fixtureId))
    else if (matchup) distinct.add(`named:${norm(matchup.home)}|${norm(matchup.away)}`)
  }
  const multiGame = distinct.size > 1

  const referenced = new Map<string, GameLike>()
  const assigned = perLeg.map(({ leg, matched }) => {
    if (matched?.fixtureId) {
      referenced.set(String(matched.fixtureId), matched)
      return { ...leg, fixtureId: String(matched.fixtureId), game: contextFromGame(matched) }
    }
    if (!multiGame) {
      // Single-game slip → anchor everything, as before.
      const fixtureId = anchor.fixtureId ?? null
      if (anchor.fixtureId) referenced.set(String(anchor.fixtureId), anchor)
      return { ...leg, fixtureId, game: leg.game ?? contextFromGame(anchor) }
    }
    // Multi-game slip, unidentifiable game → keep it from ever auto-resolving.
    return {
      ...leg,
      fixtureId: UNKNOWN_FIXTURE,
      needsReview: true,
      reviewReason: leg.reviewReason ?? 'Could not match this leg to a tracked game.',
    }
  })

  return { legs: assigned, referencedGames: Array.from(referenced.values()) }
}
