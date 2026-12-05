import { useEffect, useRef, useState } from "react"

import { MOTION_ENABLED, prefersReducedMotion } from "@/lib/motion"

const DURATION_MS = 1200
const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t))

/**
 * Counts a number up from 0 when its element first scrolls into view, and
 * glides between values when it changes. Returns the value as-is when the
 * motion preview is off.
 */
export function useCountUp<T extends HTMLElement>(value: number) {
  const ref = useRef<T>(null)
  const animate = MOTION_ENABLED && !prefersReducedMotion()
  const [shown, setShown] = useState(animate ? 0 : value)
  const from = useRef(0)
  const started = useRef(false)

  useEffect(() => {
    if (!animate) return
    const el = ref.current
    let frame = 0
    const run = () => {
      started.current = true
      const start = performance.now()
      const begin = from.current
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS)
        const next = begin + (value - begin) * easeOutExpo(t)
        setShown(Number.isInteger(value) ? Math.round(next) : Math.round(next * 10) / 10)
        if (t < 1) frame = requestAnimationFrame(step)
        else from.current = value
      }
      frame = requestAnimationFrame(step)
    }

    if (started.current || !el) {
      run()
      return () => cancelAnimationFrame(frame)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect()
          run()
        }
      },
      { threshold: 0.4 }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [value, animate])

  return { ref, value: animate ? shown : value }
}
