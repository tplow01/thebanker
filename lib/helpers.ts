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

export function calcMultiplier(legs: Pick<Leg, 'odds'>[]): number {
  if (!legs.length) return 1
  const toDecimal = (odds: string) => {
    const n = parseInt(odds)
    if (isNaN(n)) return 1.5
    return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
  }
  return legs.reduce((acc, l) => acc * toDecimal(l.odds), 1)
}

export function calcStatus(legs: Pick<Leg, 'status'>[]): 'active' | 'won' | 'busted' {
  if (legs.some(l => l.status === 'miss')) return 'busted'
  if (legs.every(l => l.status === 'hit')) return 'won'
  return 'active'
}
