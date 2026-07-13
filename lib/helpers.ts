import type { Leg, Match, Room, Slip } from '@/types'

export function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * The set of games a room tracks. Until extra games are persisted, this is
 * derived as [match] so single-game rooms behave identically. `match` is always
 * the anchor (games[0]).
 */
export function roomGames(room: Pick<Room, 'games' | 'match'>): Match[] {
  if (room.games && room.games.length > 0) return room.games
  return room.match ? [room.match] : []
}

/** Game state derived from `time`, mirroring getLiveText's thresholds. */
export function getGameStatus(match: Pick<Match, 'time'>): 'live' | 'final' | 'upcoming' {
  if (match.time < 0) return 'final'
  if (match.time <= 0) return 'upcoming'
  return 'live'
}

/** The anchor game for a room (games[0]). */
export function primaryMatch(room: Pick<Room, 'games' | 'match'>): Match {
  return roomGames(room)[0] ?? room.match
}

/** True when every game the room tracks has finished (time < 0 ⇒ FINAL). */
export function allGamesFinal(room: Pick<Room, 'games' | 'match'>): boolean {
  const games = roomGames(room)
  return games.length > 0 && games.every(g => g.time < 0)
}

/** True when any slip still has a leg that hasn't resolved. */
export function hasPendingLegs(slips: Pick<Slip, 'legs'>[]): boolean {
  return slips.some(s => s.legs.some(l => l.status === 'pending'))
}

/**
 * A session is ready to settle once nothing left can change the result: either
 * every game is final, or no parlay has a pending leg (all won or busted).
 */
export function isSettleReady(room: Pick<Room, 'games' | 'match'>, slips: Pick<Slip, 'legs'>[]): boolean {
  if (slips.length === 0) return false
  return allGamesFinal(room) || !hasPendingLegs(slips)
}

export function getOrCreateSession(): string {
  if (typeof window === 'undefined') return ''
  const key = 'banker_session'
  const existing = localStorage.getItem(key)
  if (existing) return existing
  const token = crypto.randomUUID()
  localStorage.setItem(key, token)
  return token
}

export function getStoredName(): string {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('banker_name') ?? ''
}

export function storeName(name: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('banker_name', name)
}

// ─── Odds conversion core ─────────────────────────────────────────────────────
// All three formats share the same implied probability — they're just different
// presentations of the same number.
//
//   American:   +300 → multiplier 4.0  |  -150 → multiplier 1.667
//   Decimal:    3.00 → multiplier 3.0  |  1.50 → multiplier 1.5
//   Fractional: 4/1  → multiplier 5.0  |  1/2  → multiplier 1.5

function oddsToMultiplier(odds: string): number {
  const normalized = odds.trim()
  if (!normalized || /^n\/a$/i.test(normalized)) return 1

  // Fractional — check before decimal to catch "5/2"
  const fractionalMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractionalMatch) {
    const num = Number.parseFloat(fractionalMatch[1])
    const den = Number.parseFloat(fractionalMatch[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den + 1
  }

  // American — signed or unsigned integer ≥ 100
  const americanSigned = normalized.match(/^([+-])(\d{2,6})$/)
  if (americanSigned) {
    const n = Number.parseInt(normalized, 10)
    if (Number.isFinite(n) && n !== 0) return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
  }
  if (/^\d{3,6}$/.test(normalized)) {
    const n = Number.parseInt(normalized, 10)
    if (n >= 100) return n / 100 + 1
  }

  // Decimal — total payout per unit staked, capped at 1001x (any higher is an OCR artifact)
  const decimal = Number.parseFloat(normalized)
  if (Number.isFinite(decimal) && decimal >= 1.01 && decimal <= 1001) return decimal

  return 1
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

function multiplierToAmerican(multiplier: number): string {
  if (multiplier <= 1) return '-10000'
  if (multiplier >= 2) return `+${Math.round((multiplier - 1) * 100)}`
  return `${Math.round(-100 / (multiplier - 1))}`
}

function multiplierToFractional(multiplier: number): string {
  if (multiplier <= 1) return '0/1'
  const profit = multiplier - 1
  const scale = 100
  const num = Math.round(profit * scale)
  const den = scale
  const g = gcd(num, den)
  return `${num / g}/${den / g}`
}

function multiplierToDecimal(multiplier: number): string {
  return multiplier.toFixed(2)
}

// ─── Public utilities ─────────────────────────────────────────────────────────

export type OddsDisplayFormat = 'american' | 'decimal' | 'fractional'

/**
 * Decimal multiplier for an odds string in any format (american '+140'/'-110',
 * fractional '4/6', decimal '2.50'), or null when the string carries no usable
 * price ('N/A', '', garbage). Same parser calcMultiplier uses, so anything this
 * accepts multiplies identically everywhere.
 */
export function parseOddsToDecimal(odds: string | undefined | null): number | null {
  if (!odds) return null
  const m = oddsToMultiplier(odds)
  return m > 1 ? m : null
}

/** Canonical american display for a decimal multiplier. */
export function toAmericanOdds(multiplier: number): string {
  return multiplierToAmerican(multiplier)
}

/** Convert any odds string to a different display format. */
export function convertOdds(odds: string, to: OddsDisplayFormat): string {
  const m = oddsToMultiplier(odds)
  if (to === 'american') return multiplierToAmerican(m)
  if (to === 'fractional') return multiplierToFractional(m)
  return multiplierToDecimal(m)
}

/** Implied probability as a percentage (0–100), before vig. */
export function impliedProbability(odds: string): number {
  const m = oddsToMultiplier(odds)
  if (m <= 1) return 100
  return Math.round((1 / m) * 1000) / 10
}

/** Total payout (stake + profit) for a given wager across all legs. */
export function calcPayout(wager: number, legs: Pick<Leg, 'odds'>[]): number {
  return wager * calcMultiplier(legs)
}

export function calcMultiplier(legs: Pick<Leg, 'odds'>[]): number {
  if (!legs.length) return 1
  return legs.reduce((acc, l) => acc * oddsToMultiplier(l.odds), 1)
}

export function formatMult(n: number): string {
  if (n >= 1_000_000) return `x${(n / 1_000_000).toFixed(1)}m`
  if (n >= 1_000) return `x${(n / 1_000).toFixed(1)}k`
  if (n >= 100) return `x${Math.round(n)}`
  return `x${n.toFixed(1)}`
}

export function calcStatus(legs: Pick<Leg, 'status'>[]): 'active' | 'won' | 'busted' {
  if (legs.some(l => l.status === 'miss')) return 'busted'
  if (legs.every(l => l.status === 'hit')) return 'won'
  return 'active'
}

/**
 * Which grading tier a pending leg is on, for the slip-card badge:
 * 'live'   — score-driven or live stat available (no badge shown)
 * 'final'  — tracked player prop whose stat hasn't appeared in the live feed;
 *            resolves when the game goes FINAL (settlement guarantee)
 * 'manual' — untrackable market; host confirms at settle
 */
export function legGradeTier(leg: Leg): 'live' | 'final' | 'manual' {
  if (leg.status !== 'pending') return 'live'
  if (leg.action === 'custom' || leg.keptUntracked || leg.tracking?.market === 'custom') return 'manual'
  if (leg.tracking && leg.tracking.current == null) return 'final'
  return 'live'
}
