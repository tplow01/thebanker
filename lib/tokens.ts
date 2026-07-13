// ─── Color tokens ────────────────────────────────────────────────────────────

export const C = {
  // Backgrounds
  bg:       '#131313',
  surface:  '#1e1e1e',
  surface2: '#2a2a2a',
  card:     '#0e0e0e',

  // Borders
  border:       '#2a2a2a',
  borderAccent: '#444933',

  // Accent — lime
  lime:        '#c3f400',
  limeDark:    '#556d00',
  limeDarker:  '#263500',
  limeOutline: '#8e9379',

  // Text
  white:    '#ffffff',
  text:     '#e5e2e1',
  muted:    '#c8c6c5',
  mutedAlt: '#d4c9ac',

  // Semantic
  red:         '#ffb4ab',
  redDark:     '#2a1515',
  warning:     '#f4d17a',
  warningDark: '#2b220e',
  successDark: '#0f1a00',
} as const

export type Color = typeof C[keyof typeof C]

// ─── Typography ───────────────────────────────────────────────────────────────

export const SF = "'Space Grotesk', sans-serif"

export const T = {
  // font sizes
  xs:   10,
  sm:   12,
  base: 14,
  md:   16,
  lg:   18,
  xl:   24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,

  // tracking (letter-spacing px → string)
  trackingTight:  '-0.96px',
  trackingNormal:  '0.4px',
  trackingWide:    '0.56px',
  trackingCaps:    '0.96px',

  // line heights
  none:   1,
  tight:  1.2,
  normal: '1.4',
  loose:  '1.6',
} as const

// ─── Spacing ──────────────────────────────────────────────────────────────────

export const S = {
  1:  4,
  2:  8,
  3:  12,
  4:  16,
  5:  20,
  6:  24,
  8:  32,
  10: 40,
  12: 48,
} as const

// ─── Radii ────────────────────────────────────────────────────────────────────

export const R = {
  none: 0,
  sm:   2,
  base: 4,
  full: 9999,
  sheet: 16, // platform bottom-sheet convention — the one sanctioned non-4px radius
} as const

// ─── Easing ───────────────────────────────────────────────────────────────────

export const E = {
  spring: 'cubic-bezier(0.22, 1, 0.36, 1)',
  pop:    'cubic-bezier(0, 0, 0.3, 1)',
  linear: 'linear',
} as const

// ─── Z-index ─────────────────────────────────────────────────────────────────

export const Z = {
  base:    0,
  raised:  10,
  overlay: 100,
  modal:   200,
  toast:   300,
} as const

// ─── Chat utilities ───────────────────────────────────────────────────────────

const CHAT_MEMBER_COLORS = [
  '#c3f400', '#ff8c00', '#6a9df0', '#e85d9a', '#50fa7b', '#f4d17a', '#bd93f9',
]

export function memberColor(memberId: string): string {
  const hash = memberId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return CHAT_MEMBER_COLORS[hash % CHAT_MEMBER_COLORS.length]
}

export const CHAT_EMOJIS = ['🔥', '💀', '🎉', '😭', '👀', '🤣'] as const
