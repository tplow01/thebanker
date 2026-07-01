'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Pregame from '@/components/screens/Pregame'
import RoomHome from '@/components/screens/RoomHome'
import RoomSettle from '@/components/screens/RoomSettle'
import SettleLoader from '@/components/screens/SettleLoader'
import UploadBet from '@/components/screens/UploadBet'
import PredictBuilder from '@/components/screens/PredictBuilder'
import { C, SF } from '@/lib/tokens'
import ChatToast from '@/components/chat/ChatToast'
import type { Room, Member, Slip, Leg, Match, Message, MessageReaction, SlipReaction, Moment, MomentReaction } from '@/types'
import type { PlayerMatchStats } from '@/lib/sportmonks'
import { resolveTrackedLegs, type GameLive } from '@/lib/legTracking'
import { roomGames, isSettleReady, getGameStatus } from '@/lib/helpers'
import { deriveMoments, type MomentInput } from '@/lib/moments'

type LiveStatsPayload = {
  matchPatch?: Partial<Match> | null
  roster?: { players?: Match['players']; rosterStatus?: Match['rosterStatus']; rosterError?: string | null } | null
  players?: PlayerMatchStats[]
}

interface RoomClientProps {
  initialRoom: Room
  initialMembers: Member[]
  initialSlips: Slip[]
}

function hasValidMatch(room: Room): boolean {
  const match = (room as Partial<Room>).match
  return Boolean(
    match &&
    typeof match.time === 'number' &&
    typeof match.homeName === 'string' &&
    typeof match.awayName === 'string' &&
    Array.isArray(match.stats)
  )
}

function MissingMatchScreen({ onGoHome }: { onGoHome: () => void }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: C.bg,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      <h1 style={{ fontFamily: SF, fontSize: 28, color: C.white, margin: 0 }}>
        Match data missing
      </h1>
      <p style={{ fontFamily: SF, fontSize: 14, lineHeight: 1.5, color: C.mutedAlt, margin: 0 }}>
        This room was created before the current match format was saved correctly. Create a new room from the game picker
        so player rosters and bet tracking can attach to the selected match.
      </p>
      <button
        type="button"
        onClick={onGoHome}
        style={{
          padding: '14px 16px',
          background: C.lime,
          border: 'none',
          borderRadius: 4,
          cursor: 'pointer',
          fontFamily: SF,
          fontWeight: 700,
          color: C.limeDark,
          textTransform: 'uppercase',
          letterSpacing: '0.96px',
        }}
      >
        Create new room
      </button>
    </div>
  )
}

