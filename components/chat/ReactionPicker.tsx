'use client'

import { C, CHAT_EMOJIS } from '@/lib/tokens'

interface ReactionPickerProps {
  onPick: (emoji: string) => void
  onDismiss: () => void
}

export default function ReactionPicker({ onPick, onDismiss }: ReactionPickerProps) {
  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 399 }}
        onPointerDown={onDismiss}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '100%',
          right: 0,
          marginBottom: 8,
          background: C.surface2,
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          padding: '8px 10px',
          display: 'flex',
          gap: 4,
          zIndex: 400,
          boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
        }}
      >
        {CHAT_EMOJIS.map(emoji => (
          <button
            key={emoji}
            type="button"
            aria-label={`React ${emoji}`}
            onPointerDown={e => { e.stopPropagation(); onPick(emoji) }}
            onMouseEnter={e => { e.currentTarget.style.background = C.card; e.currentTarget.style.transform = 'scale(1.15)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.transform = 'scale(1)' }}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 28, width: 44, height: 44, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, transition: 'transform 120ms cubic-bezier(0,0,0.3,1), background 120ms' }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </>
  )
}
