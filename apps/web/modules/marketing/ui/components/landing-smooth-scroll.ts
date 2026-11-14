/**
 * Smooth scrolling for the homepage.
 *
 * The wheel no longer moves the page in steps: Lenis eases the real scroll
 * position toward where the wheel asked it to go, so the pinned film and every
 * scrubbed effect glide instead of ticking. The page still scrolls natively
 * (scrollbar, keyboard, find-in-page and anchors all work), and touch is left
 * exactly as the device does it.
 *
 * cine.js and motion.js look for `window.__osonflowLenis`: with it present
 * cine.js stops easing its own copy of the scroll position (the real one is
 * already eased) and anchor links travel through Lenis.
 */
import type Lenis from "lenis"

declare global {
  interface Window {
    __osonflowLenis?: Lenis | null
  }
}

export function wantsSmoothScroll() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  // A wheel or trackpad: touch screens already scroll with their own inertia.
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches
}

/** Starts smooth scrolling; resolves to the function that stops it. */
export async function startLandingSmoothScroll() {
  const { default: LenisScroll } = await import("lenis")

  const lenis = new LenisScroll({
    autoRaf: true,
    lerp: 0.11,
    // The live demo's chat log, menus and the embed dialog scroll on their
    // own: leave the wheel to them while the pointer is over them.
    allowNestedScroll: true,
    // Dialogs lock the page with `overflow: hidden`; pause while they do.
    autoToggle: true,
    // motion.js owns anchor links (it knows the nav's height).
    anchors: false,
  })

  window.__osonflowLenis = lenis
  // let cine.js notice and re-measure
  window.dispatchEvent(new Event("resize"))

  return () => {
    lenis.destroy()
    window.__osonflowLenis = null
    window.dispatchEvent(new Event("resize"))
  }
}
