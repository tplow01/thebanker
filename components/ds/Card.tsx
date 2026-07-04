import { CSSProperties, ReactNode } from 'react'
import { C, R, S } from '@/lib/tokens'

type Elevation = 'base' | 'raised' | 'inset'

const ELEVATION_STYLES: Record<Elevation, CSSProperties> = {
  inset:  { background: C.card,     border: `1px solid ${C.border}` },
  base:   { background: C.surface,  border: `1px solid ${C.border}` },
  raised: { background: C.surface2, border: `1px solid ${C.border}` },
}

interface CardProps {
  elevation?: Elevation
  padding?: number | string
  children: ReactNode
  style?: CSSProperties
  onClick?: () => void
  className?: string
}

export default function Card({
  elevation = 'base',
  padding = S[16],
  children,
  style,
  onClick,
  className,
}: CardProps) {
  return (
    <div
      className={className}
      onClick={onClick}
      style={{
        borderRadius: R.base,
        padding,
        ...ELEVATION_STYLES[elevation],
        ...(onClick ? { cursor: 'pointer' } : {}),
        ...style,
      }}
    >
      {children}
    </div>
  )
}