export default function RoomClient({ initialRoom, initialMembers, initialSlips }: RoomClientProps) {
  const router = useRouter()
  const params = useParams()
  const urlCode = (params?.code as string | undefined) ?? initialRoom.code
  const [room, setRoom] = useState<Room>({ ...initialRoom, code: urlCode })
  const [members, setMembers] = useState<Member[]>(initialMembers)
  const [slips, setSlips] = useState<Slip[]>(initialSlips)
  const [view, setView] = useState<'room' | 'upload' | 'predict'>('room')
  const [myUserId, setMyUserId] = useState('')
  const [starting, setStarting] = useState(false)
  const [settling, setSettling] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const messagesRef = useRef<Message[]>([])
  useEffect(() => { messagesRef.current = messages }, [messages])
  const [reactions, setReactions] = useState<MessageReaction[]>([])
  const [slipReactions, setSlipReactions] = useState<SlipReaction[]>([])
  const [moments, setMoments] = useState<Moment[]>([])
  const [momentReactions, setMomentReactions] = useState<MomentReaction[]>([])
  // Last snapshot fed to deriveMoments, so each poll diffs against the previous one.
  const momentPrevRef = useRef<MomentInput | null>(null)
  const [settleReady, setSettleReady] = useState(false)
  const [showStartLoader, setShowStartLoader] = useState(false)
  const [livePlayerStats, setLivePlayerStats] = useState<PlayerMatchStats[]>([])
  const prevStatusRef = useRef(initialRoom.status)
  const [chatOpen, setChatOpen] = useState(false)
  const [lastReadAt, setLastReadAt] = useState<Date>(new Date(0))
  const [toastMessage, setToastMessage] = useState<{ id: string; senderName: string; content: string } | null>(null)
  const chatOpenRef = useRef(chatOpen)
  useEffect(() => { chatOpenRef.current = chatOpen }, [chatOpen])

  // Keep a stable ref to current slips/members so the polling closure is always fresh
  const slipsRef = useRef(slips)
  const membersRef = useRef(members)
  useEffect(() => { slipsRef.current = slips }, [slips])
  useEffect(() => { membersRef.current = members }, [members])
  const myUserIdRef = useRef(myUserId)
  useEffect(() => { myUserIdRef.current = myUserId }, [myUserId])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setMyUserId(data.user.id)
    })
  }, [])

  // One full BANKER pass: 12 letters × 160ms = 1920ms
  const BANKER_DURATION = 1920

  useEffect(() => {
    if (room.status !== 'settled') return
    const t = setTimeout(() => setSettleReady(true), BANKER_DURATION)
    return () => clearTimeout(t)
  }, [room.status])

  useEffect(() => {
    const prev = prevStatusRef.current
    prevStatusRef.current = room.status
    if (prev === 'pregame' && room.status === 'live') {
      setShowStartLoader(true)
      const t = setTimeout(() => setShowStartLoader(false), BANKER_DURATION)
      return () => clearTimeout(t)
    }
  }, [room.status])

  const myMemberId = useMemo(
    () => members.find(m => m.user_id === myUserId)?.id ?? '',
    [myUserId, members]
  )
  const lastReadStorageKey = useMemo(() => `lastRead:${room.id}:${myMemberId}`, [room.id, myMemberId])

  // Load persisted lastReadAt once memberId is known
  useEffect(() => {
    if (!myMemberId) return
    const stored = typeof window !== 'undefined' ? localStorage.getItem(lastReadStorageKey) : null
    setLastReadAt(stored ? new Date(stored) : new Date(0))
  }, [myMemberId, lastReadStorageKey])

  // Mark as read as soon as chat opens — use latest server timestamp to avoid client/server clock skew
  useEffect(() => {
    if (!myMemberId || !chatOpen) return
    const msgs = messagesRef.current
    const latest = msgs.reduce<string | null>((max, m) => (!max || m.created_at > max ? m.created_at : max), null)
    const readTime = latest ? new Date(new Date(latest).getTime() + 1) : new Date()
    setLastReadAt(readTime)
    localStorage.setItem(lastReadStorageKey, readTime.toISOString())
  }, [chatOpen, myMemberId, lastReadStorageKey])

  const chatUnreadCount = useMemo(() => {
    if (!myMemberId) return 0
    return messages.filter(m =>
      m.sender_member_id !== myMemberId && (
        m.recipient_member_id === null || m.recipient_member_id === myMemberId
      ) && new Date(m.created_at) > lastReadAt
    ).length
  }, [messages, myMemberId, lastReadAt])

  useEffect(() => {
    if (!myMemberId) return
    const supabase = createClient()

    supabase
      .from('messages')
      .select('*')
      .eq('room_id', room.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setMessages(data as Message[]) })

    supabase
      .from('messages')
      .select('id')
      .eq('room_id', room.id)
      .then(({ data }) => {
        if (!data || data.length === 0) return
        const ids = data.map(m => m.id)
        supabase
          .from('message_reactions')
          .select('*')
          .in('message_id', ids)
          .then(({ data: rData }) => { if (rData) setReactions(rData as MessageReaction[]) })
      })

    supabase
      .from('slip_reactions')
      .select('*')
      .eq('room_id', room.id)
      .then(({ data }) => { if (data) setSlipReactions(data as SlipReaction[]) })

    supabase
      .from('moments')
      .select('*')
      .eq('room_id', room.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setMoments(data as Moment[]) })

    supabase
      .from('moment_reactions')
      .select('*')
      .eq('room_id', room.id)
      .then(({ data }) => { if (data) setMomentReactions(data as MomentReaction[]) })
  }, [myMemberId, room.id])

  // Refetch live state — called on reconnect and tab visibility restore to catch
  // any events missed while the channel was disconnected.
  const refetchLiveState = useCallback(() => {
    const supabase = createClient()
    supabase.from('members').select('*').eq('room_id', room.id).order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setMembers(data as Member[]) })
    supabase.from('slips').select('*').eq('room_id', room.id)
      .then(({ data }) => { if (data) setSlips(data as Slip[]) })
    supabase.from('slip_reactions').select('*').eq('room_id', room.id)
      .then(({ data }) => { if (data) setSlipReactions(data as SlipReaction[]) })
    supabase.from('messages').select('*').eq('room_id', room.id).order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setMessages(data as Message[]) })
    supabase.from('moments').select('*').eq('room_id', room.id).order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setMoments(data as Moment[]) })
    supabase.from('moment_reactions').select('*').eq('room_id', room.id)
      .then(({ data }) => { if (data) setMomentReactions(data as MomentReaction[]) })
  }, [room.id])

  // Re-fetch when the user returns to the tab/app after being away
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') refetchLiveState() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refetchLiveState])

  // Realtime subscriptions — reconnect on token expiry / channel error
  const [realtimeKey, setRealtimeKey] = useState(0)
  // Serialize reconnect attempts: without this, concurrent refreshSession() calls
  // steal each other's auth lock ("Lock ... was released because another request
  // stole it") and a dead connection spams CHANNEL_ERROR in a tight loop.
  const reconnectingRef = useRef(false)
  const reconnectAttemptsRef = useRef(0)

  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel(`room:${room.id}-${realtimeKey}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
        payload => {
          if (payload.eventType === 'UPDATE') {
            setRoom(prev => {
              const next = payload.new as Partial<Room>
              return {
                ...prev,
                ...next,
                code: urlCode,
                name: (next.name as string | undefined) ?? prev.name,
                match: next.match ?? prev.match,
                games: next.games ?? prev.games,
              }
            })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'members', filter: `room_id=eq.${room.id}` },
        payload => {
          setMembers(prev => {
            if (prev.find(m => m.id === (payload.new as Member).id)) return prev
            return [...prev, payload.new as Member]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'slips', filter: `room_id=eq.${room.id}` },
        payload => {
          if (payload.eventType === 'INSERT') {
            setSlips(prev => {
              if (prev.find(s => s.id === (payload.new as Slip).id)) return prev
              return [...prev, payload.new as Slip]
            })
          } else if (payload.eventType === 'UPDATE') {
            setSlips(prev => prev.map(s => s.id === (payload.new as Slip).id ? payload.new as Slip : s))
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
        payload => {
          const msg = payload.new as Message
          setMessages(prev => {
            if (prev.find(m => m.id === msg.id)) return prev
            return [...prev, msg]
          })
          if (!chatOpenRef.current && !msg.is_activity) {
            const myMemberEntry = membersRef.current.find(m => m.user_id === myUserIdRef.current)
            const isForMe = msg.recipient_member_id === null || msg.recipient_member_id === myMemberEntry?.id
            if (myMemberEntry && myMemberEntry.id !== msg.sender_member_id && isForMe) {
              const sender = membersRef.current.find(m => m.id === msg.sender_member_id)
              if (sender) {
                setToastMessage({ id: msg.id, senderName: sender.name, content: msg.content })
              }
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'message_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setReactions(prev => {
            if (prev.find(r => r.id === (payload.new as MessageReaction).id)) return prev
            return [...prev, payload.new as MessageReaction]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'message_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setReactions(prev => prev.filter(r => r.id !== (payload.old as { id: string }).id))
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'slip_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setSlipReactions(prev => {
            if (prev.find(r => r.id === (payload.new as SlipReaction).id)) return prev
            return [...prev, payload.new as SlipReaction]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'slip_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setSlipReactions(prev => prev.filter(r => r.id !== (payload.old as { id: string }).id))
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'moments', filter: `room_id=eq.${room.id}` },
        payload => {
          setMoments(prev => {
            if (prev.find(m => m.id === (payload.new as Moment).id)) return prev
            return [payload.new as Moment, ...prev]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'moment_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setMomentReactions(prev => {
            if (prev.find(r => r.id === (payload.new as MomentReaction).id)) return prev
            return [...prev, payload.new as MomentReaction]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'moment_reactions', filter: `room_id=eq.${room.id}` },
        payload => {
          setMomentReactions(prev => prev.filter(r => r.id !== (payload.old as { id: string }).id))
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          reconnectAttemptsRef.current = 0
          return
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          // Already handling a reconnect — don't pile on more refreshSession()
          // calls (that's what steals the auth lock and spams the console).
          if (reconnectingRef.current) return
          reconnectingRef.current = true
          const attempt = (reconnectAttemptsRef.current += 1)
          console.warn('[realtime] channel error, reconnecting…', status, err ?? '', `(attempt ${attempt})`)
          refetchLiveState()
          // The anonymous JWT expires after ~1h. On a long live game the
          // background tab stops auto-refreshing it, so the channel dies with
          // "InvalidJWTToken: Token has expired". Refresh the session and hand
          // Realtime the fresh token BEFORE resubscribing — otherwise we loop
          // forever reconnecting with the same dead token. Back off (capped at
          // 30s) so a genuinely-offline tab doesn't hammer the endpoint.
          const delay = Math.min(30000, 2000 * 2 ** (attempt - 1))
          setTimeout(() => {
            void (async () => {
              try {
                const { data } = await supabase.auth.refreshSession()
                const fresh = data.session?.access_token
                if (fresh) await supabase.realtime.setAuth(fresh)
              } catch (e) {
                console.warn('[realtime] token refresh failed:', e)
              }
              reconnectingRef.current = false
              setRealtimeKey(k => k + 1)
            })()
          }, delay)
        }
      })

    return () => { supabase.removeChannel(channel) }
  }, [room.id, refetchLiveState, realtimeKey])

  // Keep Realtime authed across token refreshes. The anonymous JWT rotates
  // roughly hourly; when it does, push the new token to Realtime and resubscribe
  // so a long live game (e.g. a 2.5h NBA game) never drops sync mid-match.
  useEffect(() => {
    const supabase = createClient()
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        if (session?.access_token) void supabase.realtime.setAuth(session.access_token)
        setRealtimeKey(k => k + 1)
      }
    })
    return () => { sub.subscription.unsubscribe() }
  }, [])

  // Poll lineups in pregame until players are confirmed — lineups drop ~1h before KO.
  // Re-runs when any game's roster readiness changes (so confirmed games drop out).
  const pregameGamesKey = roomGames(room)
    .map(g => `${g.fixtureId ?? ''}:${g.rosterStatus ?? ''}:${g.rosterError ? 'e' : 'r'}`)
    .join(',')

  useEffect(() => {
    if (room.status !== 'pregame') return
    // Games still needing a confirmed lineup (skip basketball — rosters arrive live).
    const games = roomGames(room).filter(g =>
      g.fixtureId &&
      g.sport !== 'basketball' &&
      !(g.rosterStatus === 'ready' && !g.rosterError)
    )
    if (games.length === 0) return

    let cancelled = false
    const pollLineups = async () => {
      const results = await Promise.all(games.map(async (m) => {
        const params = new URLSearchParams({
          homeName: m.homeName, homeCode: m.homeCode, awayName: m.awayName, awayCode: m.awayCode,
        })
        const lineupUrl = m.provider === 'espn'
          ? `/api/live-stats/world-cup/${encodeURIComponent(m.fixtureId ?? '')}`
          : `/api/live-stats/fixture/${encodeURIComponent(m.fixtureId ?? '')}?${params.toString()}`
        try {
          const res = await fetch(lineupUrl)
          if (!res.ok) return null
          const payload = (await res.json()) as LiveStatsPayload
          return payload.roster?.rosterStatus === 'ready'
            ? { fx: String(m.fixtureId), roster: payload.roster }
            : null
        } catch {
          return null
        }
      }))
      if (cancelled) return
      const ready = results.filter((r): r is { fx: string; roster: NonNullable<LiveStatsPayload['roster']> } => r != null)
      if (ready.length === 0) return
      const byFx = new Map(ready.map(r => [r.fx, r.roster]))
      setRoom(prev => {
        const nextGames = roomGames(prev).map(g => {
          const roster = byFx.get(String(g.fixtureId ?? ''))
          if (!roster) return g
          return { ...g, players: roster.players ?? g.players, rosterStatus: 'ready' as const, rosterError: null }
        })
        return { ...prev, games: nextGames, match: nextGames[0] ?? prev.match }
      })
    }

    void pollLineups()
    const timer = window.setInterval(() => { void pollLineups() }, 90000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [room.status, pregameGamesKey])

  // Re-run the live poll only when the SET of tracked games changes (not on every
  // score update), so adding a game restarts the fan-out but ticks don't churn.
  const liveGamesKey = roomGames(room).map(g => String(g.fixtureId ?? '')).join(',')

  useEffect(() => {
    if (room.status !== 'live') return
    const games = roomGames(room).filter(g => g.fixtureId)
    if (games.length === 0) return

    let cancelled = false

    // Fetch one game's live stats, routed to its provider's endpoint.
    const pollGame = async (m: Match): Promise<LiveStatsPayload | null> => {
      const params = new URLSearchParams({
        homeName: m.homeName,
        homeCode: m.homeCode,
        awayName: m.awayName,
        awayCode: m.awayCode,
      })
      if (m.homeProviderId != null) params.set('homeProviderId', String(m.homeProviderId))
      if (m.awayProviderId != null) params.set('awayProviderId', String(m.awayProviderId))
      const isBasketball = m.sport === 'basketball'
      const isEspnSoccer = m.provider === 'espn'
      const statsUrl = isBasketball
        ? `/api/live-stats/nba/${encodeURIComponent(m.fixtureId ?? '')}`
        : isEspnSoccer
          ? `/api/live-stats/world-cup/${encodeURIComponent(m.fixtureId ?? '')}`
          : `/api/live-stats/fixture/${encodeURIComponent(m.fixtureId ?? '')}?${params.toString()}`
      const res = await fetch(statsUrl)
      if (!res.ok) return null
      return (await res.json()) as LiveStatsPayload
    }

    const pollLiveFixture = async () => {
      try {
        // Poll every tracked game in parallel.
        const results = await Promise.all(
          games.map(async (m) => ({ fx: String(m.fixtureId), payload: await pollGame(m).catch(() => null) }))
        )
        if (cancelled) return
        const byFx = new Map(results.map((r) => [r.fx, r.payload]))

        // Merge each game's patch into its slot; match stays the anchor (games[0]).
        setRoom(prev => {
          const nextGames = roomGames(prev).map(g => {
            const p = byFx.get(String(g.fixtureId ?? ''))
            if (!p?.matchPatch) return g
            return {
              ...g,
              ...p.matchPatch,
              players: p.roster?.players ?? g.players,
              rosterStatus: p.roster?.rosterStatus ?? g.rosterStatus,
              rosterError: p.roster?.rosterError ?? g.rosterError,
            }
          })
          return { ...prev, games: nextGames, match: nextGames[0] ?? prev.match }
        })

        // Per-game resolution data + a union of live players for the stats panel.
        const gamesByFixture = new Map<string, GameLive>()
        const allPlayers: PlayerMatchStats[] = []
        for (const m of games) {
          const fx = String(m.fixtureId)
          const p = byFx.get(fx)
          if (!p) continue
          const players = p.players ?? []
          allPlayers.push(...players)
          gamesByFixture.set(fx, {
            players,
            isFinal: p.matchPatch?.time === -1,
            match: {
              homeScore: p.matchPatch?.homeScore ?? m.homeScore,
              awayScore: p.matchPatch?.awayScore ?? m.awayScore,
              halfTimeHomeScore: p.matchPatch?.halfTimeHomeScore ?? m.halfTimeHomeScore,
              halfTimeAwayScore: p.matchPatch?.halfTimeAwayScore ?? m.halfTimeAwayScore,
              firstScoringSide: p.matchPatch?.firstScoringSide ?? m.firstScoringSide,
              stats: p.matchPatch?.stats ?? m.stats,
            },
          })
        }
        if (allPlayers.length > 0) setLivePlayerStats(allPlayers)

        // Resolve every slip's legs against their own games.
        const currentSlips = slipsRef.current
        const anchorFx = String(games[0].fixtureId ?? '')
        const changedSlips = currentSlips
          .map(slip => {
            const { legs: resolvedLegs, changed } = resolveTrackedLegs(slip.legs, gamesByFixture, anchorFx)
            return { slip, resolvedLegs, changed }
          })
          .filter(r => r.changed)
        const supabase = createClient()
        if (changedSlips.length > 0) {
          await Promise.all(
            changedSlips.map(({ slip, resolvedLegs }) =>
              supabase
                .from('slips')
                .update({ legs: resolvedLegs, updated_at: new Date().toISOString() })
                .eq('id', slip.id)
            )
          )
        }

        // ── Live Moments: derive feed events from this poll's transition and
        // upsert them. The deterministic dedupe_key collapses the N concurrent
        // client emits to one row, so realtime broadcasts each event once.
        const resolvedById = new Map(changedSlips.map(c => [c.slip.id, c.resolvedLegs]))
        const buildInput = (): MomentInput => ({
          roomId: room.id,
          slips: currentSlips.map(s => {
            const member = membersRef.current.find(m => m.id === s.member_id)
            return {
              id: s.id,
              memberId: s.member_id,
              memberName: member?.name ?? 'Someone',
              isPrediction: Boolean(s.is_prediction),
              legs: resolvedById.get(s.id) ?? s.legs,
            }
          }),
          games: games.map(m => {
            const gl = gamesByFixture.get(String(m.fixtureId))
            const time = byFx.get(String(m.fixtureId))?.matchPatch?.time ?? m.time
            return {
              fixtureId: String(m.fixtureId),
              label: `${m.homeCode} v ${m.awayCode}`,
              kickedOff: getGameStatus({ time }) !== 'upcoming',
              isFinal: gl?.isFinal ?? time === -1,
            }
          }),
        })
        const nextInput = buildInput()
        const prevInput = momentPrevRef.current ?? nextInput
        const drafts = deriveMoments(prevInput, nextInput)
        momentPrevRef.current = nextInput
        if (drafts.length > 0) {
          await supabase.from('moments').upsert(drafts, { onConflict: 'dedupe_key', ignoreDuplicates: true })
        }
      } catch {
        // Keep the previous state if polling fails.
      }
    }

    void pollLiveFixture()
    const timer = window.setInterval(() => {
      void pollLiveFixture()
    }, 20000)

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [room.status, liveGamesKey])

  const handleStartSession = useCallback(async () => {
    setStarting(true)
    const supabase = createClient()
    await supabase.from('rooms').update({ status: 'live' }).eq('id', room.id)
    setStarting(false)
  }, [room.id])

  const handleLeave = useCallback(() => {
    const myMember = membersRef.current.find(m => m.user_id === myUserIdRef.current)
    if (myMember) {
      localStorage.setItem('banker_left_room', myMember.room_id)
      const supabase = createClient()
      supabase.from('members').delete().eq('id', myMember.id)
    }
    router.push('/')
  }, [router])

  const handleSettle = useCallback(async () => {
    setSettling(true)
    const supabase = createClient()
    await supabase.from('rooms').update({ status: 'settled' }).eq('id', room.id)
    setSettling(false)
  }, [room.id])

  const handleSlipSubmit = useCallback(async (slip: { legs: Leg[]; wager: number; notes: string; mult: number; sportsbook?: string; games?: Match[]; isPrediction?: boolean }) => {
    const supabase = createClient()
    const isPrediction = slip.isPrediction ?? false
    const myMember = membersRef.current.find(m => m.user_id === myUserIdRef.current)
    if (!myMember) throw new Error('You must be in the room before submitting a slip.')

    // Persist any games this slip references that the room isn't tracking yet, so
    // a cross-game parlay pulls those games into the room. Read current games from
    // the DB to stay correct under concurrent slip submissions.
    if (slip.games && slip.games.length > 0) {
      const { data: roomRow } = await supabase.from('rooms').select('games, match').eq('id', room.id).single()
      const current = roomGames((roomRow as Pick<Room, 'games' | 'match'>) ?? room)
      const byFx = new Map(current.map(g => [String(g.fixtureId ?? ''), g]))
      let grew = false
      for (const g of slip.games) {
        const fx = String(g.fixtureId ?? '')
        if (fx && !byFx.has(fx)) { byFx.set(fx, g); grew = true }
      }
      if (grew) {
        await supabase.from('rooms').update({ games: Array.from(byFx.values()) }).eq('id', room.id)
      }
    }

    // Match by (member, kind) so a prediction never overwrites a real slip.
    const existing = slipsRef.current.find(s => s.member_id === myMember.id && Boolean(s.is_prediction) === isPrediction)
    if (existing) {
      const { error } = await supabase
        .from('slips')
        .update({ legs: slip.legs, wager: slip.wager, notes: slip.notes, mult: slip.mult, sportsbook: slip.sportsbook ?? null, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
      if (error) throw new Error(`Failed to update slip: ${error.message}`)
    } else {
      const { error } = await supabase.from('slips').insert({
        room_id: room.id,
        member_id: myMember.id,
        legs: slip.legs,
        wager: slip.wager,
        notes: slip.notes,
        mult: slip.mult,
        sportsbook: slip.sportsbook ?? null,
        is_prediction: isPrediction,
      })
      if (error) throw new Error(`Failed to save slip: ${error.message}`)
    }
    setView('room')
  }, [room.id])

  const handleLegToggle = useCallback(async (slipId: string, legIndex: number) => {
    const slip = slips.find(s => s.id === slipId)
    if (!slip) return
    const cycle: Record<string, string> = { pending: 'hit', hit: 'miss', miss: 'pending' }
    const newLegs = slip.legs.map((l, i) =>
      i === legIndex ? { ...l, status: cycle[l.status] as Leg['status'] } : l
    )
    const supabase = createClient()
    await supabase
      .from('slips')
      .update({ legs: newLegs, updated_at: new Date().toISOString() })
      .eq('id', slipId)
  }, [slips])

  async function handleSendMessage(content: string, recipientMemberId?: string, isActivity?: boolean) {
    if (!myMemberId) {
      console.error('[handleSendMessage] myMemberId is empty — user not in members list')
      throw new Error('You are not registered as a member of this room. Try refreshing.')
    }
    const supabase = createClient()
    // Optimistic update — insert a temporary message so the sender sees it immediately
    const tempId = `optimistic-${Date.now()}`
    const optimistic: Message = {
      id: tempId,
      room_id: room.id,
      sender_member_id: myMemberId,
      recipient_member_id: recipientMemberId ?? null,
      content,
      is_activity: isActivity ?? false,
      created_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimistic])
    const { data, error } = await supabase.from('messages').insert({
      room_id: room.id,
      sender_member_id: myMemberId,
      recipient_member_id: recipientMemberId ?? null,
      content,
      is_activity: isActivity ?? false,
    }).select().single()
    if (error) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      console.error('[handleSendMessage] Supabase error:', error)
      throw new Error(error.message)
    }
    // Replace optimistic entry with the real DB row
    if (data) setMessages(prev => prev.map(m => m.id === tempId ? data as Message : m))
  }

  async function handleToggleReaction(messageId: string, emoji: string) {
    if (!myMemberId) return
    const supabase = createClient()
    const existing = reactions.find(r => r.message_id === messageId && r.member_id === myMemberId && r.emoji === emoji)
    if (existing) {
      setReactions(prev => prev.filter(r => r.id !== existing.id))
      const { error } = await supabase.from('message_reactions').delete().eq('id', existing.id)
      if (error) { setReactions(prev => [...prev, existing]); throw new Error(error.message) }
    } else {
      const tempId = `optimistic-${Date.now()}`
      const optimistic: MessageReaction = { id: tempId, message_id: messageId, room_id: room.id, member_id: myMemberId, emoji, created_at: new Date().toISOString() }
      setReactions(prev => [...prev, optimistic])
      const { data, error } = await supabase.from('message_reactions').insert({ message_id: messageId, room_id: room.id, member_id: myMemberId, emoji }).select().single()
      if (error) { setReactions(prev => prev.filter(r => r.id !== tempId)); throw new Error(error.message) }
      if (data) setReactions(prev => prev.map(r => r.id === tempId ? data as MessageReaction : r))
    }
  }

  async function handleToggleSlipReaction(slipId: string, emoji: string) {
    if (!myMemberId) return
    const supabase = createClient()
    // Find any existing reaction by this member on this slip (any emoji)
    const existingAny = slipReactions.find(r => r.slip_id === slipId && r.member_id === myMemberId)
    const isSameEmoji = existingAny?.emoji === emoji

    if (existingAny) {
      // Optimistically remove the old reaction
      setSlipReactions(prev => prev.filter(r => r.id !== existingAny.id))
      const { error } = await supabase.from('slip_reactions').delete().eq('id', existingAny.id)
      if (error) { setSlipReactions(prev => [...prev, existingAny]); throw new Error(error.message) }
    }

    // If same emoji was tapped, we're done (toggle off)
    if (isSameEmoji) return

    // Different emoji (or no prior reaction) — insert the new one
    const tempId = `optimistic-${Date.now()}`
    const optimistic: SlipReaction = { id: tempId, slip_id: slipId, room_id: room.id, member_id: myMemberId, emoji, created_at: new Date().toISOString() }
    setSlipReactions(prev => [...prev, optimistic])
    const { data, error } = await supabase.from('slip_reactions').insert({ slip_id: slipId, room_id: room.id, member_id: myMemberId, emoji }).select().single()
    if (error) { setSlipReactions(prev => prev.filter(r => r.id !== tempId)); throw new Error(error.message) }
    if (data) setSlipReactions(prev => prev.map(r => r.id === tempId ? data as SlipReaction : r))
    // Post activity event to chat so everyone sees the reaction
    const slipOwner = slipsRef.current.find(s => s.id === slipId)
    const ownerMember = slipOwner ? membersRef.current.find(m => m.id === slipOwner.member_id) : null
    if (ownerMember) {
      await handleSendMessage(`reacted ${emoji} to ${ownerMember.name}'s slip`, undefined, true)
    }
  }

  async function handleToggleMomentReaction(momentId: string, emoji: string) {
    if (!myMemberId) return
    const supabase = createClient()
    const existingAny = momentReactions.find(r => r.moment_id === momentId && r.member_id === myMemberId)
    const isSameEmoji = existingAny?.emoji === emoji

    if (existingAny) {
      setMomentReactions(prev => prev.filter(r => r.id !== existingAny.id))
      const { error } = await supabase.from('moment_reactions').delete().eq('id', existingAny.id)
      if (error) { setMomentReactions(prev => [...prev, existingAny]); throw new Error(error.message) }
    }
    if (isSameEmoji) return

    const tempId = `optimistic-${Date.now()}`
    const optimistic: MomentReaction = { id: tempId, moment_id: momentId, room_id: room.id, member_id: myMemberId, emoji, created_at: new Date().toISOString() }
    setMomentReactions(prev => [...prev, optimistic])
    const { data, error } = await supabase.from('moment_reactions').insert({ moment_id: momentId, room_id: room.id, member_id: myMemberId, emoji }).select().single()
    if (error) { setMomentReactions(prev => prev.filter(r => r.id !== tempId)); throw new Error(error.message) }
    if (data) setMomentReactions(prev => prev.map(r => r.id === tempId ? data as MomentReaction : r))
  }

  const chatProps = {
    members,
    myMemberId,
    messages,
    reactions,
    isOpen: chatOpen,
    onClose: () => setChatOpen(false),
    lastReadAt,
    onSendMessage: handleSendMessage,
    onToggleReaction: handleToggleReaction,
  }

  if (!hasValidMatch(room)) {
    return <MissingMatchScreen onGoHome={() => router.push('/')} />
  }

  // Upload view always renders on top regardless of room status
  if (view === 'upload') {
    return <UploadBet match={room.match} roomGames={roomGames(room)} onSubmit={handleSlipSubmit} onBack={() => setView('room')} />
  }

  if (view === 'predict') {
    return (
      <PredictBuilder
        room={room}
        onSubmit={(p) => handleSlipSubmit({ ...p, wager: 0, notes: '', sportsbook: undefined, isPrediction: true })}
        onBack={() => setView('room')}
      />
    )
  }

  if (showStartLoader) return <SettleLoader />

  if (room.status === 'pregame') {
    return (
      <>
        <Pregame
          room={room}
          members={members}
          myUserId={myUserId}
          onStartSession={handleStartSession}
          onCancel={handleLeave}
          onAddSlip={() => setView('upload')}
          starting={starting}
          chatProps={chatProps}
          chatUnreadCount={chatUnreadCount}
          onOpenChat={() => setChatOpen(true)}
          hostHasSlip={slips.some(s => s.member_id === myMemberId)}
          myMemberId={myMemberId}
        />
        {toastMessage && (
          <ChatToast
            key={toastMessage.id}
            {...toastMessage}
            onTap={() => setChatOpen(true)}
            onDismiss={() => setToastMessage(null)}
          />
        )}
      </>
    )
  }

  if (room.status === 'live') {
    return (
      <>
        <RoomHome
          room={room}
          members={members}
          slips={slips}
          myUserId={myUserId}
          onAddSlip={() => setView('upload')}
          onPredict={() => setView('predict')}
          onSettle={handleSettle}
          onLegToggle={handleLegToggle}
          onLeave={handleLeave}
          settling={settling}
          settleReady={isSettleReady(room, slips.filter(s => !s.is_prediction))}
          chatProps={chatProps}
          chatUnreadCount={chatUnreadCount}
          onOpenChat={() => setChatOpen(true)}
          slipReactions={slipReactions}
          onToggleSlipReaction={handleToggleSlipReaction}
          livePlayerStats={livePlayerStats}
          moments={moments}
          momentReactions={momentReactions}
          onToggleMomentReaction={handleToggleMomentReaction}
        />
        {toastMessage && (
          <ChatToast
            key={toastMessage.id}
            {...toastMessage}
            onTap={() => setChatOpen(true)}
            onDismiss={() => setToastMessage(null)}
          />
        )}
      </>
    )
  }

  if (room.status === 'settled') {
    if (!settleReady) return <SettleLoader />
    return (
      <RoomSettle
        room={room}
        members={members}
        slips={slips.filter(s => !s.is_prediction)}
        myUserId={myUserId}
        onGoHome={() => router.push('/')}
      />
    )
  }
}
