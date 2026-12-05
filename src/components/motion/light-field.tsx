import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

type Mote = { x: number; y: number; vx: number; vy: number; r: number; phase: number }

/**
 * Drifting points of light that gather toward the pointer and link up into a
 * constellation near it. Fills its (positioned) parent.
 */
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
    const pointer = { x: -9999, y: -9999, active: false }
    let frame = 0
    let t = 0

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
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= w && pointer.y <= h
    }

    const draw = () => {
      t += 0.016
      ctx.clearRect(0, 0, w, h)

      for (const m of motes) {
        if (pointer.active) {
          const dx = pointer.x - m.x
          const dy = pointer.y - m.y
          const d = Math.hypot(dx, dy)
          if (d < 220 && d > 1) {
            const pull = (1 - d / 220) * 0.035
            m.vx += (dx / d) * pull
            m.vy += (dy / d) * pull
          }
        }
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

      // Constellation lines near the pointer.
      if (pointer.active) {
        const near = motes.filter((m) => Math.hypot(m.x - pointer.x, m.y - pointer.y) < 170)
        ctx.lineWidth = 0.8
        for (let i = 0; i < near.length; i++) {
          for (let j = i + 1; j < near.length; j++) {
            const d = Math.hypot(near[i].x - near[j].x, near[i].y - near[j].y)
            if (d < 90) {
              ctx.strokeStyle = `rgba(2, 132, 199, ${(1 - d / 90) * 0.35})`
              ctx.beginPath()
              ctx.moveTo(near[i].x, near[i].y)
              ctx.lineTo(near[j].x, near[j].y)
              ctx.stroke()
            }
          }
        }
      }

      for (const m of motes) {
        const twinkle = 0.55 + Math.sin(t * 2 + m.phase) * 0.45
        const d = pointer.active ? Math.hypot(m.x - pointer.x, m.y - pointer.y) : 9999
        const boost = d < 160 ? 1 - d / 160 : 0
        const alpha = Math.min(1, 0.25 + twinkle * 0.45 + boost * 0.6)
        const radius = m.r * (1 + boost * 1.4)
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, radius * 5)
        g.addColorStop(0, `rgba(224, 242, 254, ${alpha})`)
        g.addColorStop(0.35, `rgba(56, 189, 248, ${alpha * 0.55})`)
        g.addColorStop(1, "rgba(56, 189, 248, 0)")
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(m.x, m.y, radius * 5, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = requestAnimationFrame(draw)
    }

    resize()
    frame = requestAnimationFrame(draw)
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      window.removeEventListener("pointermove", onMove)
    }
  }, [density])

  return <canvas ref={canvas} className={cn("pointer-events-none absolute inset-0", className)} aria-hidden="true" />
}
