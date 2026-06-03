const KEYS = {
  joinTooltip: 'banker_tooltip_join',
  uploadTooltip: 'banker_tooltip_upload',
  liveTooltip: 'banker_tooltip_live',
} as const

export type TooltipKey = keyof typeof KEYS

export function hasSeenTooltip(key: TooltipKey): boolean {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(KEYS[key]) === '1'
}

export function markTooltipSeen(key: TooltipKey): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(KEYS[key], '1')
}
