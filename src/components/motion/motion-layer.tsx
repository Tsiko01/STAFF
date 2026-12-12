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

    // Pointer events can fire several times per frame; handle only the latest.
    let frame = 0
    let pending: PointerEvent | null = null
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      pending = e
      if (!frame) frame = requestAnimationFrame(apply)
    }

    const apply = () => {
      frame = 0
      const e = pending
      if (!e) return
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
      cancelAnimationFrame(frame)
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
          { opacity: 0, transform: "translate3d(0, 14px, 0)" },
          { opacity: 1, transform: "none" },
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
  return null
}
