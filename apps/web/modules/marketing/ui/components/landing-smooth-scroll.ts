/**
 * Smooth scrolling for the homepage: the wheel eases the real scroll position
 * instead of stepping it, so the film glides. The page still scrolls natively
 * (scrollbar, keyboard, find-in-page and anchors work), and touch is left
 * exactly as the device does it.
 */
export function wantsSmoothScroll() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return false
  // A wheel or trackpad: touch screens already scroll with their own inertia.
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches
}

/** Starts smooth scrolling; resolves to the function that stops it. */
export async function startLandingSmoothScroll() {
  const { default: Lenis } = await import("lenis")

  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.11,
    // The demo's chat log scrolls on its own: leave it the wheel.
    allowNestedScroll: true,
    // Dialogs lock the page with `overflow: hidden`; pause while they do.
    autoToggle: true,
    anchors: { offset: -72 },
  })

  return () => lenis.destroy()
}
