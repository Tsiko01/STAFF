import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router"

import { hasFinePointer, prefersReducedMotion } from "@/lib/motion"

// =============================================================================
// Motion layer — mounted once (inside the router) when the preview is on.
// One set of passive, delegated listeners drives every effect, so pages don't
// need to know about any of it: they only opt in with a few data attributes.
//   data-reveal-root   children reveal as they scroll into view
//   data-parallax="n"  moves at n × scroll speed (decor layers)
//   data-tilt          3D tilt toward the pointer
// =============================================================================

const SPOT_SELECTOR =
  ".rounded-2xl.border, .rounded-3xl.border, .rounded-xl.border:not(input):not(textarea), [data-slot=card]"

// What counts as a "block" worth revealing inside a reveal root.
const REVEAL_SELECTOR = [
  "[data-reveal-root] > * > *",
  "[data-reveal-root] section",
  "[data-reveal-root] .grid > *",
  "[data-reveal-root] ul > li",
  "[data-reveal-root] ol > li",
  "[data-reveal-root] tbody > tr",
  "[data-reveal-root] [data-reveal-item]",
].join(", ")

const MAX_STAGGER = 8
const STAGGER_MS = 65

// -----------------------------------------------------------------------------
// Intro: a point of light ignites, rings ripple out, the wordmark settles, and
// the light floods open into the page. Once per browser session.
// -----------------------------------------------------------------------------
const INTRO_KEY = "lumen.introShown"
const INTRO_MS = 2300

function IntroSplash() {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem(INTRO_KEY) !== "1"
    } catch {
      return true
    }
  })
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!show) return
    try {
      sessionStorage.setItem(INTRO_KEY, "1")
    } catch {
      // ignore
    }
    document.documentElement.dataset.intro = "playing"
    const leave = window.setTimeout(() => setLeaving(true), INTRO_MS - 650)
    const done = window.setTimeout(() => setShow(false), INTRO_MS)
    return () => {
      window.clearTimeout(leave)
      window.clearTimeout(done)
    }
  }, [show])

  useEffect(() => {
    if (!show) delete document.documentElement.dataset.intro
  }, [show])

  if (!show) return null

  const skip = () => {
    setLeaving(true)
    window.setTimeout(() => setShow(false), 450)
  }

  return (
    <div
      className="lumen-intro"
      data-leaving={leaving || undefined}
      onClick={skip}
      role="presentation"
      aria-hidden="true"
    >
      <div className="lumen-intro-stage">
        <span className="lumen-intro-ring" style={{ animationDelay: "350ms" }} />
        <span className="lumen-intro-ring" style={{ animationDelay: "650ms" }} />
        <span className="lumen-intro-ring" style={{ animationDelay: "950ms" }} />
        <span className="lumen-intro-halo" />
        <span className="lumen-intro-core" />
      </div>
      <p className="lumen-intro-word">
        {"LUMEN".split("").map((ch, i) => (
          <span key={i} style={{ animationDelay: `${520 + i * 70}ms` }}>
            {ch}
          </span>
        ))}
      </p>
      <span className="lumen-intro-flood" />
    </div>
  )
}

// -----------------------------------------------------------------------------
// Cursor light: a lagging ring, a soft pool of light, and a sparkle trail.
// -----------------------------------------------------------------------------
type Spark = { x: number; y: number; vx: number; vy: number; life: number; size: number }

