'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import GamePicker from '@/components/screens/GamePicker'
import JoinCreate from '@/components/screens/JoinCreate'
import { createClient } from '@/lib/supabase/client'
import { getStoredName, storeName } from '@/lib/helpers'
import { C, SF } from '@/lib/tokens'
import type { Game } from '@/types'

type Screen = 'join' | 'pick-game'

export default function HomeClient() {
  const router = useRouter()
  const [screen, setScreen] = useState<Screen>('join')
  const [defaultName] = useState(() => getStoredName())
  const [token, setToken] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [creatingName, setCreatingName] = useState('You')

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session ?? (await supabase.auth.signInAnonymously()).data.session
      setToken(session?.access_token ?? null)
      setAuthReady(true)
    })
  }, [])

  const authedFetch = useCallback(
    (url: string, init: RequestInit = {}) => {
      if (!token) throw new Error('Not authenticated')
      return fetch(url, {
        ...init,
        headers: {
          ...(init.headers ?? {}),
          Authorization: `Bearer ${token}`,
        },
      })
    },
    [token]
  )

  const handleCreate = useCallback((name: string) => {
    const cleanedName = name.trim() || 'You'
    storeName(cleanedName)
    setCreatingName(cleanedName)
    setScreen('pick-game')
  }, [])

  const handleJoin = useCallback(async (code: string, name: string) => {
    const cleanedName = name.trim() || 'You'
    storeName(cleanedName)

    const response = await authedFetch('/api/rooms/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, name: cleanedName }),
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error ?? 'Room not found')
    }

    const payload = await response.json()
    router.push(`/room/${payload.room.code}`)
  }, [authedFetch, router])

  const handleGameSelect = useCallback(async (game: Game) => {
    const response = await authedFetch('/api/rooms/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game,
        name: creatingName,
        roomName: 'Squad Bets',
      }),
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      alert(`Could not create room: ${data.error ?? response.status}`)
      return
    }

    const payload = await response.json()
    router.push(`/room/${payload.room.code}`)
  }, [authedFetch, creatingName, router])

  if (!authReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: C.bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: C.mutedAlt,
          fontFamily: SF,
        }}
      >
        Connecting...
      </div>
    )
  }

  if (screen === 'pick-game') {
    return <GamePicker onSelect={handleGameSelect} onBack={() => setScreen('join')} />
  }

  return (
    <JoinCreate
      defaultName={defaultName}
      onCreate={handleCreate}
      onJoin={handleJoin}
    />
  )
}
