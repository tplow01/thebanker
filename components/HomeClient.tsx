'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import GamePicker from '@/components/screens/GamePicker'
import JoinCreate from '@/components/screens/JoinCreate'
import NewSessionFork from '@/components/screens/NewSessionFork'
import SlipDetect, { type SlipCreatePayload } from '@/components/screens/SlipDetect'
import { createClient } from '@/lib/supabase/client'
import { getStoredName, storeName } from '@/lib/helpers'
import { C, SF } from '@/lib/tokens'
import type { Game } from '@/types'

type Screen = 'join' | 'new-session' | 'pick-game' | 'slip-detect'

export default function HomeClient({ initialCode }: { initialCode?: string }) {
  const router = useRouter()
  const [screen, setScreen] = useState<Screen>('join')
  const [defaultName] = useState(() => getStoredName())
  const [token, setToken] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [creatingName, setCreatingName] = useState('You')
  const [slipFile, setSlipFile] = useState<File | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(async ({ data }) => {
      const { data: anonData, error: anonError } = data.session
        ? { data: { session: data.session }, error: null }
        : await supabase.auth.signInAnonymously()
      if (anonError) setAuthError(anonError.message)
      const session = anonData.session
      setToken(session?.access_token ?? null)

      // Rejoin any active room the user is already a member of
      const leftRoomId = localStorage.getItem('banker_left_room')
      if (session?.user?.id) {
        const { data: membership } = await supabase
          .from('members')
          .select('room_id')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (membership?.room_id && membership.room_id !== leftRoomId) {
          const { data: room } = await supabase
            .from('rooms')
            .select('code, status')
            .eq('id', membership.room_id)
            .neq('status', 'settled')
            .maybeSingle()
          if (room) {
            router.replace(`/room/${room.code}`)
            return
          }
        }
      }
      localStorage.removeItem('banker_left_room')

      setAuthReady(true)
    }).catch(err => {
      setAuthError(err instanceof Error ? err.message : 'Auth failed')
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
    setScreen('new-session')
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

  const createRoom = useCallback(async (games: Game[], roomName: string): Promise<string | null> => {
    try {
      const response = await authedFetch('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          games,
          name: creatingName,
          roomName,
        }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        alert(`Could not create room: ${data.error ?? response.status}`)
        return null
      }

      const payload = await response.json()
      return payload.room.code as string
    } catch (err) {
      alert(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`)
      return null
    }
  }, [authedFetch, creatingName])

  const handleGamesSelect = useCallback(async (games: Game[], roomName: string) => {
    const code = await createRoom(games, roomName)
    if (code) router.push(`/room/${code}`)
  }, [createRoom, router])

  // Slip-first: create the room around the detected games, hand the parsed slip
  // to the room via sessionStorage so it auto-attaches as the host's slip.
  const handleSlipCreate = useCallback(async (payload: SlipCreatePayload) => {
    const code = await createRoom(payload.games, payload.roomName)
    if (!code) return
    try {
      sessionStorage.setItem(`banker_pending_slip_${code}`, JSON.stringify(payload.slip))
    } catch {
      // Storage full/unavailable — room still opens; host adds the slip manually.
    }
    router.push(`/room/${code}`)
  }, [createRoom, router])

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

  if (authError) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: C.bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div style={{ fontFamily: SF, color: '#ff4444', fontSize: 14, textAlign: 'center' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Auth Error</div>
          <div>{authError}</div>
        </div>
      </div>
    )
  }

  if (screen === 'new-session') {
    return (
      <NewSessionFork
        onSlipFile={file => { setSlipFile(file); setScreen('slip-detect') }}
        onManual={() => setScreen('pick-game')}
        onBack={() => setScreen('join')}
      />
    )
  }

  if (screen === 'slip-detect' && slipFile) {
    return (
      <SlipDetect
        file={slipFile}
        onBack={() => setScreen('new-session')}
        onManual={() => setScreen('pick-game')}
        onCreate={handleSlipCreate}
      />
    )
  }

  if (screen === 'pick-game') {
    return <GamePicker onSelect={handleGamesSelect} onBack={() => setScreen('new-session')} />
  }

  return (
    <JoinCreate
      defaultName={defaultName}
      initialCode={initialCode}
      onCreate={handleCreate}
      onJoin={handleJoin}
    />
  )
}
