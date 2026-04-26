import { CSSProperties } from 'react'
import { C, SF } from '@/lib/tokens'

interface LabelProps {
  children: React.ReactNode
  style?: CSSProperties
}

export default function Label({ children, style }: LabelProps) {
  return (
    <span
      style={{
        fontFamily: SF,
        fontWeight: 700,
        fontSize: 12,
        letterSpacing: '0.96px',
        textTransform: 'uppercase',
        color: C.mutedAlt,
        ...style,
      }}
    >
      {children}
    </span>
  )
}
