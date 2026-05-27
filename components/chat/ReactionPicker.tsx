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
          left: 0,
          marginBottom: 6,
          background: C.surface2,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: '8px 12px',
          display: 'flex',
          gap: 12,
          zIndex: 400,
          boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        }}
      >
        {CHAT_EMOJIS.map(emoji => (
          <button
            key={emoji}
            type="button"
            onPointerDown={e => { e.stopPropagation(); onPick(emoji) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, padding: 2, lineHeight: 1 }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </>
  )
}
