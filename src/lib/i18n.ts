import { useCallback, useSyncExternalStore } from "react"
import { flushSync } from "react-dom"

export type Lang = "ka" | "en"
/** A piece of UI text in both languages: [Georgian, English]. */
export type Text = [ka: string, en: string]

const STORAGE_KEY = "lumen.lang"

const DOCUMENT_TEXT: Record<Lang, { title: string; description: string }> = {
  ka: { title: "LUMEN · თანამშრომლების პლატფორმა", description: "LUMEN — თანამშრომლების შიდა პლატფორმა" },
  en: { title: "LUMEN · Staff platform", description: "LUMEN — internal staff platform" },
}

function readStoredLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ka"
  } catch {
    return "ka"
  }
}

let current: Lang = readStoredLang()
const listeners = new Set<() => void>()

function applyToDocument(lang: Lang) {
  document.documentElement.lang = lang
  document.title = DOCUMENT_TEXT[lang].title
  document.querySelector('meta[name="description"]')?.setAttribute("content", DOCUMENT_TEXT[lang].description)
}
applyToDocument(current)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getLang() {
  return current
}

export function setLang(lang: Lang) {
  if (lang === current) return
  current = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
  applyToDocument(lang)
  listeners.forEach((listener) => listener())
}

/** Picks the text for the current language outside React (toasts, errors, helpers). */
export function tr<T>(ka: T, en: T): T {
  return current === "en" ? en : ka
}

export function useLang() {
  return useSyncExternalStore(subscribe, getLang, getLang)
}

/** `t("ქართული", "English")` — re-renders the component when the language changes. */
export function useT() {
  const lang = useLang()
  return useCallback(<T,>(ka: T, en: T): T => (lang === "en" ? en : ka), [lang])
}

/**
 * Switches language with a circular reveal that grows from `origin` (the
 * toggle). Falls back to a soft fade where View Transitions aren't supported,
 * and to an instant swap for reduced motion.
 */
export function switchLanguage(next: Lang, origin?: { x: number; y: number }) {
  if (next === current) return
  const root = document.documentElement
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  if (reduceMotion) {
    setLang(next)
    return
  }

  if (!("startViewTransition" in document) || typeof document.startViewTransition !== "function") {
    setLang(next)
    document.body.animate(
      [
        { opacity: 0.35, filter: "blur(6px)", transform: "translateY(6px)" },
        { opacity: 1, filter: "blur(0)", transform: "none" },
      ],
      { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    )
    return
  }

  const x = origin?.x ?? window.innerWidth - 80
  const y = origin?.y ?? 28
  root.style.setProperty("--lang-x", `${x}px`)
  root.style.setProperty("--lang-y", `${y}px`)
  root.style.setProperty(
    "--lang-r",
    `${Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))}px`
  )
  root.dataset.langSwitch = next

  const transition = document.startViewTransition(() => {
    flushSync(() => setLang(next))
  })
  void transition.finished.finally(() => {
    delete root.dataset.langSwitch
  })
}
