import { CSSProperties, ReactNode } from 'react'
import { C, R, SF, T } from '@/lib/tokens'

type Variant = 'default' | 'lime' | 'warning' | 'danger' | 'muted'

const VARIANT_STYLES: Record<Variant, CSSProperties> = {
  default: { background: C.card,        border: `1px solid ${C.borderAccent}`, color: C.text },
  lime:    { background: C.limeDarker,  border: `1px solid ${C.limeOutline}`,  color: C.lime },
  warning: { background: C.warningDark, border: `1px solid ${C.warning}`,      color: C.warning },
  danger:  { background: C.redDark,     border: `1px solid ${C.red}`,          color: C.red },
  muted:   { background: C.surface2,    border: `1px solid ${C.border}`,       color: C.muted },
}

interface BadgeProps {
  variant?: Variant
  children: ReactNode
  dot?: boolean
  dotPulse?: boolean
  style?: CSSProperties
}

export default function Badge({
  variant = 'default',
  children,
  dot,
  dotPulse,
  style,
}: BadgeProps) {
  const dotColor = variant === 'lime' ? C.lime : variant === 'danger' ? C.red : C.muted

  return (
    <div
      style={{
        display:        'inline-flex',
        alignItems:     'center',
        gap:            5,
        padding:        '5px 9px',
        borderRadius:   R.base,
        fontFamily:     SF,
        fontWeight:     700,
        fontSize:       T.sm,
        letterSpacing:  T.trackingCaps,
        textTransform:  'uppercase',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace:     'nowrap',
        lineHeight:     '12px',
        ...VARIANT_STYLES[variant],
        ...style,
      }}
    >
      {dot && (
        <span
          className={dotPulse ? 'live-dot-animate' : undefined}
          style={{
            width:        7,
            height:       7,
            borderRadius: R.full,
            background:   dotColor,
            flexShrink:   0,
            display:      'block',
          }}
        />
      )}
      {children}
    </div>
  )
}
