'use client'

import { useState, useRef } from 'react'
import { C, SF } from '@/lib/tokens'
import Label from '@/components/ui/Label'
import { calcMultiplier } from '@/lib/helpers'
import type {
  Leg,
  LegOverUnder,
  LegPickType,
  Match,
  MatchTeamSide,
  ParseConfidence,
  ParseDiagnostics,
  TrackableMarket,
} from '@/types'

interface ParsedSlip {
  sportsbook: string
  betType: string
  wager: number | null
  legs: Leg[]
  totalOdds: string | null
  potentialPayout: number | null
  diagnostics?: ParseDiagnostics
  ocrProvider?: string
}

interface UploadBetProps {
  match: Match
  onSubmit: (slip: { legs: Leg[]; wager: number; notes: string; sportsbook?: string }) => Promise<void>
  onBack: () => void
}

const MARKET_OPTIONS: { value: TrackableMarket; label: string; helper: string }[] = [
  { value: 'shots', label: 'Shots', helper: 'Total shots' },
  { value: 'shots_on_goal', label: 'Shots on Goal', helper: 'Shots on target' },
  { value: 'saves', label: 'Saves', helper: 'Goalkeeper saves' },
  { value: 'goals', label: 'Goals', helper: 'Goals scored' },
  { value: 'assists', label: 'Assists', helper: 'Assists' },
  { value: 'cards', label: 'Cards', helper: 'Yellow + red cards' },
  { value: 'fouls_committed', label: 'Fouls Given', helper: 'Fouls committed' },
  { value: 'fouls_drawn', label: 'Fouls Received', helper: 'Fouls drawn' },
  { value: 'custom', label: 'Custom', helper: 'Track manually' },
]

type TargetKind = 'none' | 'over_under' | 'handicap' | 'ht_ft' | 'yes_no' | 'custom'

const TEAM_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'match_result', label: 'Match Result', targetKind: 'none' },
  { value: 'team_total_goals', label: 'Team Total Goals', targetKind: 'over_under' },
  { value: 'draw_no_bet', label: 'Draw No Bet', targetKind: 'none' },
  { value: 'asian_handicap', label: 'Asian Handicap', targetKind: 'handicap' },
  { value: 'team_to_score_first', label: 'Team to Score First', targetKind: 'none' },
  { value: 'win_either_half', label: 'To Win Either Half', targetKind: 'none' },
  { value: 'half_time_full_time', label: 'Half-Time/Full-Time', targetKind: 'ht_ft' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
] as const

const GAME_ACTION_OPTIONS: { value: string; label: string; targetKind: TargetKind }[] = [
  { value: 'total_goals', label: 'Total Goals', targetKind: 'over_under' },
  { value: 'both_teams_to_score', label: 'Both Teams to Score', targetKind: 'yes_no' },
  { value: 'total_corners', label: 'Total Corners', targetKind: 'over_under' },
  { value: 'total_cards', label: 'Total Cards', targetKind: 'over_under' },
  { value: 'custom', label: 'Custom', targetKind: 'custom' },
] as const

const TARGET_LINES = [0.5, 1.5, 2.5]
const GAME_TOTAL_GOAL_LINES = [0.5, 1.5, 2.5, 3.5, 4.5]
const CORNER_LINES = [7.5, 8.5, 9.5, 10.5, 11.5]
const CARD_LINES = [2.5, 3.5, 4.5, 5.5]
const HANDICAP_LINES = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]

const POSITION_ORDER: Record<string, number> = {
  FW: 0,
  'DF/MF': 1,
  MF: 1,
  DF: 2,
  GK: 3,
}

function getPositionOrder(position?: string | null): number {
  return POSITION_ORDER[position ?? ''] ?? 4
}

function getOverUnderLabel(value: LegOverUnder): string {
  return value === 'over' ? 'Over' : 'Under'
}

function getActionLabel(market: TrackableMarket, customAction: string): string {
  if (market === 'custom') return customAction.trim()
  return MARKET_OPTIONS.find(option => option.value === market)?.label ?? market
}

function getTeamActionLabel(teamAction: string, customAction: string): string {
  if (teamAction === 'custom') return customAction.trim()
  return TEAM_ACTION_OPTIONS.find(option => option.value === teamAction)?.label ?? teamAction
}

function getGameActionLabel(gameAction: string, customAction: string): string {
  if (gameAction === 'custom') return customAction.trim()
  return GAME_ACTION_OPTIONS.find(option => option.value === gameAction)?.label ?? gameAction
}

function getTeamTargetKind(teamAction: string): TargetKind {
  return TEAM_ACTION_OPTIONS.find(option => option.value === teamAction)?.targetKind ?? 'none'
}

function getGameTargetKind(gameAction: string): TargetKind {
  return GAME_ACTION_OPTIONS.find(option => option.value === gameAction)?.targetKind ?? 'none'
}

function getGameTargetLines(gameAction: string): number[] {
  if (gameAction === 'total_corners') return CORNER_LINES
  if (gameAction === 'total_cards') return CARD_LINES
  return GAME_TOTAL_GOAL_LINES
}