function CursorLight() {
  const ring = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ringEl = ring.current!
    const glowEl = glow.current!
    const cv = canvas.current!
    const ctx = cv.getContext("2d")!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      cv.width = window.innerWidth * dpr
      cv.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const ringPos = { ...target }
    const glowPos = { ...target }
    const last = { ...target }
    let visible = false
    let hovering = false
    let pressed = false
    let sparks: Spark[] = []
    let frame = 0

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      target.x = e.clientX
      target.y = e.clientY
      if (!visible) {
        visible = true
        ringPos.x = glowPos.x = last.x = e.clientX
        ringPos.y = glowPos.y = last.y = e.clientY
        document.documentElement.dataset.cursor = "on"
      }
      const el = e.target as Element | null
      const interactive = Boolean(
        el?.closest?.("a, button, [role=button], [role=radio], [role=menuitem], [role=tab], select, label, summary")
      )
      if (interactive !== hovering) {
        hovering = interactive
        ringEl.dataset.hover = interactive ? "1" : ""
      }
      // Sparkles: a few per stretch of movement.
      const dist = Math.hypot(e.clientX - last.x, e.clientY - last.y)
      if (dist > 14 && sparks.length < 70) {
        const n = Math.min(3, Math.floor(dist / 14))
        for (let i = 0; i < n; i++) {
          sparks.push({
            x: e.clientX + (Math.random() - 0.5) * 6,
            y: e.clientY + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 0.6,
            vy: Math.random() * 0.5 + 0.15,
            life: 1,
            size: Math.random() * 1.8 + 0.8,
          })
        }
        last.x = e.clientX
        last.y = e.clientY
      }
    }
    const onLeave = () => {
      visible = false
      delete document.documentElement.dataset.cursor
    }
    const onDown = () => {
      pressed = true
    }
    const onUp = () => {
      pressed = false
    }

    const tick = () => {
      ringPos.x += (target.x - ringPos.x) * 0.22
      ringPos.y += (target.y - ringPos.y) * 0.22
      glowPos.x += (target.x - glowPos.x) * 0.07
      glowPos.y += (target.y - glowPos.y) * 0.07
      const scale = (hovering ? 1.7 : 1) * (pressed ? 0.75 : 1)
      ringEl.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%) scale(${scale})`
      glowEl.style.transform = `translate3d(${glowPos.x}px, ${glowPos.y}px, 0) translate(-50%, -50%)`
      document.documentElement.style.setProperty("--cursor-x", `${glowPos.x}px`)
      document.documentElement.style.setProperty("--cursor-y", `${glowPos.y}px`)

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      if (sparks.length) {
        sparks = sparks.filter((s) => s.life > 0)
        for (const s of sparks) {
          s.x += s.vx
          s.y += s.vy
          s.life -= 0.028
          const a = Math.max(0, s.life)
          ctx.beginPath()
          ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.85})`
          ctx.shadowColor = "rgba(56, 189, 248, 0.9)"
          ctx.shadowBlur = 8
          ctx.arc(s.x, s.y, s.size * (0.4 + a * 0.6), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown, { passive: true })
    window.addEventListener("pointerup", onUp, { passive: true })
    document.documentElement.addEventListener("pointerleave", onLeave)
    window.addEventListener("resize", resize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("resize", resize)
      delete document.documentElement.dataset.cursor
    }
  }, [])

  return (
    <>
      <canvas ref={canvas} className="lumen-cursor-trail" aria-hidden="true" />
      <div ref={glow} className="lumen-cursor-glow" aria-hidden="true" />
      <div ref={ring} className="lumen-cursor-ring" aria-hidden="true" />
    </>
  )
}

