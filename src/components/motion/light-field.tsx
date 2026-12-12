import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

type Mote = { x: number; y: number; vx: number; vy: number; r: number; phase: number }

/** Drifting, twinkling points of light. Fills its (positioned) parent. */
export function LightField({ className, density = 70 }: { className?: string; density?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = canvas.current!
    const host = cv.parentElement!
    const ctx = cv.getContext("2d")!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    let motes: Mote[] = []
    let frame = 0
    let t = 0
    let visible = true

    // One pre-rendered glow, stamped per mote with globalAlpha. Building a
    // gradient for every mote on every frame was the main per-frame cost.
    const SPRITE = 32
    const sprite = document.createElement("canvas")
    sprite.width = sprite.height = SPRITE * dpr
    const sctx = sprite.getContext("2d")!
    const half = (SPRITE * dpr) / 2
    const sg = sctx.createRadialGradient(half, half, 0, half, half, half)
    sg.addColorStop(0, "rgba(224, 242, 254, 1)")
    sg.addColorStop(0.35, "rgba(56, 189, 248, 0.55)")
    sg.addColorStop(1, "rgba(56, 189, 248, 0)")
    sctx.fillStyle = sg
    sctx.fillRect(0, 0, SPRITE * dpr, SPRITE * dpr)

    const seed = () => {
      const count = Math.round((density * (w * h)) / (700 * 800))
      motes = Array.from({ length: Math.max(24, count) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -(Math.random() * 0.25 + 0.05),
        r: Math.random() * 1.8 + 0.6,
        phase: Math.random() * Math.PI * 2,
      }))
    }
    const resize = () => {
      const r = host.getBoundingClientRect()
      w = r.width
      h = r.height
      cv.width = w * dpr
      cv.height = h * dpr
      cv.style.width = `${w}px`
      cv.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      seed()
    }

    const draw = () => {
      t += 0.016
      ctx.clearRect(0, 0, w, h)

      for (const m of motes) {
        m.vx *= 0.985
        m.vy = m.vy * 0.985 - 0.0015
        m.x += m.vx
        m.y += m.vy
        if (m.y < -10) {
          m.y = h + 10
          m.x = Math.random() * w
        }
        if (m.x < -10) m.x = w + 10
        if (m.x > w + 10) m.x = -10
      }

      for (const m of motes) {
        const twinkle = 0.55 + Math.sin(t * 2 + m.phase) * 0.45
        const alpha = Math.min(1, 0.25 + twinkle * 0.45)
        const size = m.r * 10
        ctx.globalAlpha = alpha
        ctx.drawImage(sprite, m.x - size / 2, m.y - size / 2, size, size)
      }
      ctx.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }

    // Only animate while on screen and the tab is visible.
    const sync = () => {
      const run = visible && !document.hidden
      if (run && !frame) frame = requestAnimationFrame(draw)
      if (!run && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    io.observe(host)
    document.addEventListener("visibilitychange", sync)
    sync()
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", sync)
    }
  }, [density])

  return <canvas ref={canvas} className={cn("pointer-events-none absolute inset-0", className)} aria-hidden="true" />
}
