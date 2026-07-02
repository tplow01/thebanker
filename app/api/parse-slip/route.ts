import type { Leg, Match } from '@/types'
import { analyzeOcrTextQuality, parseSlipFromOcrText } from '@/lib/slips/parser'
import { parseSlipWithClaude, resolveUnresolvedLegs } from '@/lib/slips/claudeVision'
import { matchNbaSlip, nbaLegsToSlipLegs } from '@/lib/slips/nbaTextMatcher'
const SUPPORTED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const
type SupportedMediaType = (typeof SUPPORTED_MEDIA_TYPES)[number]

function isSupportedMediaType(mediaType: string | undefined): mediaType is SupportedMediaType {
  return SUPPORTED_MEDIA_TYPES.includes(mediaType as SupportedMediaType)
}

function normalizeOcrBlock(value: string): string {
  return value
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

function hasParsedLegs(parsed: { legs?: unknown[] }): boolean {
  return Array.isArray(parsed.legs) && parsed.legs.length > 0
}

function finalizeSlip<T extends { legs: Leg[] }>(parsed: T): T {
  const lockedAt = new Date().toISOString()
  return {
    ...parsed,
    legs: parsed.legs.map((leg) => ({
      ...leg,
      status: leg.status ?? 'pending',
      source: leg.source ?? 'ocr',
      lockedAt: leg.lockedAt ?? lockedAt,
    })),
  }
}

type OcrSpaceResponse = {
  IsErroredOnProcessing?: boolean
  ErrorMessage?: string | string[] | null
  ErrorDetails?: string | null
  OCRExitCode?: number | string
  ParsedResults?: Array<{
    FileParseExitCode?: number | string
    ParsedText?: string | null
    ErrorMessage?: string | null
    ErrorDetails?: string | null
  }>
}

function readKey(name: string): string {
  return process.env[name]?.trim().replace(/^['"]|['"]$/g, '') ?? ''
}

async function parseImageWithOcrSpace(base64: string, mediaType: SupportedMediaType): Promise<string> {
  // No shared demo key fallback — without a real key the tier is skipped entirely
  // (the demo key is heavily throttled and just burns the 3s fast-path window).
  const apiKey = readKey('OCR_SPACE_API_KEY') || readKey('OCRSPACE_API_KEY')
  if (!apiKey) throw new Error('OCR.space disabled: no OCR_SPACE_API_KEY configured')
  const body = new FormData()
  body.set('base64Image', `data:${mediaType};base64,${base64}`)
  body.set('language', 'eng')
  body.set('isOverlayRequired', 'false')
  body.set('detectOrientation', 'true')
  body.set('OCREngine', '2')

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: { apikey: apiKey },
    body,
  })
  if (!response.ok) {
    throw new Error(`OCR.space request failed with status ${response.status}`)
  }

  const payload = (await response.json()) as OcrSpaceResponse
  if (payload.IsErroredOnProcessing) {
    const error = Array.isArray(payload.ErrorMessage) ? payload.ErrorMessage.join('; ') : payload.ErrorMessage
    throw new Error(`OCR.space failed: ${error ?? payload.ErrorDetails ?? 'unknown error'}`)
  }

  const text = (payload.ParsedResults ?? [])
    .filter((entry) => String(entry.FileParseExitCode ?? '') === '1')
    .map((entry) => normalizeOcrBlock(entry.ParsedText ?? ''))
    .filter(Boolean)
    .join('\n')

  if (!text) {
    throw new Error('OCR.space returned no readable text')
  }

  return text
}

export async function POST(request: Request) {
  try {
    const { base64, mediaType, match } = (await request.json()) as {
      base64?: string
      mediaType?: string
      match?: Match
    }

    if (!base64 || !isSupportedMediaType(mediaType)) {
      return Response.json({ error: 'Unsupported slip image' }, { status: 400 })
    }

    const parseOptions = {
      sportsbookHint: process.env.SLIP_PRIMARY_SPORTSBOOK ?? null,
      enableExtendedMarkets: process.env.SLIP_ENABLE_EXTENDED_MARKETS !== 'false',
    }

    // ── Parallel cascade ──────────────────────────────────────────────────────
    // OCR.space and Claude Haiku both start at t=0. If OCR text lands within 3s
    // and the NBA dictionary matches with high confidence, we return without
    // waiting for Claude. Otherwise Haiku is already most of the way done.
    let ocrText = ''
    let ocrProvider = 'none'
    let ocrError: string | null = null

    const ocrTextPromise: Promise<void> = parseImageWithOcrSpace(base64, mediaType)
      .then(text => { ocrText = text; ocrProvider = 'ocr-space' })
      .catch(err => { ocrError = (err as Error).message })

    const haikuState = { outcome: 'pending' as 'pending' | 'ok' | 'fail' }
    const haikuPromise = parseSlipWithClaude(base64, mediaType, match, 'claude-haiku-4-5-20251001', 8000, null)
    haikuPromise.then(() => { haikuState.outcome = 'ok' }, () => { haikuState.outcome = 'fail' })

    // Give OCR.space up to 3s to come back — it's often <1s and enables the fast path
    await Promise.race([ocrTextPromise, new Promise<void>(r => setTimeout(r, 3000))])

    if (ocrText) {
      const nbaMatch = matchNbaSlip(ocrText)
      if (nbaMatch && nbaMatch.confidence === 'high') {
        console.log(`[parse-slip] NBA fast-path: ${nbaMatch.legs.length} legs matched (${nbaMatch.sportsbook})`)
        const legs = nbaLegsToSlipLegs(nbaMatch.legs)

        // Extract wager + payout from OCR text (PrizePicks: "Entry fee $20 / To Win 12x $240")
        // Strategy: collect all explicit $N amounts, ignore $0, take smallest=wager largest=payout
        let fastWager: number | null = null
        let fastPayout: number | null = null
        if (nbaMatch.sportsbook === 'PrizePicks') {
          const dollarAmounts = [...ocrText.matchAll(/\$\s*(\d{1,6}(?:[.,]\d{1,2})?)/g)]
            .map(m => parseFloat(m[1].replace(',', '.')))
            .filter(v => v > 0)
          if (dollarAmounts.length >= 2) {
            dollarAmounts.sort((a, b) => a - b)
            fastWager = dollarAmounts[0]
            fastPayout = dollarAmounts[dollarAmounts.length - 1]
          }
        }

        return Response.json(finalizeSlip({
          sportsbook: nbaMatch.sportsbook,
          betType: 'parlay' as const,
          wager: fastWager,
          legs,
          totalOdds: null,
          potentialPayout: fastPayout,
          ocrProvider: 'nba-dictionary',
          diagnostics: {
            reason: 'NBA dictionary fast-path match',
            confidence: 'high' as const,
            unmatchedLines: nbaMatch.unmatchedBlocks,
            legDiagnostics: [],
            parsedLineCount: legs.length,
          },
        }))
      }
    }

    // ── Claude Vision: Haiku racing an early-escalated Sonnet ────────────────
    // Sonnet fires only if Haiku hasn't succeeded by t≈4s (or fails sooner), and
    // gets the OCR text as a disambiguation hint. First validated result wins.
    const haikuFailed = new Promise<void>(resolve => { haikuPromise.catch(() => resolve()) })
    const sonnetLazy = (async () => {
      await Promise.race([new Promise<void>(r => setTimeout(r, 4000)), haikuFailed])
      if (haikuState.outcome === 'ok') throw new Error('Sonnet not needed — Haiku succeeded')
      await ocrTextPromise.catch(() => {})
      return parseSlipWithClaude(base64, mediaType, match, 'claude-sonnet-4-6', 12000, ocrText || null)
    })()
    sonnetLazy.catch(() => { /* handled via Promise.any */ })

    try {
      const claudeResult = await Promise.any([haikuPromise, sonnetLazy])
      // Second pass: try to auto-define any leg the vision model left untrackable
      // (custom / needs-review) so it tracks live and is tailable. Best-effort —
      // returns the slip unchanged on any failure, and only runs when needed.
      const resolved = await resolveUnresolvedLegs(claudeResult, match)
      return Response.json(finalizeSlip(resolved))
    } catch (err) {
      const errors = err instanceof AggregateError ? err.errors.map(e => (e as Error).message).join(' | ') : (err as Error).message
      console.warn('Claude Vision failed on both models; falling back to deterministic parser:', errors)
    }

    // ── Step 3: Deterministic text parser (fallback) ───────────────────────────
    // OCR text already extracted above — use it directly if available.
    if (!ocrText) {
      return Response.json(
        {
          error: 'Could not extract text from slip image',
          legs: [],
          ocrProvider,
          diagnostics: {
            reason: ocrError
              ? `OCR extraction failed (${ocrError}) and Claude Vision was unavailable.`
              : 'OCR extraction failed and Claude Vision was unavailable.',
            confidence: 'low',
            unmatchedLines: [],
            legDiagnostics: [],
            parsedLineCount: 0,
          },
        },
        { status: 422 }
      )
    }

    const quality = analyzeOcrTextQuality(ocrText, parseOptions)
    if (!quality.ok) {
      return Response.json(
        {
          error: quality.reason,
          legs: [],
          ocrProvider,
          diagnostics: {
            reason: quality.reason,
            confidence: quality.confidence,
            ocrPreview: ocrText.slice(0, 800),
            unmatchedLines: quality.unmatchedLines,
            legDiagnostics: [],
            parsedLineCount: 0,
          },
        },
        { status: 422 }
      )
    }

    const parsed = parseSlipFromOcrText(ocrText, match, parseOptions)
    if (!hasParsedLegs(parsed)) {
      return Response.json(
        {
          error: 'No bet legs found on this slip',
          legs: [],
          ocrProvider,
          diagnostics: parsed.diagnostics,
        },
        { status: 422 }
      )
    }

    return Response.json({
      ...finalizeSlip(parsed),
      ocrProvider,
    })
  } catch (err) {
    console.error('parse-slip error:', err)
    return Response.json({ error: 'Failed to parse slip' }, { status: 500 })
  }
}