// -----------------------------------------------------------------------------
// Click burst: a ring of light and a few sparks wherever you click.
// -----------------------------------------------------------------------------
function useClickBurst() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const ring = document.createElement("span")
      ring.className = "lumen-burst"
      ring.style.left = `${e.clientX}px`
      ring.style.top = `${e.clientY}px`
      document.body.appendChild(ring)
      ring
        .animate(
          [
            { transform: "translate(-50%, -50%) scale(0.2)", opacity: 0.9 },
            { transform: "translate(-50%, -50%) scale(1)", opacity: 0 },
          ],
          { duration: 620, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        )
        .finished.finally(() => ring.remove())

      for (let i = 0; i < 7; i++) {
        const p = document.createElement("span")
        p.className = "lumen-burst-spark"
        p.style.left = `${e.clientX}px`
        p.style.top = `${e.clientY}px`
        document.body.appendChild(p)
        const angle = (Math.PI * 2 * i) / 7 + Math.random() * 0.5
        const dist = 26 + Math.random() * 22
        p.animate(
          [
            { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
            {
              transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.2)`,
              opacity: 0,
            },
          ],
          { duration: 560 + Math.random() * 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        ).finished.finally(() => p.remove())
      }
    }
    window.addEventListener("pointerdown", onDown, { passive: true })
    return () => window.removeEventListener("pointerdown", onDown)
  }, [])
}

// -----------------------------------------------------------------------------
// Pointer effects: card spotlights, magnetic buttons, 3D tilt.
// -----------------------------------------------------------------------------
function usePointerEffects() {
  useEffect(() => {
    let magnet: HTMLElement | null = null
    let tilt: HTMLElement | null = null

    const releaseMagnet = () => {
      if (magnet) magnet.style.translate = ""
      magnet = null
    }
    const releaseTilt = () => {
      if (tilt) {
        tilt.style.setProperty("--tilt-x", "0deg")
        tilt.style.setProperty("--tilt-y", "0deg")
      }
      tilt = null
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      const target = e.target as Element | null
      if (!target?.closest) return

      // Spotlight follows the pointer inside cards.
      const spot = target.closest<HTMLElement>(SPOT_SELECTOR)
      if (spot) {
        const r = spot.getBoundingClientRect()
        spot.style.setProperty("--spot-x", `${e.clientX - r.left}px`)
        spot.style.setProperty("--spot-y", `${e.clientY - r.top}px`)
      }

      // Buttons lean toward the pointer.
      const button = target.closest<HTMLElement>("[data-slot=button]:not(:disabled)")
      if (button !== magnet) releaseMagnet()
      if (button) {
        magnet = button
        const r = button.getBoundingClientRect()
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
        const strength = Math.min(6, r.width / 14)
        button.style.translate = `${dx * strength}px ${dy * strength * 0.6}px`
      }

      // Tilt cards.
      const t = target.closest<HTMLElement>("[data-tilt]")
      if (t !== tilt) releaseTilt()
      if (t) {
        tilt = t
        const r = t.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width - 0.5
        const py = (e.clientY - r.top) / r.height - 0.5
        t.style.setProperty("--tilt-x", `${(-py * 7).toFixed(2)}deg`)
        t.style.setProperty("--tilt-y", `${(px * 9).toFixed(2)}deg`)
        t.style.setProperty("--tilt-glare-x", `${(px + 0.5) * 100}%`)
        t.style.setProperty("--tilt-glare-y", `${(py + 0.5) * 100}%`)
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    document.documentElement.addEventListener("pointerleave", releaseMagnet)
    return () => {
      window.removeEventListener("pointermove", onMove)
      document.documentElement.removeEventListener("pointerleave", releaseMagnet)
      releaseMagnet()
      releaseTilt()
    }
  }, [])
}

// -----------------------------------------------------------------------------
// Scroll: progress bar, "scrolled" header state, parallax layers.
// -----------------------------------------------------------------------------
function useScrollEffects() {
  useEffect(() => {
    const root = document.documentElement
    let frame = 0
    const update = () => {
      frame = 0
      const max = root.scrollHeight - window.innerHeight
      const y = window.scrollY
      root.style.setProperty("--scroll-progress", max > 0 ? String(Math.min(1, y / max)) : "0")
      if (y > 8) root.dataset.scrolled = "1"
      else delete root.dataset.scrolled
      for (const el of document.querySelectorAll<HTMLElement>("[data-parallax]")) {
        const factor = Number(el.dataset.parallax) || 0
        el.style.transform = `translate3d(0, ${(y * factor).toFixed(1)}px, 0)`
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])
}

// -----------------------------------------------------------------------------
// Scroll reveal: blocks rise and sharpen into place as they enter the viewport,
// staggered with their siblings. New content (loaded data, new rows) gets the
// same treatment automatically.
// -----------------------------------------------------------------------------
function useScrollReveal() {
  useEffect(() => {
    const finish = (el: HTMLElement) => {
      el.dataset.reveal = "done"
      el.style.removeProperty("--reveal-delay")
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const el = entry.target as HTMLElement
          io.unobserve(el)
          el.dataset.reveal = "in"
          const onEnd = (ev: AnimationEvent) => {
            if (ev.target !== el) return
            el.removeEventListener("animationend", onEnd)
            finish(el)
          }
          el.addEventListener("animationend", onEnd)
          // Safety net: never leave anything hidden.
          window.setTimeout(() => el.dataset.reveal !== "done" && finish(el), 2400)
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
    )

    let frame = 0
    const scan = () => {
      frame = 0
      const fresh = [...document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)].filter(
        (el) => !el.dataset.reveal && !el.closest("[data-no-reveal]")
      )
      const perParent = new Map<Element | null, number>()
      for (const el of fresh) {
        const rect = el.getBoundingClientRect()
        // Already scrolled past, or deep in a long list: show at once.
        const index = perParent.get(el.parentElement) ?? 0
        perParent.set(el.parentElement, index + 1)
        if (rect.bottom < 0 || index >= 14) {
          finish(el)
          continue
        }
        el.dataset.reveal = "wait"
        el.style.setProperty("--reveal-delay", `${Math.min(index, MAX_STAGGER) * STAGGER_MS}ms`)
        io.observe(el)
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(scan)
    }

    const mo = new MutationObserver(schedule)
    mo.observe(document.body, { childList: true, subtree: true })
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      mo.disconnect()
      io.disconnect()
      for (const el of document.querySelectorAll<HTMLElement>("[data-reveal]")) finish(el)
    }
  }, [])
}

// -----------------------------------------------------------------------------
// Page transitions: each route arrives with a soft rise and focus pull.
// -----------------------------------------------------------------------------
function usePageTransition() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    for (const root of document.querySelectorAll<HTMLElement>("[data-reveal-root]")) {
      root.animate(
        [
          { opacity: 0, transform: "translate3d(0, 14px, 0)", filter: "blur(6px)" },
          { opacity: 1, transform: "none", filter: "blur(0)" },
        ],
        { duration: 560, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      )
    }
  }, [pathname])
}

function ScrollProgress() {
  return <div className="lumen-scroll-progress" aria-hidden="true" />
}

/** Full motion layer. Reduced-motion users get the redesign without movement. */
export function MotionLayer() {
  const [full] = useState(() => !prefersReducedMotion())
  const [fine] = useState(() => hasFinePointer())
  return full ? <FullMotion fine={fine} /> : null
}

function FullMotion({ fine }: { fine: boolean }) {
  useScrollEffects()
  useScrollReveal()
  usePageTransition()
  useClickBurst()
  return (
    <>
      <IntroSplash />
      <ScrollProgress />
      {fine ? <FinePointerEffects /> : null}
    </>
  )
}

function FinePointerEffects() {
  usePointerEffects()
  return <CursorLight />
}
