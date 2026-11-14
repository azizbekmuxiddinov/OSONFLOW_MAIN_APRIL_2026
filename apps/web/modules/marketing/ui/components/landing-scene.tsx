"use client"

import { useEffect, useRef } from "react"

import type { LandingScene as LandingSceneHandle } from "./landing-scene-engine"

/**
 * Whether this visitor gets the WebGL landing. Decided before first paint so
 * the hero lays out once: with the scene it is a pinned film, without it the
 * classic centred hero.
 */
export function supportsLandingScene() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  // The film pins with position: sticky, which needs the landing root to clip
  // rather than hide its horizontal overflow.
  if (!window.CSS?.supports?.("overflow", "clip")) return false

  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection
  if (connection?.saveData) return false

  try {
    const probe = document.createElement("canvas")
    return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"))
  } catch {
    return false
  }
}

/** Fixed canvas and ground behind the page. three.js loads only when used. */
export function LandingScene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const root = canvas?.closest<HTMLElement>(".japandi-landing")
    const html = document.documentElement
    if (!canvas || !root || !html.classList.contains("gl-on")) return

    let scene: LandingSceneHandle | null = null
    let cancelled = false

    // Without the scene the film would be an empty stage: fall back to the
    // classic hero and let cine.js re-measure for it.
    const fallBack = () => {
      html.classList.remove("gl-on")
      window.dispatchEvent(new Event("resize"))
    }

    import("./landing-scene-engine")
      .then(({ createLandingScene }) => {
        if (cancelled) return
        try {
          scene = createLandingScene(canvas, root)
          canvas.classList.add("is-ready")
          // the hero's flat poster of the mark steps aside for the real one
          html.classList.add("gl-ready")
        } catch {
          fallBack()
        }
      })
      .catch(fallBack)

    return () => {
      cancelled = true
      canvas.classList.remove("is-ready")
      html.classList.remove("gl-ready")
      scene?.destroy()
    }
  }, [])

  return (
    <>
      <div className="gl-ground" aria-hidden="true" />
      <canvas ref={canvasRef} className="gl-canvas" aria-hidden="true" />
    </>
  )
}