function normalizeOddsInput(raw: string): string {
  const value = raw.trim()
  if (!value || /^n\/a$/i.test(value)) return 'N/A'

  const fractional = value.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractional) {
    const num = Number.parseFloat(fractional[1])
    const den = Number.parseFloat(fractional[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const decimal = num / den + 1
      const american = decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1)
      return `${american >= 0 ? '+' : ''}${Math.round(american)}`
    }
  }

  const american = value.match(/^([+-])?(\d{2,6})$/)
  if (american) {
    const n = Number.parseInt(american[2], 10)
    if (Number.isFinite(n) && n > 0) {
      const signed = american[1] === '-' ? -n : n
      return `${signed >= 0 ? '+' : ''}${signed}`
    }
  }

  const decimal = Number.parseFloat(value)
  if (Number.isFinite(decimal) && decimal >= 1.01) {
    const americanValue = decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1)
    return `${americanValue >= 0 ? '+' : ''}${Math.round(americanValue)}`
  }

  return value
}

function oddsToMultiplier(raw: string): number | null {
  const normalized = raw.trim()
  if (!normalized || /^n\/a$/i.test(normalized)) return 1

  const fractionalMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fractionalMatch) {
    const num = Number.parseFloat(fractionalMatch[1])
    const den = Number.parseFloat(fractionalMatch[2])
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den + 1
  }

  const americanSigned = normalized.match(/^([+-])(\d{2,6})$/)
  if (americanSigned) {
    const n = Number.parseInt(normalized, 10)
    if (Number.isFinite(n) && n !== 0) {
      return n > 0 ? n / 100 + 1 : 100 / Math.abs(n) + 1
    }
  }

  if (/^\d{3,6}$/.test(normalized)) {
    const n = Number.parseInt(normalized, 10)
    if (n >= 100) return n / 100 + 1
  }

  const decimal = Number.parseFloat(normalized)
  if (Number.isFinite(decimal) && decimal >= 1.01) return decimal

  return null
}

function formatLegPreviewDetail(leg: Leg): string | null {
  if (leg.tracking) {
    const label = leg.tracking.market.replace(/_/g, ' ')
    const ou = leg.tracking.overUnder ? `${getOverUnderLabel(leg.tracking.overUnder)} ` : ''
    return `${ou}${leg.tracking.target} ${label} · ${leg.tracking.current ?? 0} current`
  }
  if (leg.action) {
    const action = leg.action.replace(/_/g, ' ')
    const target = leg.target != null
      ? leg.overUnder
        ? `${getOverUnderLabel(leg.overUnder)} ${leg.target}`
        : String(leg.target)
      : ''
    const outcome = leg.outcome ?? ''
    return [action, target, outcome].filter(Boolean).join(' · ')
  }
  return null
}

function ParseSpinner() {
  return (
    <div
      style={{
        width: 48,
        height: 48,
        border: `3px solid ${C.surface2}`,
        borderTop: `3px solid ${C.lime}`,
        borderRadius: '50%',
        margin: '0 auto',
        animation: 'spin 1s linear infinite',
      }}
    />
  )
}

