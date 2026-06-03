'use client'

import { useEffect, useState } from 'react'
import { C, SF } from '@/lib/tokens'

const SEQ = ['B', '$', 'A', '$', 'N', '$', 'K', '$', 'E', '$', 'R', '$'] as const

export default function SettleLoader() {
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setIdx(i => (i + 1) % SEQ.length), 160)
    return () => clearInterval(t)
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: C.lime,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}
    >
      <span
        style={{
          fontFamily: SF,
          fontWeight: 700,
          fontSize: 'min(52vw, 52vh)',
          color: C.limeDarker,
          lineHeight: 1,
          userSelect: 'none',
        }}
      >
        {SEQ[idx]}
      </span>
    </div>
  )
}
