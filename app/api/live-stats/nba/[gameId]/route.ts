import type { PlayerMatchStats } from '@/lib/thestatsapi'
import type { MatchTeamSide } from '@/types'

interface RouteContext {
  params: Promise<{ gameId: string }>
}

type ESPNTeamEntry = {
  team: { abbreviation: string; displayName: string }
  homeAway: 'home' | 'away'
  statistics: { name: string; displayValue: string }[]
}

type ESPNAthleteEntry = {
  athlete: { id: string; displayName: string }
  stats: string[]
  didNotPlay?: boolean
}

type ESPNPlayerGroup = {
  team: { abbreviation: string; displayName: string }
  statistics: {
    names: string[]
    athletes: ESPNAthleteEntry[]
  }[]
}

function getStat(team: ESPNTeamEntry | undefined, name: string): string {
  return team?.statistics?.find(s => s.name === name)?.displayValue ?? '—'
}

function statPair(homeTeam: ESPNTeamEntry | undefined, awayTeam: ESPNTeamEntry | undefined, name: string): string {
  return `${getStat(homeTeam, name)} - ${getStat(awayTeam, name)}`
}

// ESPN returns combined stats like "46-81" (made-attempted). Extract just the made count.
function getMade(team: ESPNTeamEntry | undefined, name: string): string {
  const raw = team?.statistics?.find(s => s.name === name)?.displayValue
  if (!raw) return '—'
  return raw.split('-')[0] ?? raw
}

function madePair(homeTeam: ESPNTeamEntry | undefined, awayTeam: ESPNTeamEntry | undefined, name: string): string {
  return `${getMade(homeTeam, name)} - ${getMade(awayTeam, name)}`
}

export async function GET(_request: Request, context: RouteContext) {
  const { gameId } = await context.params
  if (!gameId) return Response.json({ error: 'Missing game ID' }, { status: 400 })

  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${gameId}`,
      { next: { revalidate: 15 } }
    )
    if (!res.ok) return Response.json({ error: 'Game not found' }, { status: 404 })
    const data = await res.json()

    // ── Score + game clock ──────────────────────────────────────────────────
    const comp = data.header?.competitions?.[0]
    const homeComp = comp?.competitors?.find((c: { homeAway: string }) => c.homeAway === 'home')
    const awayComp = comp?.competitors?.find((c: { homeAway: string }) => c.homeAway === 'away')
    const status = comp?.status ?? {}
    const state: string = status?.type?.state ?? 'pre'
    const period: number = status?.period ?? 0
    const displayClock: string | null = state === 'in' ? (status?.displayClock ?? null) : null

    const isFinal = state === 'post'
    const isLive = state === 'in'
    const matchTime = isFinal ? -1 : (isLive ? period : 0)

    // ── Team stats ──────────────────────────────────────────────────────────
    const teams: ESPNTeamEntry[] = data.boxscore?.teams ?? []
    const homeTeam = teams.find(t => t.homeAway === 'home')
    const awayTeam = teams.find(t => t.homeAway === 'away')

    const matchStats: [string, string][] = [
      ['FGM',  madePair(homeTeam, awayTeam, 'fieldGoalsMade-fieldGoalsAttempted')],
      ['FG%',  statPair(homeTeam, awayTeam, 'fieldGoalPct')],
      ['3PM',  madePair(homeTeam, awayTeam, 'threePointFieldGoalsMade-threePointFieldGoalsAttempted')],
      ['REB',  statPair(homeTeam, awayTeam, 'totalRebounds')],
      ['AST',  statPair(homeTeam, awayTeam, 'assists')],
      ['TO',   statPair(homeTeam, awayTeam, 'turnovers')],
      ['BLK',  statPair(homeTeam, awayTeam, 'blocks')],
      ['STL',  statPair(homeTeam, awayTeam, 'steals')],
    ]

    // ── Player stats ────────────────────────────────────────────────────────
    const playerGroups: ESPNPlayerGroup[] = data.boxscore?.players ?? []
    const players: PlayerMatchStats[] = []

    // Determine home/away team codes for player side assignment
    const homeCode = homeComp?.team?.abbreviation ?? homeTeam?.team?.abbreviation ?? ''
    const awayCode = awayComp?.team?.abbreviation ?? awayTeam?.team?.abbreviation ?? ''
    const homeName = homeComp?.team?.displayName ?? homeTeam?.team?.displayName ?? ''
    const awayName = awayComp?.team?.displayName ?? awayTeam?.team?.displayName ?? ''

    for (const group of playerGroups) {
      const teamAbbr = group.team?.abbreviation ?? ''
      const teamName = group.team?.displayName ?? ''
      const teamSide: MatchTeamSide = teamAbbr === homeCode ? 'home' : 'away'
      const teamCode = teamSide === 'home' ? homeCode : awayCode
      const resolvedTeamName = teamSide === 'home' ? homeName : awayName

      for (const statBlock of group.statistics ?? []) {
        const names: string[] = statBlock.names ?? []
        const idx = (name: string) => names.indexOf(name)
        const ptsIdx = idx('PTS')
        const rebIdx = idx('REB')
        const astIdx = idx('AST')
        const stlIdx = idx('STL')
        const blkIdx = idx('BLK')
        const toIdx = idx('TO')
        const threesIdx = idx('3PM') !== -1 ? idx('3PM') : idx('3PM-3PA')

        for (const ath of statBlock.athletes ?? []) {
          if (ath.didNotPlay) continue
          const s = ath.stats ?? []
          const parse = (i: number) => (i >= 0 ? (parseInt(s[i]) || 0) : 0)
          // For "3PM-3PA" format, take the made count
          const parseThrees = () => {
            if (threesIdx < 0) return 0
            const raw = s[threesIdx] ?? '0'
            return parseInt(raw.split('-')[0]) || 0
          }

          players.push({
            id: ath.athlete?.id ?? '',
            name: ath.athlete?.displayName ?? '',
            teamSide,
            teamName: resolvedTeamName,
            teamCode,
            goals: 0,
            assists: parse(astIdx),
            shotsOnTarget: 0,
            shotsTotal: 0,
            saves: 0,
            foulsCommitted: 0,
            foulsDrawn: 0,
            yellowCards: 0,
            redCards: 0,
            passes: 0,
            tackles: 0,
            points: parse(ptsIdx),
            rebounds: parse(rebIdx),
            threes: parseThrees(),
            blocks: parse(blkIdx),
            steals: parse(stlIdx),
            turnovers: parse(toIdx),
          })
        }
      }
    }

    return Response.json({
      matchPatch: {
        time: matchTime,
        quarter: isLive ? period : null,
        timeDisplay: displayClock,
        homeScore: parseInt(homeComp?.score ?? '0') || 0,
        awayScore: parseInt(awayComp?.score ?? '0') || 0,
        stats: matchStats,
      },
      players,
    })
  } catch (err) {
    console.error('NBA live-stats error:', err)
    return Response.json({ error: 'Failed to fetch NBA live stats' }, { status: 500 })
  }
}