export default function UploadBet({ match, onSubmit, onBack }: UploadBetProps) {
  const [phase, setPhase] = useState<'idle' | 'parsing' | 'review' | 'error'>('idle')
  const [preview, setPreview] = useState<string | null>(null)
  const [parsed, setParsed] = useState<ParsedSlip | null>(null)
  const [legs, setLegs] = useState<Leg[]>([])
  const [wager, setWager] = useState('')
  const [notes, setNotes] = useState('')
  const [finalOdds, setFinalOdds] = useState('')
  const [addingLeg, setAddingLeg] = useState(false)
  const [newLeg, setNewLeg] = useState({
    pickType: 'game' as LegPickType,
    teamSide: 'home' as MatchTeamSide,
    text: '',
    odds: '',
    playerId: '',
    playerName: '',
    market: 'shots' as TrackableMarket,
    teamAction: 'match_result',
    gameAction: 'total_goals',
    customAction: '',
    overUnder: 'over' as LegOverUnder,
    target: '',
    outcome: '',
  })
  const [errorMsg, setErrorMsg] = useState('')
  const [manualError, setManualError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const normalizedFinalOdds = finalOdds.trim() ? normalizeOddsInput(finalOdds) : ''
  const finalOddsMultiplier = normalizedFinalOdds ? oddsToMultiplier(normalizedFinalOdds) : null
  const mult = finalOddsMultiplier ?? calcMultiplier(legs)
  const needsReviewCount = legs.filter(leg => leg.needsReview).length
  const canSubmit = legs.length > 0
  const rosterPlayers = match.players ?? []
  const teamPlayers = rosterPlayers
    .filter(player => player.teamSide === newLeg.teamSide)
    .sort((a, b) => {
      const byPosition = getPositionOrder(a.position) - getPositionOrder(b.position)
      if (byPosition !== 0) return byPosition
      return a.name.localeCompare(b.name)
    })
  const selectedPlayer = teamPlayers.find(player => String(player.id) === newLeg.playerId)
  const playerRosterReady = match.rosterStatus === 'ready' && rosterPlayers.length > 0
  const playerPickBlocked = newLeg.pickType === 'player' && !playerRosterReady
  const playerRosterMessage = match.rosterError ||
    (match.rosterStatus === 'pending'
      ? 'Players are still pending for this match. Team picks can be added now.'
      : 'Players are unavailable for this match. Team picks can be added now.')

  const handleFileSelect = async (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return
    setPreview(URL.createObjectURL(file))
    setPhase('parsing')
    setErrorMsg('')
    let parseFailureMessage = ''
    try {
      // Resize to ≤1568px (Claude Vision limit) and compress to JPEG before uploading
      const { base64, mediaType: uploadMediaType } = await new Promise<{ base64: string; mediaType: string }>((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
          URL.revokeObjectURL(objectUrl)
          const MAX = 1568
          const scale = Math.min(1, MAX / Math.max(img.width, img.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(img.width * scale)
          canvas.height = Math.round(img.height * scale)
          const ctx = canvas.getContext('2d')
          if (!ctx) { reject(new Error('Canvas not available')); return }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
          resolve({ base64: dataUrl.split(',')[1], mediaType: 'image/jpeg' })
        }
        img.onerror = reject
        img.src = objectUrl
      })
      const res = await fetch('/api/parse-slip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64, mediaType: uploadMediaType, match }),
      })
      const result = await res.json()
      if (!res.ok) {
        const confidence = (result as { diagnostics?: { confidence?: ParseConfidence } })?.diagnostics?.confidence
        parseFailureMessage = `${result.error ?? 'Parse failed'}${confidence ? ` (${confidence} confidence)` : ''}`
        throw new Error(result.error ?? 'Parse failed')
      }
      if (!Array.isArray(result.legs) || result.legs.length === 0) {
        parseFailureMessage = result.error ?? 'No legs found'
        throw new Error(result.error ?? 'No legs found')
      }
      setParsed(result as ParsedSlip)
      setLegs(result.legs as Leg[])
      if (result.wager) setWager(String(result.wager))
      setPhase('review')
    } catch (err) {
      const details = err instanceof Error ? err.message : ''
      const message = (parseFailureMessage || details)
        ? `${parseFailureMessage || details}. Add legs manually or edit suggested legs below.`
        : "Couldn't parse this slip. Add your legs manually below."
      setErrorMsg(message)
      setPhase('error')
    }
  }

  const handleAddLeg = () => {
    setManualError('')
    const target = parseFloat(newLeg.target)
    const isPlayerPick = newLeg.pickType === 'player'
    const isTeamPick = newLeg.pickType === 'team'
    const isGamePick = newLeg.pickType === 'game'
    const playerName = selectedPlayer?.name ?? ''
    const actionLabel = isPlayerPick
      ? getActionLabel(newLeg.market, newLeg.customAction)
      : isTeamPick
        ? getTeamActionLabel(newLeg.teamAction, newLeg.customAction)
        : getGameActionLabel(newLeg.gameAction, newLeg.customAction)
    const targetKind = isTeamPick
      ? getTeamTargetKind(newLeg.teamAction)
      : isGamePick
        ? getGameTargetKind(newLeg.gameAction)
        : 'over_under'
    const needsTarget = targetKind === 'over_under' || targetKind === 'handicap'
    const needsOutcome = targetKind === 'ht_ft' || targetKind === 'yes_no'
    const hasTarget = Number.isFinite(target) && (targetKind === 'handicap' ? target !== 0 : target > 0)
    const hasAction = actionLabel.length > 0
    const hasTracking = isPlayerPick && Boolean(selectedPlayer) && hasAction && hasTarget
    const selectedTeam = newLeg.teamSide === 'home'
      ? { side: 'home' as const, name: match.homeName, code: match.homeCode }
      : { side: 'away' as const, name: match.awayName, code: match.awayCode }
    const text = newLeg.text.trim() ||
      (hasTracking
        ? `${playerName} ${getOverUnderLabel(newLeg.overUnder)} ${target} ${actionLabel}`
        : isTeamPick
          ? [
              selectedTeam.name,
              actionLabel,
              needsTarget
                ? targetKind === 'handicap'
                  ? `${target > 0 ? '+' : ''}${target}`
                  : `${getOverUnderLabel(newLeg.overUnder)} ${target}`
                : '',
              needsOutcome ? newLeg.outcome : '',
            ].filter(Boolean).join(' ')
          : [
              actionLabel,
              needsTarget ? `${getOverUnderLabel(newLeg.overUnder)} ${target}` : '',
              needsOutcome ? newLeg.outcome : '',
            ].filter(Boolean).join(' '))

    if (isPlayerPick && !playerRosterReady) {
      setManualError(playerRosterMessage)
      return
    }
    if (isPlayerPick && !selectedPlayer) {
      setManualError('Select a player before adding this leg.')
      return
    }
    if (!hasAction) {
      setManualError('Choose an action for this leg.')
      return
    }
    if (needsTarget && !hasTarget) {
      setManualError(targetKind === 'handicap' ? 'Select a handicap value.' : 'Select an over/under target.')
      return
    }
    if (needsOutcome && !newLeg.outcome) {
      setManualError('Select an outcome to continue.')
      return
    }
    if (!text) {
      setManualError('Enter leg text or select enough details to auto-build it.')
      return
    }
    setLegs(prev => [
      ...prev,
      {
        text,
        odds: normalizeOddsInput(newLeg.odds),
        status: 'pending',
        pickType: newLeg.pickType,
        teamSide: selectedTeam.side,
        teamName: selectedTeam.name,
        teamCode: selectedTeam.code,
        source: 'manual',
        locked: true,
        lockedAt: new Date().toISOString(),
        action: isPlayerPick ? newLeg.market : isTeamPick ? newLeg.teamAction : newLeg.gameAction,
        overUnder: needsTarget ? newLeg.overUnder : undefined,
        target: needsTarget ? target : undefined,
        outcome: needsOutcome ? newLeg.outcome : undefined,
        customMarket: (isPlayerPick && newLeg.market === 'custom') ||
          (isTeamPick && newLeg.teamAction === 'custom') ||
          (isGamePick && newLeg.gameAction === 'custom')
          ? actionLabel
          : undefined,
        tracking: hasTracking
          ? {
              playerId: selectedPlayer?.id ?? null,
              playerName,
              market: newLeg.market,
              customMarket: newLeg.market === 'custom' ? actionLabel : undefined,
              overUnder: newLeg.overUnder,
              target,
              teamSide: selectedTeam.side,
              teamName: selectedTeam.name,
              teamCode: selectedTeam.code,
              current: null,
              fixtureId: match.fixtureId ?? null,
              hit: false,
            }
          : null,
      },
    ])
    setNewLeg({ pickType: 'game', teamSide: 'home', text: '', odds: '', playerId: '', playerName: '', market: 'shots', teamAction: 'match_result', gameAction: 'total_goals', customAction: '', overUnder: 'over', target: '', outcome: '' })
    setAddingLeg(false)
  }

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return
    const wagerAmount = wager.trim() ? parseFloat(wager) : 0
    setSubmitError('')
    if (finalOdds.trim() && finalOddsMultiplier === null) {
      setSubmitError('Final parlay odds format is invalid. Use +/-, fractional, or decimal.')
      return
    }

    const legsForSubmit = finalOdds.trim()
      ? legs.map((leg, index) => ({
          ...leg,
          odds: index === 0 ? normalizedFinalOdds : 'N/A',
        }))
      : legs

    setSubmitting(true)
    try {
      await onSubmit({ legs: legsForSubmit, wager: Number.isFinite(wagerAmount) ? wagerAmount : 0, notes, sportsbook: parsed?.sportsbook })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit slip. Please try again.'
      setSubmitError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: 96 }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        select {
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23A0A0A0' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
          background-repeat: no-repeat !important;
          background-position: right 14px center !important;
          background-size: 12px 8px !important;
          padding-right: 38px !important;
        }
      `}</style>

      {/* Header */}
      <div
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.white, fontSize: 20, padding: '8px 8px 8px 0' }}
        >
          ←
        </button>
        <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 18, color: C.white, marginLeft: 8 }}>
          UPLOAD BETSLIP
        </span>
      </div>

      {/* Drop zone */}
      <div
        onClick={() => phase === 'idle' && fileInputRef.current?.click()}
        style={{
          margin: '16px 24px 0',
          background: C.surface,
          border: `2px dashed ${phase === 'parsing' ? C.lime : phase === 'error' ? C.red : '#393939'}`,
          borderRadius: 8,
          minHeight: 200,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: phase === 'idle' ? 'pointer' : 'default',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="slip"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: phase === 'parsing' ? 0.3 : 0.15,
            }}
          />
        )}

        {phase === 'idle' && (
          <div style={{ position: 'relative', textAlign: 'center', padding: '0 24px' }}>
            <div style={{ fontFamily: SF, fontWeight: 700, fontSize: 32, color: C.white, marginBottom: 12 }}>+</div>
            <h3 style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.white, margin: '0 0 8px' }}>
              Tap to Upload Screenshot
            </h3>
            <p style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt, margin: 0 }}>
              Reads Bet365, DraftKings, Sky Bet, FanDuel, William Hill and more
            </p>
          </div>
        )}

        {phase === 'parsing' && (
          <div style={{ position: 'relative', textAlign: 'center', padding: '0 24px' }}>
            <div style={{ marginBottom: 16 }}>
              <ParseSpinner />
            </div>
            <h3 style={{ fontFamily: SF, fontWeight: 700, fontSize: 20, color: C.lime, margin: '0 0 8px' }}>
              Reading Your Slip...
            </h3>
            <p style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
              Detecting bets, odds, and wager amount
            </p>
          </div>
        )}

        {(phase === 'review' || phase === 'error') && preview && (
          <div
            style={{
              position: 'relative',
              width: '100%',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Label style={{ color: phase === 'review' ? C.lime : C.red }}>
              {phase === 'review' ? '✓ Slip parsed' : '⚠ Parse failed'}
            </Label>
            <button
              onClick={() => { setPhase('idle'); setPreview(null); setParsed(null); setLegs([]); setWager('') }}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '6px 12px',
                cursor: 'pointer',
                fontFamily: SF,
                fontSize: 11,
                color: C.muted,
                letterSpacing: '0.5px',
              }}
            >
              RE-UPLOAD
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={e => handleFileSelect(e.target.files?.[0] ?? null)}
      />

      {errorMsg && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.redDark,
            border: `1px solid ${C.red}`,
            borderRadius: 4,
            padding: '10px 14px',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 13, color: C.red }}>{errorMsg}</span>
        </div>
      )}

      {phase === 'review' && parsed && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.successDark,
            border: `1px solid ${C.borderAccent}`,
            borderRadius: 4,
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>
            {parsed.betType} · {legs.length} legs{parsed.totalOdds ? ` · ${parsed.totalOdds}` : ''}
          </span>
          {parsed.potentialPayout && (
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 14, color: C.lime }}>
              To win ${parsed.potentialPayout.toFixed(2)}
            </span>
          )}
        </div>
      )}
      {phase === 'review' && parsed?.diagnostics && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.bg,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: '10px 14px',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt }}>
            Parser confidence: {parsed.diagnostics.confidence.toUpperCase()} · {parsed.diagnostics.reason}
          </span>
        </div>
      )}
      {needsReviewCount > 0 && (
        <div
          style={{
            margin: '8px 24px 0',
            background: C.warningDark,
            border: `1px solid #8a6b1f`,
            borderRadius: 4,
            padding: '10px 14px',
          }}
        >
          <span style={{ fontFamily: SF, fontSize: 12, color: C.warning }}>
            {needsReviewCount} parsed leg{needsReviewCount === 1 ? '' : 's'} need review. You can still submit, but double-check these picks.
          </span>
        </div>
      )}

      {/* Legs */}
      <div style={{ margin: '20px 24px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label>LEGS ({legs.length})</Label>
        <button
          onClick={() => {
            setNewLeg(p => ({
              ...p,
              pickType: 'game',
              target: '',
              outcome: '',
              customAction: '',
            }))
            setAddingLeg(true)
          }}
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <Label style={{ color: C.lime }}>+ ADD MANUALLY</Label>
        </button>
      </div>

      {addingLeg && (
        <div
          style={{
            margin: '0 24px 8px',
            background: C.surface,
            border: `1px solid ${C.lime}`,
            borderRadius: 4,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, margin: 0 }}>
              Choose player, team-specific, or game-wide picks.
            </p>
            <button
              type="button"
              onClick={() => setAddingLeg(false)}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '5px 10px',
                cursor: 'pointer',
                fontFamily: SF,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.5px',
                color: C.mutedAlt,
                textTransform: 'uppercase',
              }}
            >
              CLOSE
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              background: C.card,
              borderRadius: 4,
              border: `1px solid ${C.border}`,
              overflow: 'hidden',
            }}
          >
            {(['game', 'team', 'player'] as LegPickType[]).map((type, index) => {
              const active = newLeg.pickType === type
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setNewLeg(p => ({
                    ...p,
                    pickType: type,
                    target: '',
                    outcome: '',
                    customAction: '',
                  }))}
                  style={{
                    padding: '10px 12px',
                    background: active ? C.lime : 'transparent',
                    border: 'none',
                    borderRight: index < 2 ? `1px solid ${C.border}` : 'none',
                    cursor: 'pointer',
                    fontFamily: SF,
                    fontWeight: 700,
                    fontSize: 12,
                    letterSpacing: '0.96px',
                    color: active ? C.limeDark : C.mutedAlt,
                    textTransform: 'uppercase',
                  }}
                >
                  {type} pick
                </button>
              )
            })}
          </div>
          {newLeg.pickType !== 'game' && (
            <div>
              <Label style={{ display: 'block', marginBottom: 6 }}>
                Team from {match.homeCode} vs {match.awayCode}
              </Label>
              <select
                value={newLeg.teamSide}
                onChange={e => setNewLeg(p => ({
                  ...p,
                  teamSide: e.target.value as MatchTeamSide,
                  playerId: '',
                  playerName: '',
                }))}
                style={{
                  background: C.card,
                  border: `1px solid ${C.border}`,
                  borderRadius: 4,
                  padding: '10px 12px',
                  fontFamily: SF,
                  fontSize: 14,
                  color: C.white,
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <option value="home">{match.homeName} ({match.homeCode})</option>
                <option value="away">{match.awayName} ({match.awayCode})</option>
              </select>
            </div>
          )}
          {newLeg.pickType === 'player' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Player</Label>
                <select
                  value={newLeg.playerId}
                  onChange={e => {
                    const player = teamPlayers.find(candidate => String(candidate.id) === e.target.value)
                    setNewLeg(p => ({
                      ...p,
                      playerId: e.target.value,
                      playerName: player?.name ?? '',
                    }))
                  }}
                  disabled={!playerRosterReady}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 4,
                    padding: '10px 12px',
                    fontFamily: SF,
                    fontSize: 14,
                    color: C.white,
                    outline: 'none',
                    minWidth: 0,
                    boxSizing: 'border-box',
                    opacity: playerRosterReady ? 1 : 0.55,
                    width: '100%',
                  }}
                >
                  <option value="">
                    {playerRosterReady
                      ? `Select ${newLeg.teamSide === 'home' ? match.homeCode : match.awayCode} player`
                      : 'Players unavailable'}
                  </option>
                  {teamPlayers.map(player => (
                    <option key={`${player.teamSide}-${player.id}`} value={String(player.id)}>
                      {player.name}{player.position ? ` — ${player.position}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Action</Label>
                <select
                  value={newLeg.market}
                  onChange={e => setNewLeg(p => ({ ...p, market: e.target.value as TrackableMarket }))}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 4,
                    padding: '10px 12px',
                    fontFamily: SF,
                    fontSize: 14,
                    color: C.white,
                    outline: 'none',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  {MARKET_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label} — {option.helper}
                    </option>
                  ))}
                </select>
              </div>
              {newLeg.market === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. tackles, offsides, passes"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {playerPickBlocked && (
                <p style={{ fontFamily: SF, fontSize: 12, lineHeight: 1.4, color: C.mutedAlt, margin: '-2px 0 0' }}>
                  {playerRosterMessage}
                </p>
              )}
              {!playerPickBlocked && playerRosterReady && match.rosterError && (
                <p style={{ fontFamily: SF, fontSize: 12, lineHeight: 1.4, color: C.mutedAlt, margin: '-2px 0 0' }}>
                  {match.rosterError}
                </p>
              )}
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Target</Label>
                <select
                  value={newLeg.target ? `${newLeg.overUnder}:${newLeg.target}` : ''}
                  onChange={e => {
                    if (!e.target.value) {
                      setNewLeg(p => ({ ...p, target: '' }))
                      return
                    }
                    const [overUnder, target] = e.target.value.split(':')
                    setNewLeg(p => ({
                      ...p,
                      overUnder: overUnder as LegOverUnder,
                      target,
                    }))
                  }}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 4,
                    padding: '10px 12px',
                    fontFamily: SF,
                    fontSize: 14,
                    color: C.white,
                    outline: 'none',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="">Select over/under target</option>
                  {(['over', 'under'] as LegOverUnder[]).flatMap(overUnder =>
                    TARGET_LINES.map(line => (
                      <option key={`${overUnder}-${line}`} value={`${overUnder}:${line}`}>
                        {getOverUnderLabel(overUnder)} {line}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </>
          )}
          {newLeg.pickType === 'team' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Team Action</Label>
                <select
                  value={newLeg.teamAction}
                  onChange={e => setNewLeg(p => ({
                    ...p,
                    teamAction: e.target.value,
                    customAction: '',
                    target: '',
                    outcome: '',
                  }))}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 4,
                    padding: '10px 12px',
                    fontFamily: SF,
                    fontSize: 14,
                    color: C.white,
                    outline: 'none',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  {TEAM_ACTION_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              {newLeg.teamAction === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Team Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. throw-ins, offsides"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction) === 'over_under' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Team Target</Label>
                  <select
                    value={newLeg.target ? `${newLeg.overUnder}:${newLeg.target}` : ''}
                    onChange={e => {
                      if (!e.target.value) {
                        setNewLeg(p => ({ ...p, target: '' }))
                        return
                      }
                      const [overUnder, target] = e.target.value.split(':')
                      setNewLeg(p => ({ ...p, overUnder: overUnder as LegOverUnder, target }))
                    }}
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Select over/under target</option>
                    {(['over', 'under'] as LegOverUnder[]).flatMap(overUnder =>
                      TARGET_LINES.map(line => (
                        <option key={`team-${overUnder}-${line}`} value={`${overUnder}:${line}`}>
                          {getOverUnderLabel(overUnder)} {line}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction) === 'handicap' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Handicap</Label>
                  <select
                    value={newLeg.target}
                    onChange={e => setNewLeg(p => ({ ...p, target: e.target.value, overUnder: 'over' }))}
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Select handicap</option>
                    {HANDICAP_LINES.map(line => (
                      <option key={`handicap-${line}`} value={String(line)}>
                        {line > 0 ? `+${line}` : line}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {getTeamTargetKind(newLeg.teamAction) === 'ht_ft' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>HT / FT Outcome</Label>
                  <select
                    value={newLeg.outcome}
                    onChange={e => setNewLeg(p => ({ ...p, outcome: e.target.value }))}
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Select HT / FT</option>
                    <option value={`Draw / ${newLeg.teamSide === 'home' ? match.homeName : match.awayName}`}>Draw / {newLeg.teamSide === 'home' ? match.homeName : match.awayName}</option>
                    <option value={`${newLeg.teamSide === 'home' ? match.homeName : match.awayName} / ${newLeg.teamSide === 'home' ? match.homeName : match.awayName}`}>{newLeg.teamSide === 'home' ? match.homeName : match.awayName} / {newLeg.teamSide === 'home' ? match.homeName : match.awayName}</option>
                    <option value={`${newLeg.teamSide === 'home' ? match.homeName : match.awayName} / Draw`}>{newLeg.teamSide === 'home' ? match.homeName : match.awayName} / Draw</option>
                  </select>
                </div>
              )}
            </>
          )}
          {newLeg.pickType === 'game' && (
            <>
              <div>
                <Label style={{ display: 'block', marginBottom: 6 }}>Game Action</Label>
                <select
                  value={newLeg.gameAction}
                  onChange={e => setNewLeg(p => ({
                    ...p,
                    gameAction: e.target.value,
                    customAction: '',
                    target: '',
                    outcome: '',
                  }))}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 4,
                    padding: '10px 12px',
                    fontFamily: SF,
                    fontSize: 14,
                    color: C.white,
                    outline: 'none',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  {GAME_ACTION_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              {newLeg.gameAction === 'custom' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Custom Game Action</Label>
                  <input
                    value={newLeg.customAction}
                    onChange={e => setNewLeg(p => ({ ...p, customAction: e.target.value }))}
                    placeholder="e.g. offsides, throw-ins"
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}
              {getGameTargetKind(newLeg.gameAction) === 'over_under' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Game Target</Label>
                  <select
                    value={newLeg.target ? `${newLeg.overUnder}:${newLeg.target}` : ''}
                    onChange={e => {
                      if (!e.target.value) {
                        setNewLeg(p => ({ ...p, target: '' }))
                        return
                      }
                      const [overUnder, target] = e.target.value.split(':')
                      setNewLeg(p => ({ ...p, overUnder: overUnder as LegOverUnder, target }))
                    }}
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Select over/under target</option>
                    {(['over', 'under'] as LegOverUnder[]).flatMap(overUnder =>
                      getGameTargetLines(newLeg.gameAction).map(line => (
                        <option key={`game-${newLeg.gameAction}-${overUnder}-${line}`} value={`${overUnder}:${line}`}>
                          {getOverUnderLabel(overUnder)} {line}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
              {getGameTargetKind(newLeg.gameAction) === 'yes_no' && (
                <div>
                  <Label style={{ display: 'block', marginBottom: 6 }}>Outcome</Label>
                  <select
                    value={newLeg.outcome}
                    onChange={e => setNewLeg(p => ({ ...p, outcome: e.target.value }))}
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 4,
                      padding: '10px 12px',
                      fontFamily: SF,
                      fontSize: 14,
                      color: C.white,
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Select outcome</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              )}
            </>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={newLeg.odds}
              onChange={e => setNewLeg(p => ({ ...p, odds: e.target.value }))}
              placeholder="Odds optional now (e.g. +150, 5/2, 2.50)"
              style={{
                flex: 1,
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '10px 12px',
                fontFamily: SF,
                fontSize: 14,
                color: C.white,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            <button
              onClick={handleAddLeg}
              disabled={playerPickBlocked}
              style={{
                padding: '10px 16px',
                background: playerPickBlocked ? C.surface2 : C.lime,
                border: 'none',
                borderRadius: 4,
                cursor: playerPickBlocked ? 'not-allowed' : 'pointer',
                fontFamily: SF,
                fontWeight: 700,
                fontSize: 12,
                color: playerPickBlocked ? C.mutedAlt : C.limeDark,
                letterSpacing: '0.96px',
              }}
            >
              ADD
            </button>
          </div>
          {manualError && (
            <div
              style={{
                background: C.redDark,
                border: `1px solid ${C.red}`,
                borderRadius: 4,
                padding: '8px 10px',
              }}
            >
              <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{manualError}</span>
            </div>
          )}
          <span style={{ fontFamily: SF, fontSize: 11, color: C.mutedAlt }}>
            Add the leg first, then edit odds below anytime.
          </span>
        </div>
      )}

      <div style={{ margin: '0 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {legs.length === 0 && !addingLeg && phase !== 'parsing' && (
          <div
            style={{
              background: C.surface,
              border: `1px dashed ${C.border}`,
              borderRadius: 4,
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontFamily: SF, fontSize: 13, color: '#656464' }}>
              Upload a screenshot or add legs manually
            </span>
          </div>
        )}

        {legs.map((leg, i) => (
          <div
            key={i}
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SF, fontSize: 14, color: C.white, marginBottom: 2 }}>{leg.text}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Label style={{ color: C.mutedAlt }}>{leg.odds || 'N/A'}</Label>
                <Label style={{ color: C.mutedAlt }}>{leg.pickType ?? (leg.tracking ? 'player' : 'team')}</Label>
                {leg.teamCode && <Label style={{ color: C.mutedAlt }}>{leg.teamCode}</Label>}
                {leg.needsReview && <Label style={{ color: C.red }}>REVIEW</Label>}
                {leg.locked && <Label style={{ color: C.lime }}>LOCKED</Label>}
              </div>
              {(() => {
                const detail = formatLegPreviewDetail(leg)
                return detail ? (
                  <div style={{ marginTop: 6 }}>
                    <Label style={{ color: C.mutedAlt }}>{detail}</Label>
                  </div>
                ) : null
              })()}
            </div>
            <button
              onClick={() =>
                setLegs(prev =>
                  prev.map((l, idx) =>
                    idx === i
                      ? { ...l, status: l.status === 'pending' ? 'hit' : l.status === 'hit' ? 'miss' : 'pending' }
                      : l
                  )
                )
              }
              style={{
                background: leg.status === 'hit' ? C.successDark : leg.status === 'miss' ? C.redDark : C.surface2,
                border: `1px solid ${leg.status === 'hit' ? C.borderAccent : leg.status === 'miss' ? C.red : C.border}`,
                borderRadius: 4,
                padding: '4px 8px',
                cursor: 'pointer',
                fontFamily: SF,
                fontSize: 11,
                color: leg.status === 'hit' ? C.lime : leg.status === 'miss' ? C.red : C.mutedAlt,
                letterSpacing: '0.5px',
              }}
            >
              {leg.status.toUpperCase()}
            </button>
            <input
              value={leg.odds}
              onChange={(event) => {
                const next = event.target.value
                setLegs(prev => prev.map((entry, idx) => (idx === i ? { ...entry, odds: next } : entry)))
              }}
              onBlur={() => {
                setLegs(prev => prev.map((entry, idx) => (idx === i ? { ...entry, odds: normalizeOddsInput(entry.odds) } : entry)))
              }}
              placeholder="Odds"
              style={{
                width: 88,
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 4,
                padding: '6px 8px',
                fontFamily: SF,
                fontSize: 12,
                color: C.white,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            <button
              onClick={() => setLegs(prev => prev.filter((_, idx) => idx !== i))}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.red, fontSize: 14 }}
            >
              ✕
            </button>
          </div>
        ))}

        {legs.length > 0 && (
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              height: 52,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 16px',
            }}
          >
            <span style={{ fontFamily: SF, fontSize: 13, color: C.mutedAlt }}>{legs.length}-leg parlay</span>
            <span style={{ fontFamily: SF, fontWeight: 700, fontSize: 24, color: C.lime }}>x{mult.toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* Wager */}
      <div style={{ margin: '16px 24px 0' }}>
        <Label style={{ display: 'block', marginBottom: 8 }}>WAGER (OPTIONAL)</Label>
        <div
          style={{
            background: C.card,
            border: `1px solid ${wager ? C.borderAccent : C.border}`,
            borderRadius: 4,
            padding: '11px 16px',
          }}
        >
          <input
            value={wager}
            onChange={e => setWager(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0.00"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 20,
              color: C.white,
              boxSizing: 'border-box',
            }}
          />
        </div>
        {wager && legs.length > 0 && (
          <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, marginTop: 6 }}>
            Potential return:{' '}
            <span style={{ color: C.lime }}>${(parseFloat(wager) * mult).toFixed(2)}</span>
          </p>
        )}
      </div>

      {/* Final odds override */}
      <div style={{ margin: '16px 24px 0' }}>
        <Label style={{ display: 'block', marginBottom: 8 }}>FINAL PARLAY ODDS (OPTIONAL)</Label>
        <div
          style={{
            background: C.card,
            border: `1px solid ${finalOdds ? C.borderAccent : C.border}`,
            borderRadius: 4,
            padding: '11px 16px',
          }}
        >
          <input
            value={finalOdds}
            onChange={e => setFinalOdds(e.target.value)}
            onBlur={() => {
              if (!finalOdds.trim()) return
              setFinalOdds(normalizeOddsInput(finalOdds))
            }}
            placeholder="e.g. +450, 7/2, 5.50"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 18,
              color: C.white,
              boxSizing: 'border-box',
            }}
          />
        </div>
        <p style={{ fontFamily: SF, fontSize: 12, color: C.mutedAlt, marginTop: 6 }}>
          If set, this overrides leg odds for total multiplier calculations.
        </p>
      </div>

      {/* Notes */}
      <div style={{ margin: '16px 24px 0' }}>
        <Label style={{ display: 'block', marginBottom: 8 }}>ROOM NOTES (OPTIONAL)</Label>
        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            padding: 16,
          }}
        >
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Why are you taking this?"
            rows={3}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontFamily: SF,
              fontSize: 14,
              color: C.white,
              resize: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>
      </div>

      {/* Submit */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: C.bg,
          borderTop: `1px solid ${C.border}`,
          padding: '16px 24px',
        }}
      >
        <div style={{ maxWidth: 430, margin: '0 auto' }}>
          {submitError && (
            <div
              style={{
                marginBottom: 10,
                background: C.redDark,
                border: `1px solid ${C.red}`,
                borderRadius: 4,
                padding: '8px 10px',
              }}
            >
              <span style={{ fontFamily: SF, fontSize: 12, color: C.red }}>{submitError}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            style={{
              width: '100%',
              height: 48,
              background: canSubmit ? C.lime : C.surface2,
              border: 'none',
              borderRadius: 4,
              cursor: canSubmit ? 'pointer' : 'default',
              fontFamily: SF,
              fontWeight: 700,
              fontSize: 12,
              letterSpacing: '0.96px',
              color: canSubmit ? C.limeDark : C.mutedAlt,
              textTransform: 'uppercase',
              opacity: submitting ? 0.6 : 1,
              transition: 'background 150ms ease, color 150ms ease, opacity 150ms ease',
            }}
          >
            {submitting ? 'SUBMITTING...' : 'SUBMIT SLIP →'}
          </button>
        </div>
      </div>
    </div>
  )
}
