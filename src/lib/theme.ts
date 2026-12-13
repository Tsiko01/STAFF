import { useSyncExternalStore } from "react"

// Light / dark theme. The choice is saved per browser; with no saved choice the
// system setting decides. index.html applies it before first paint (no flash).
export type Theme = "light" | "dark"

const STORAGE_KEY = "lumen.theme"
const THEME_COLOR: Record<Theme, string> = { light: "#fdfcfa", dark: "#16191f" }
const media = window.matchMedia("(prefers-color-scheme: dark)")
const listeners = new Set<() => void>()

function saved(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === "light" || value === "dark" ? value : null
  } catch {
    return null
  }
}

function resolve(): Theme {
  return saved() ?? (media.matches ? "dark" : "light")
}

let current: Theme = resolve()

function apply(theme: Theme) {
  current = theme
  const root = document.documentElement
  root.classList.toggle("dark", theme === "dark")
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme])
  listeners.forEach((listener) => listener())
}

apply(current)
media.addEventListener("change", () => {
  if (!saved()) apply(resolve())
})

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // ignore
  }
  apply(theme)
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current
  )
}
