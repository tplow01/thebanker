'use client'

import { InputHTMLAttributes, CSSProperties, ReactNode } from 'react'
import { C, R, S, SF, T } from '@/lib/tokens'
import Text from './Text'

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label?: string
  error?: string
  hint?: string
  prefix?: ReactNode
  suffix?: ReactNode
  containerStyle?: CSSProperties
}

export default function Input({
  label,
  error,
  hint,
  prefix,
  suffix,
  containerStyle,
  style,
  ...rest
}: InputProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: S[8], ...containerStyle }}>
      {label && (
        <Text variant="label">{label}</Text>
      )}
      <div
        style={{
          display:      'flex',
          alignItems:   'center',
          gap:          S[8],
          background:   C.card,
          border:       `1px solid ${error ? C.red : C.border}`,
          borderRadius: R.base,
          padding:      `${S[12]}px ${S[16]}px`,
          transition:   'border-color 150ms ease',
        }}
      >
        {prefix && (
          <span style={{ fontFamily: SF, fontSize: T.base, color: C.mutedAlt, flexShrink: 0 }}>
            {prefix}
          </span>
        )}
        <input
          {...rest}
          style={{
            flex:       1,
            width:      '100%',
            background: 'transparent',
            border:     'none',
            outline:    'none',
            fontFamily: SF,
            fontWeight: 700,
            fontSize:   T.lg,
            color:      C.white,
            ...style,
          }}
        />
        {suffix && (
          <span style={{ fontFamily: SF, fontSize: T.base, color: C.mutedAlt, flexShrink: 0 }}>
            {suffix}
          </span>
        )}
      </div>
      {error && <Text variant="caption" color={C.red}>{error}</Text>}
      {hint && !error && <Text variant="caption">{hint}</Text>}
    </div>
  )
}
