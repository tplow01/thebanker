'use client'

import { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'
import { C, E, R, SF, T } from '@/lib/tokens'

type Variant = 'primary' | 'outline' | 'ghost' | 'danger'
type Size    = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
  style?: CSSProperties
  fullWidth?: boolean
}

const SIZE_STYLES: Record<Size, CSSProperties> = {
  sm: { padding: '8px 14px',  fontSize: T.xs,   letterSpacing: T.trackingCaps },
  md: { padding: '12px 20px', fontSize: T.sm,   letterSpacing: T.trackingCaps },
  lg: { padding: '16px 24px', fontSize: T.sm,   letterSpacing: T.trackingCaps },
}

function variantStyles(v: Variant, disabled: boolean): CSSProperties {
  if (disabled) return {
    background:   C.surface2,
    border:       `1px solid ${C.border}`,
    color:        C.mutedAlt,
    cursor:       'default',
    opacity:      0.6,
  }
  switch (v) {
    case 'primary': return {
      background: C.lime,
      border:     `1px solid ${C.lime}`,
      color:      C.limeDark,
      cursor:     'pointer',
    }
    case 'outline': return {
      background: 'transparent',
      border:     `1px solid ${C.limeOutline}`,
      color:      C.white,
      cursor:     'pointer',
    }
    case 'ghost': return {
      background: 'transparent',
      border:     `1px solid ${C.border}`,
      color:      C.muted,
      cursor:     'pointer',
    }
    case 'danger': return {
      background: C.redDark,
      border:     `1px solid ${C.red}`,
      color:      C.red,
      cursor:     'pointer',
    }
  }
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  style,
  fullWidth,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading

  return (
    <button
      disabled={isDisabled}
      {...rest}
      style={{
        display:        'inline-flex',
        alignItems:     'center',
        justifyContent: 'center',
        gap:            8,
        borderRadius:   R.base,
        fontFamily:     SF,
        fontWeight:     700,
        textTransform:  'uppercase',
        lineHeight:     1,
        width:          fullWidth ? '100%' : undefined,
        transition:     `background 150ms ${E.pop}, color 150ms ${E.pop}, opacity 150ms ${E.pop}`,
        ...SIZE_STYLES[size],
        ...variantStyles(variant, !!isDisabled),
        ...style,
      }}
    >
      {loading ? `${typeof children === 'string' ? children : 'LOADING'}...` : children}
    </button>
  )
}
