'use client'

import { useState, useRef, useEffect } from 'react'
import { C, SF } from '@/lib/tokens'

export interface SelectOption {
  value: string
  label: string
}

interface SelectDropdownProps {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  disabled?: boolean
  style?: React.CSSProperties
  label?: string
}

export default function SelectDropdown({ value, onChange, options, disabled, style }: SelectDropdownProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  const selected = options.find(o => o.value === value && o.value !== '')
  const placeholder = options.find(o => o.value === '')
  const displayLabel = selected?.label ?? placeholder?.label ?? 'Select…'
  const isPlaceholder = !selected
  const visibleOptions = options.filter(o => o.value !== '')

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', keyHandler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', keyHandler)
    }
  }, [open])

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%', ...style }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => { if (!disabled) setOpen(o => !o) }}
        style={{
          width: '100%',
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: open ? '4px 4px 0 0' : 4,
          padding: '10px 34px 10px 12px',
          fontFamily: SF,
          fontSize: 14,
          color: isPlaceholder ? '#656464' : C.white,
          textAlign: 'left',
          cursor: disabled ? 'default' : 'pointer',
          opacity: disabled ? 0.55 : 1,
          position: 'relative',
          boxSizing: 'border-box',
          outline: 'none',
        }}
      >
        {displayLabel}
        <svg
          width="12" height="8" viewBox="0 0 12 8" fill="none"
          style={{
            position: 'absolute', right: 12, top: '50%',
            transform: `translateY(-50%) ${open ? 'rotate(180deg)' : 'rotate(0deg)'}`,
            pointerEvents: 'none',
            transition: 'transform 150ms',
          }}
        >
          <path d="M1 1.5L6 6.5L11 1.5" stroke="#c8c6c5" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0, right: 0,
            zIndex: 200,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderTop: 'none',
            borderRadius: '0 0 8px 8px',
            boxShadow: '0 8px 28px rgba(0,0,0,0.7)',
            maxHeight: 240,
            overflowY: 'auto',
            overflow: 'hidden',
          }}
        >
          {visibleOptions.map(opt => {
            const isSelected = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => { try { onChange(opt.value) } finally { setOpen(false) } }}
                style={{
                  width: '100%',
                  padding: '13px 14px',
                  background: isSelected ? C.limeDarker : 'transparent',
                  border: 'none',
                  borderBottom: `1px solid ${C.border}`,
                  fontFamily: SF,
                  fontSize: 14,
                  color: isSelected ? C.lime : C.white,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxSizing: 'border-box',
                }}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
                    <path d="M3 8L6.5 12L13 4" stroke={C.lime} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
