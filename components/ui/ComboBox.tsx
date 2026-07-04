'use client'

import { useState, useRef, useEffect } from 'react'
import { C, SF } from '@/lib/tokens'
import type { SelectOption } from './SelectDropdown'

interface ComboBoxProps {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  hint?: string
  disabled?: boolean
}

export default function ComboBox({ value, onChange, options, placeholder, hint, disabled }: ComboBoxProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  const selected = options.find(o => o.value === value)
  const inputDisplay = open ? query : (selected?.label ?? '')

  const filtered = query.trim()
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()))
    : options

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', keyHandler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', keyHandler)
    }
  }, [open])

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <input
        type="text"
        value={inputDisplay}
        onChange={e => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder={placeholder ?? 'Search…'}
        disabled={disabled}
        autoComplete="off"
        style={{
          width: '100%',
          background: C.card,
          border: `1px solid ${open ? C.lime : C.border}`,
          borderRadius: open ? '4px 4px 0 0' : 4,
          padding: '10px 12px',
          fontFamily: SF,
          fontSize: 16,
          color: C.white,
          outline: 'none',
          boxSizing: 'border-box',
          opacity: disabled ? 0.55 : 1,
          cursor: disabled ? 'default' : 'text',
          transition: 'border-color 120ms',
        }}
      />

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
            overflow: 'hidden',
          }}
        >
          {hint && (
            <div style={{ padding: '6px 12px', fontSize: 11, color: C.placeholder, borderBottom: `1px solid ${C.border}`, fontFamily: SF }}>
              {hint}
            </div>
          )}
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '13px 14px', fontSize: 14, color: C.placeholder, fontFamily: SF }}>No players found</div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value
                const isLast = idx === filtered.length - 1
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => { try { onChange(opt.value) } finally { setOpen(false); setQuery('') } }}
                    style={{
                      width: '100%',
                      padding: '13px 14px',
                      background: isSelected ? C.limeDarker : 'transparent',
                      border: 'none',
                      borderBottom: isLast ? 'none' : `1px solid ${C.border}`,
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
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
