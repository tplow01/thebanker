import type { Leg } from '@/types'

export function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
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

// Converts any odds format to a decimal multiplier (total payout per $1 staked).
//
//   American:  -150 → bet $150 to win $100  → multiplier 1.667
//              +300 → win $300 on a $100 bet → multiplier 4.0
//   Decimal:   3.00 → $1 returns $3 total    → multiplier 3.0
//   Fractional: 4/1 → win $4 per $1 staked   → multiplier 5.0
//               1/2 → win $1 per $2 staked   → multiplier 1.5
function parseDecimalFromOdds(odds: string): number {
  const normalized = odds.trim()
  if (!normalized || /^n\/a$/i.test(normalized)) return 1

  // Fractional odds — must check before decimal parse to catch e.g. "5/2"
  const fractionalMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractionalMatch) {
    const num = Number.parseFloat(fractionalMatch[1])
    const den = Number.parseFloat(fractionalMatch[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den + 1
  }

  // American (moneyline) — signed or unsigned integer ≥ 100
  // Signed:   +300 → 300/100 + 1 = 4.0    |  -150 → 100/150 + 1 ≈ 1.667
  // Unsigned: 300  → treated as +300       |  unsigned negatives don't exist
  const americanSigned = normalized.match(/^([+-])(\d{2,6})$/)
  if (americanSigned) {
    const n = Number.parseInt(normalized, 10)
    if (Number.isFinite(n) && n !== 0) {
      return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
    }
  }
  // Bare positive integer ≥ 100 with no decimal point — treat as American positive
  if (/^\d{3,6}$/.test(normalized)) {
    const n = Number.parseInt(normalized, 10)
    if (n >= 100) return n / 100 + 1
  }

  // Decimal odds — total payout per unit staked, already a multiplier
  const decimal = Number.parseFloat(normalized)
  if (Number.isFinite(decimal) && decimal >= 1.01) return decimal

  return 1
}

export function calcMultiplier(legs: Pick<Leg, 'odds'>[]): number {
  if (!legs.length) return 1
  return legs.reduce((acc, l) => acc * parseDecimalFromOdds(l.odds), 1)
}

export function calcStatus(legs: Pick<Leg, 'status'>[]): 'active' | 'won' | 'busted' {
  if (legs.some(l => l.status === 'miss')) return 'busted'
  if (legs.every(l => l.status === 'hit')) return 'won'
  return 'active'
}
