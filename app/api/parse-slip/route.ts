import type { Leg, Match } from '@/types'
import { analyzeOcrTextQuality, parseSlipFromOcrText } from '@/lib/slips/parser'
import { parseSlipWithClaude } from '@/lib/slips/claudeVision'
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

async function base64ToBlob(base64: string, mediaType: SupportedMediaType): Promise<Blob> {
  const res = await fetch(`data:${mediaType};base64,${base64}`)
  if (!res.ok) throw new Error('Invalid base64 image')
  return res.blob()
}

async function parseImageWithLlamaParse(base64: string, mediaType: SupportedMediaType): Promise<string> {
  const apiKey = readKey('LLAMA_CLOUD_API_KEY')
  if (!apiKey) throw new Error('Missing LLAMA_CLOUD_API_KEY')

  const ext = mediaType.split('/')[1] ?? 'jpg'
  const blob = await base64ToBlob(base64, mediaType)
  const uploadForm = new FormData()
  uploadForm.set('file', blob, `slip.${ext}`)

  const uploadRes = await fetch('https://api.cloud.llamaindex.ai/api/v1/parsing/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: uploadForm,
  })
  if (!uploadRes.ok) throw new Error(`LlamaParse upload failed: ${uploadRes.status}`)

  const uploadJson = (await uploadRes.json()) as { id?: string; job_id?: string }
  const id = uploadJson.id ?? uploadJson.job_id
  if (!id) throw new Error('LlamaParse upload did not return a job id')

  const resultUrl = `https://api.cloud.llamaindex.ai/api/v1/parsing/job/${id}/result/text`
  for (let attempt = 0; attempt < 12; attempt++) {
    if (attempt > 0) await new Promise<void>((r) => setTimeout(r, 1200))

    const resultRes = await fetch(resultUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })

    if (resultRes.ok) {
      const contentType = resultRes.headers.get('content-type') ?? ''
      if (contentType.includes('application/json')) {
        const data = (await resultRes.json()) as { text?: string; pages?: { text: string }[] }
        const text = data.text ?? (data.pages ?? []).map((p) => p.text).join('\n')
        if (text.trim()) return text
      } else {
        const text = await resultRes.text()
        if (text.trim()) return text
      }
    }

    if (resultRes.status !== 202 && resultRes.status !== 404 && !resultRes.ok) {
      throw new Error(`LlamaParse result failed: ${resultRes.status}`)
    }
  }

  throw new Error('LlamaParse timed out')
}

async function parseImageWithOcrSpace(base64: string, mediaType: SupportedMediaType): Promise<string> {
  const apiKey = readKey('OCR_SPACE_API_KEY') || readKey('OCRSPACE_API_KEY') || 'helloworld'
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

    // ── Step 1: OCR.space + NBA fast-path dictionary matcher ─────────────────
    // Race OCR.space with a 3s timeout. If it returns text fast enough, try the
    // NBA dictionary matcher first — no Claude needed on the happy path.
    let ocrText = ''
    let ocrProvider = 'none'

    const ocrTextPromise: Promise<void> = parseImageWithOcrSpace(base64, mediaType)
      .then(text => { ocrText = text; ocrProvider = 'ocr-space' })
      .catch(() => { /* non-fatal */ })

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

    // ── Step 2: Claude Vision ─────────────────────────────────────────────────
    try {
      const claudeResult = await parseSlipWithClaude(base64, mediaType, match, 'claude-haiku-4-5-20251001', 8000, null)
      return Response.json(finalizeSlip(claudeResult))
    } catch (haikuErr) {
      console.warn('Claude Haiku failed; trying Sonnet:', (haikuErr as Error).message)
    }

    // Wait for OCR before Sonnet attempt (OCR.space likely done by now)
    await ocrTextPromise.catch(() => {})

    try {
      const claudeResult = await parseSlipWithClaude(base64, mediaType, match, 'claude-sonnet-4-6', 12000, null)
      return Response.json(finalizeSlip(claudeResult))
    } catch (sonnetErr) {
      console.warn('Claude Sonnet failed; falling back to deterministic parser:', (sonnetErr as Error).message)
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
            reason: 'OCR extraction failed and Claude Vision was unavailable.',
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
