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

  // Accent — lime (the one signal)
  lime:        '#c3f400',
  limeDark:    '#556d00',
  limeDarker:  '#263500',
  limeOutline: '#8e9379',

  // Secondary accent — the ONE sanctioned second hue, for dual-series only
  // (e.g. the two team stat bars). Home stays lime; the opponent is accent2.
  accent2:     '#6a9df0',

  // Text
  white:       '#ffffff',
  text:        '#e5e2e1',
  muted:       '#c8c6c5',
  mutedAlt:    '#d4c9ac',
  placeholder: '#656464',

  // Semantic
  red:         '#ffb4ab',
  redBorder:   '#7a2a2a',
  redDark:     '#2a1515',
  warning:     '#f4d17a',
  warningBorder: '#8a6b1f',
  warningDark: '#2b220e',
  successDark: '#0f1a00',
} as const

export type Color = typeof C[keyof typeof C]

// ─── Typography ───────────────────────────────────────────────────────────────

export const SF = "'Space Grotesk', sans-serif"

export const T = {
  // font sizes — "Terminal, Expanded" scale. Every text element snaps to one
  // of these; each step has one job. Emoji glyphs and the session-code input
  // (44/48) are the sanctioned exceptions.
  micro: 10,   // tabular sublabels, timestamps, meta
  sm:    12,   // caps labels, chips, buttons        (alias: label)
  base:  14,   // captions, odds, helper             (alias: caption)
  md:    16,   // body, inputs, leg text             (alias: body)
  lg:    18,   // titles, names, section titles       (alias: title)
  stat:  20,   // payout / stat numbers
  xl:    24,   // headings, team codes, multipliers
  '2xl': 32,   // data hero
  '3xl': 40,   // display / live scores
  '4xl': 48,   // session-code input (exception)

  // back-compat alias — `xs` was the old name for the 10px micro step
  xs:   10,

  // tracking (letter-spacing px → string)
  trackingTight:  '-0.96px',
  trackingNormal:  '0.4px',
  trackingWide:    '0.56px',
  trackingCaps:    '0.8px',

  // line heights
  none:   1,
  tight:  1.2,
  normal: '1.4',
  loose:  '1.6',
} as const

// ─── Spacing ──────────────────────────────────────────────────────────────────

// The "Terminal, Expanded" 2px ladder. 2px steps carry the dense/tabular
// rhythm up to 16, then 4px steps to 24, then larger jumps. Keys are the px
// value so intent reads at the call site (S[6], S[10], S[14] are first-class).
export const S = {
  1:  1,   // hairline nudge (sub-grid)
  2:  2,
  4:  4,
  6:  6,
  8:  8,
  10: 10,
  12: 12,
  14: 14,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
  48: 48,
} as const

// ─── Radii ────────────────────────────────────────────────────────────────────

export const R = {
  none: 0,
  sm:   2,
  base: 4,
  full: 9999,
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

export const CHAT_EMOJIS = ['🔥', '💀', '🎉', '😬', '🤝'] as const
