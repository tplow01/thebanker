'use client'

import { useEffect, useRef, useState } from 'react'

interface CountUpOptions {
  /** Animation length in ms. */
  durationMs?: number
  /** Delay before the count starts (lets a row count-up begin when it lands). */
  delayMs?: number
  /** When false (reduced motion), returns the target immediately with no RAF. */
  enabled?: boolean
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * Animate a number from 0 → target over a duration with an ease-out.
 * Returns the current interpolated value; the caller formats it (e.g. `.toFixed(2)`)
 * and should render with `fontVariantNumeric: 'tabular-nums'` so digit width is stable.
 */
export function useCountUp(target: number, { durationMs = 900, delayMs = 0, enabled = true }: CountUpOptions = {}): number {
  const [value, setValue] = useState(enabled ? 0 : target)
  const rafRef = useRef<number | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!enabled) {
      setValue(target)
      return
    }

    setValue(0)
    let start = 0
    const tick = (now: number) => {
      if (!start) start = now
      const p = Math.min((now - start) / durationMs, 1)
      setValue(target * easeOutCubic(p))
      if (p < 1) rafRef.current = requestAnimationFrame(tick)
    }

    timeoutRef.current = setTimeout(() => {
      rafRef.current = requestAnimationFrame(tick)
    }, delayMs)

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [target, durationMs, delayMs, enabled])

  return value
}
