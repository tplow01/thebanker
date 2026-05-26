export const C = {
  bg: "#131313",
  surface: "#1e1e1e",
  surface2: "#2a2a2a",
  border: "#2a2a2a",
  borderAccent: "#444933",
  card: "#0e0e0e",
  lime: "#c3f400",
  limeDark: "#556d00",
  limeDarker: "#263500",
  limeOutline: "#8e9379",
  muted: "#c8c6c5",
  mutedAlt: "#d4c9ac",
  text: "#e5e2e1",
  red: "#ffb4ab",
  redDark: "#2a1515",
  successDark: "#0f1a00",
  warningDark: "#2b220e",
  warning: "#f4d17a",
  white: "#ffffff",
} as const

export const SF = "'Space Grotesk', sans-serif"

const CHAT_MEMBER_COLORS = [
  '#c3f400', '#ff8c00', '#6a9df0', '#e85d9a', '#50fa7b', '#f4d17a', '#bd93f9',
]

export function memberColor(memberId: string): string {
  const hash = memberId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return CHAT_MEMBER_COLORS[hash % CHAT_MEMBER_COLORS.length]
}

export const CHAT_EMOJIS = ['🔥', '💀', '🎉', '😭', '👀', '🤣'] as const
