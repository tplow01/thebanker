import type { Leg, Match } from '@/types'
import { analyzeOcrTextQuality, parseSlipFromOcrText } from '@/lib/slips/parser'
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


async function parseImageWithOcrSpace(base64: string, mediaType: SupportedMediaType): Promise<string> {
  const apiKey = process.env.OCR_SPACE_API_KEY || process.env.OCRSPACE_API_KEY || 'helloworld'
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
    const ocrText = await parseImageWithOcrSpace(base64, mediaType)
    const quality = analyzeOcrTextQuality(ocrText, parseOptions)
    if (!quality.ok) {
      return Response.json(
        {
          error: quality.reason,
          legs: [],
          ocrProvider: 'ocr-space',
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
          ocrProvider: 'ocr-space',
          diagnostics: parsed.diagnostics,
        },
        { status: 422 }
      )
    }

    return Response.json({
      ...finalizeSlip(parsed),
      ocrProvider: 'ocr-space',
    })
  } catch (err) {
    console.error('parse-slip error:', err)
    return Response.json({ error: 'Failed to parse slip' }, { status: 500 })
  }
}
