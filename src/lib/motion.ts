// Motion & redesign.
//
// Everything (intro, cursor light, scroll reveals, spotlights, magnetic
// buttons, page transitions, redesigned surfaces) is scoped under
// `html[data-motion]`. MOTION_SHIP = true: live for everyone (people with
// "reduce motion" turned on get the new look without the movement).
// Set it to false to go back to the previous look in production; local
// development then shows an on/off toggle to preview it.
const MOTION_SHIP = true

const STORAGE_KEY = "lumen.motionPreview"

function readToggle() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off"
  } catch {
    return true
  }
}

/** True when the motion preview is active in this browser. */
export const MOTION_ENABLED = (MOTION_SHIP || import.meta.env.DEV) && readToggle()

/** Whether the preview can be toggled here (dev only). */
export const MOTION_TOGGLEABLE = import.meta.env.DEV && !MOTION_SHIP

export function setMotionPreview(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off")
  } catch {
    // ignore
  }
  window.location.reload()
}

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function hasFinePointer() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches
}

if (MOTION_ENABLED) {
  document.documentElement.dataset.motion = prefersReducedMotion() ? "reduced" : "on"
}
