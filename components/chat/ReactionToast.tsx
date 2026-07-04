'use client'

import { useEffect, useState } from 'react'
import { C, SF } from '@/lib/tokens'

interface ReactionToastProps {
  reactorName: string
  emoji: string
  onTap: () => void
  onDismiss: () => void
}

export default function ReactionToast({ reactorName, emoji, onTap, onDismiss }: ReactionToastProps) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 3500)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      onClick={() => { onTap(); onDismiss() }}
      onAnimationEnd={() => { if (leaving) onDismiss() }}
      style={{
        position: 'fixed',
        top: 'calc(80px + env(safe-area-inset-top, 0px))',
        left: 12,
        right: 12,
        background: C.card,
        border: `1px solid ${C.lime}`,
        borderRadius: 12,
        padding: '10px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        boxShadow: '0 4px 20px rgba(0,0,0,0.7)',
        cursor: 'pointer',
        zIndex: 300,
        animation: leaving
          ? 'toastOut 0.25s ease-in both'
          : 'toastIn 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both',
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 36,
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        {emoji}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: SF, fontSize: 12, fontWeight: 700, color: C.white, marginBottom: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {reactorName}
        </div>
        <div
          style={{
            fontFamily: SF,
            fontSize: 11,
            color: C.mutedAlt,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          reacted to your slip
        </div>
      </div>
    </div>
  )
}
