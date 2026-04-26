import { C, SF } from '@/lib/tokens'

interface BottomNavProps {
  onNav: (dest: 'home' | 'upload') => void
}

export default function BottomNav({ onNav }: BottomNavProps) {
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: C.bg,
        borderTop: `1px solid ${C.border}`,
        padding: '16px 24px',
        zIndex: 100,
      }}
    >
      <div style={{ display: 'flex', gap: 8, maxWidth: 430, margin: '0 auto' }}>
        <button
          onClick={() => onNav('home')}
          style={{
            flex: 1,
            height: 48,
            background: C.surface2,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            cursor: 'pointer',
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: '0.96px',
            color: C.text,
            textTransform: 'uppercase',
          }}
        >
          HOME
        </button>
        <button
          onClick={() => onNav('upload')}
          style={{
            flex: 1,
            height: 48,
            background: C.lime,
            border: 'none',
            borderRadius: 4,
            cursor: 'pointer',
            fontFamily: SF,
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: '0.96px',
            color: C.limeDark,
            textTransform: 'uppercase',
          }}
        >
          ADD SLIP
        </button>
      </div>
    </div>
  )
}
