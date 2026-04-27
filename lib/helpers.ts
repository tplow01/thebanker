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

function parseDecimalFromOdds(odds: string): number {
  const normalized = odds.trim()
  if (!normalized || /^n\/a$/i.test(normalized)) return 1

  // Fractional odds (e.g. 5/2 => 3.5 decimal)
  const fractionalMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractionalMatch) {
    const num = Number.parseFloat(fractionalMatch[1])
    const den = Number.parseFloat(fractionalMatch[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den + 1
  }

  // American odds (e.g. +150 / -120)
  if (/^[+-]\d{2,4}$/.test(normalized)) {
    const n = Number.parseInt(normalized, 10)
    if (Number.isFinite(n) && n !== 0) {
      return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
    }
  }

  // Decimal odds (e.g. 1.85)
  const decimal = Number.parseFloat(normalized)
  if (Number.isFinite(decimal)) {
    if (decimal >= 1.01) return decimal
    // Treat values between 0 and 1 as implied multiplier increments.
    if (decimal > 0) return decimal + 1
  }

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
