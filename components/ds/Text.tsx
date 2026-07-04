import { CSSProperties, ElementType, ReactNode } from 'react'
import { C, SF, T } from '@/lib/tokens'

type Variant =
  | 'label'     // 12px caps, 0.96px tracking — field labels, stat headers
  | 'caption'   // 10px caps, 0.6px tracking — secondary labels
  | 'body'      // 14px, 0.56px — standard copy
  | 'bodyBold'  // 14px bold — emphasized copy
  | 'mono'      // 12px tabular — codes, numbers
  | 'heading'   // 32px bold caps — screen titles
  | 'display'   // 40px bold tight — live scores

const VARIANTS: Record<Variant, CSSProperties> = {
  label: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T.sm,
    letterSpacing: T.trackingCaps,
    textTransform: 'uppercase',
    color: C.mutedAlt,
    lineHeight: T.none,
  },
  caption: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T.xs,
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    color: C.mutedAlt,
    lineHeight: T.none,
  },
  body: {
    fontFamily: SF,
    fontWeight: 400,
    fontSize: T.base,
    letterSpacing: T.trackingWide,
    color: C.text,
    lineHeight: '16.8px',
  },
  bodyBold: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T.base,
    letterSpacing: T.trackingWide,
    color: C.white,
    lineHeight: '16.8px',
  },
  mono: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T.sm,
    letterSpacing: T.trackingNormal,
    fontVariantNumeric: 'tabular-nums',
    color: C.white,
  },
  heading: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T['2xl'],
    letterSpacing: T.trackingCaps,
    textTransform: 'uppercase',
    color: C.white,
    lineHeight: T.tight,
  },
  display: {
    fontFamily: SF,
    fontWeight: 700,
    fontSize: T['3xl'],
    letterSpacing: T.trackingTight,
    color: C.white,
    lineHeight: '44px',
    fontVariantNumeric: 'tabular-nums',
  },
}

interface TextProps {
  variant?: Variant
  as?: ElementType
  color?: string
  children: ReactNode
  style?: CSSProperties
  className?: string
}

export default function Text({
  variant = 'body',
  as: Tag = 'span',
  color,
  children,
  style,
  className,
}: TextProps) {
  return (
    <Tag
      className={className}
      style={{ ...VARIANTS[variant], ...(color ? { color } : {}), ...style }}
    >
      {children}
    </Tag>
  )
}
