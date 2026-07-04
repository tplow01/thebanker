'use client'
import { useEffect, useState } from 'react'
import { C, SF, CHAT_EMOJIS } from '@/lib/tokens'

interface LegResolvedPromptProps {
  legText: string
  status: 'hit' | 'miss'
  ownerName: string
  isMe: boolean
  onReact: (emoji: string) => void
  onDismiss: () => void
}

export default function LegResolvedPrompt({
  legText,
  status,
  ownerName,
  isMe,
  onReact,
  onDismiss,
}: LegResolvedPromptProps) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 6000)
    return () => clearTimeout(t)
  }, [])

  const accentColor = status === 'hit' ? C.lime : C.red
  const badgeBg = status === 'hit' ? C.limeDarker : C.redDark
  const badgeText = status === 'hit' ? '✓ HIT' : '✗ MISS'

  return (
    <div
      onAnimationEnd={() => { if (leaving) onDismiss() }}
      style={{
        position: 'fixed',
        top: 'calc(60px + env(safe-area-inset-top, 0px))',
        left: 12,
        right: 12,
        zIndex: 200,
        background: C.card,
        border: `1px solid ${accentColor}`,
        borderRadius: 12,
        padding: '12px 14px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.7)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        animation: leaving
          ? 'toastOut 0.25s ease-in both'
          : 'toastIn 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both',
      }}
    >
      {/* Row 1: badge + leg text + attribution */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span
            style={{
              fontFamily: SF,
              fontSize: 8,
              fontWeight: 700,
              textTransform: 'uppercase',
              color: accentColor,
              background: badgeBg,
              borderRadius: 4,
              padding: '2px 5px',
              flexShrink: 0,
              letterSpacing: '0.5px',
            }}
          >
            {badgeText}
          </span>
          <span
            style={{
              fontFamily: SF,
              fontSize: 13,
              fontWeight: 600,
              color: C.white,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
              minWidth: 0,
            }}
          >
            {legText}
          </span>
        </div>
        <div
          style={{
            fontFamily: SF,
            fontSize: 11,
            color: C.mutedAlt,
          }}
        >
          on {ownerName}&apos;s slip
        </div>
      </div>

      {/* Row 2: emoji strip (only for other people's slips) */}
      {!isMe && (
        <div style={{ display: 'flex', gap: 6 }}>
          {CHAT_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => { onReact(emoji) }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                fontSize: 16,
                background: 'transparent',
                border: `1px solid ${C.border}`,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
