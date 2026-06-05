import { CSSProperties, ReactNode } from 'react'
import { C, SF, T } from '@/lib/tokens'

interface DividerProps {
  label?: ReactNode
  style?: CSSProperties
}

export default function Divider({ label, style }: DividerProps) {
  if (!label) {
    return (
      <div style={{ height: 1, background: C.border, ...style }} />
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, ...style }}>
      <div style={{ flex: 1, height: 1, background: C.border }} />
      <span style={{ fontFamily: SF, fontWeight: 700, fontSize: T.sm, letterSpacing: T.trackingCaps, textTransform: 'uppercase', color: C.muted }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: C.border }} />
    </div>
  )
}
