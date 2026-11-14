"use client"

import { memo, useLayoutEffect, useEffect, useState } from "react"
import { createPortal } from "react-dom"

import { LandingCaseStudyShowcase } from "./landing-case-study-showcase"
import { JapandiLandingNav } from "./japandi-landing-nav"
import { landingPageBodyMarkup } from "./landing-page-markup"
import { LandingScene, supportsLandingScene } from "./landing-scene"
import {
  startLandingSmoothScroll,
  wantsSmoothScroll,
} from "./landing-smooth-scroll"

declare global {
  interface Window {
    __initOsonflowLanding?: () => void
    __destroyOsonflowLanding?: () => void
    __destroyOsonflowCine?: (() => void) | null
  }
}

const LANDING_SCRIPT_ID = "osonflow-landing-main"
const LANDING_MOTION_SCRIPT_ID = "osonflow-landing-motion"
const LANDING_STYLES_ID = "osonflow-landing-styles"
const LANDING_MOTION_STYLES_ID = "osonflow-landing-motion-styles"
const LANDING_STYLES_HREF = "/landing/japandi-landing.css"
const LANDING_MOTION_STYLES_HREF = "/landing/motion.css"
const LANDING_MOTION_SCRIPT_HREF = "/landing/motion.js"
// Cine layer: scroll-scrubbed choreography on top of the motion layer.
const LANDING_CINE_SCRIPT_ID = "osonflow-landing-cine"
const LANDING_CINE_STYLES_ID = "osonflow-landing-cine-styles"
const LANDING_CINE_STYLES_HREF = "/landing/cine.css"
const LANDING_CINE_SCRIPT_HREF = "/landing/cine.js"

function ensureLandingStyles() {
  const existing = document.getElementById(LANDING_STYLES_ID)

  if (existing instanceof HTMLLinkElement) {
    return existing
  }

  document
    .querySelectorAll('link[rel="stylesheet"][href*="japandi-landing"]')
    .forEach((node) => {
      if (node.id !== LANDING_STYLES_ID) {
        node.remove()
      }
    })

  const link = document.createElement("link")
  link.id = LANDING_STYLES_ID
  link.rel = "stylesheet"
  link.href = LANDING_STYLES_HREF
  document.head.appendChild(link)
  return link
}

function ensureLandingMotionStyles() {
  const existing = document.getElementById(LANDING_MOTION_STYLES_ID)

  if (existing instanceof HTMLLinkElement) {
    return existing
  }

  document
    .querySelectorAll('link[rel="stylesheet"][href*="motion.css"]')
    .forEach((node) => {
      if (node.id !== LANDING_MOTION_STYLES_ID) {
        node.remove()
      }
    })

  const link = document.createElement("link")
  link.id = LANDING_MOTION_STYLES_ID
  link.rel = "stylesheet"
  link.href = LANDING_MOTION_STYLES_HREF
  document.head.appendChild(link)
  return link
}

// Must follow motion.css in the document: it overrides that layer's word styles.
function ensureLandingCineStyles() {
  const existing = document.getElementById(LANDING_CINE_STYLES_ID)

  if (existing instanceof HTMLLinkElement) {
    return existing
  }

  const link = document.createElement("link")
  link.id = LANDING_CINE_STYLES_ID
  link.rel = "stylesheet"
  link.href = LANDING_CINE_STYLES_HREF
  document.head.appendChild(link)
  return link
}

function destroyLandingCine() {
  window.__destroyOsonflowCine?.()
  document.getElementById(LANDING_CINE_SCRIPT_ID)?.remove()
  document.documentElement.classList.remove("ci-on", "ci-hero")
}

// Runs once motion.js has split the headlines the cine layer scrubs.
function initLandingCineScript() {
  destroyLandingCine()

  const script = document.createElement("script")
  script.id = LANDING_CINE_SCRIPT_ID
  script.src = LANDING_CINE_SCRIPT_HREF
  script.async = true
  document.body.appendChild(script)
}

function removeLandingMotionStyles() {
  document.getElementById(LANDING_CINE_STYLES_ID)?.remove()
  document.getElementById(LANDING_MOTION_STYLES_ID)?.remove()

  document
    .querySelectorAll('link[rel="stylesheet"][href*="motion.css"]')
    .forEach((node) => {
      node.remove()
    })
}

function removeLandingStyles() {
  removeLandingMotionStyles()
  document.getElementById(LANDING_STYLES_ID)?.remove()

  document
    .querySelectorAll('link[rel="stylesheet"][href*="japandi-landing"]')
    .forEach((node) => {
      node.remove()
    })
}

function destroyLandingMotionChrome() {
  document.documentElement.classList.remove("mo-on")
  document.querySelector(".mo-progress")?.remove()
  document.querySelector(".mo-top")?.remove()
}

function initLandingMotionScript() {
  const existingScript = document.getElementById(LANDING_MOTION_SCRIPT_ID)

  if (existingScript) {
    destroyLandingMotionChrome()
    existingScript.remove()
  }

  const script = document.createElement("script")
  script.id = LANDING_MOTION_SCRIPT_ID
  script.src = LANDING_MOTION_SCRIPT_HREF
  script.async = true
  script.onload = initLandingCineScript
  document.body.appendChild(script)
}

function initLandingScript() {
  const initLanding = () => {
    window.__initOsonflowLanding?.()
    initLandingMotionScript()
  }

  const existingScript = document.getElementById(LANDING_SCRIPT_ID)

  if (existingScript) {
    initLanding()
    return
  }

  const script = document.createElement("script")
  script.id = LANDING_SCRIPT_ID
  script.src = "/landing/main.js"
  script.async = true
  script.onload = initLanding
  document.body.appendChild(script)
}

function revealHeroOnly() {
  document
    .querySelectorAll(".japandi-landing .hero [data-reveal], .japandi-landing .hero .reveal")
    .forEach((element) => {
      element.classList.add("is-in")
    })
}

function landingMarkupIsReady() {
  return Boolean(document.getElementById("main"))
}

function runLandingInit() {
  if (!landingMarkupIsReady()) return
  revealHeroOnly()
  initLandingScript()
}

// The case-study showcase is portalled into #osonflow-case-study-root, which
// lives inside this markup. If React ever re-writes the container's innerHTML
// on a later render it replaces that node, leaving the portal mounted on a
// detached element and the showcase invisible. Rendering the body exactly once
// keeps the node stable for the lifetime of the page.
const LandingBody = memo(
  function LandingBody() {
    return (
      <div
        dangerouslySetInnerHTML={{ __html: landingPageBodyMarkup }}
        suppressHydrationWarning
      />
    )
  },
  () => true
)

export const HomeLandingPage = () => {
  const [caseStudyHost, setCaseStudyHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    // Before first paint: the hero lays out as the WebGL film or as the
    // classic hero, never one and then the other.
    document.documentElement.classList.toggle("gl-on", supportsLandingScene())
    ensureLandingStyles()
    ensureLandingMotionStyles()
    ensureLandingCineStyles()
    setCaseStudyHost(document.getElementById("osonflow-case-study-root"))

    const previousRestoration = history.scrollRestoration
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual"
    }

    if (!window.location.hash) {
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }

    return () => {
      removeLandingStyles()
      destroyLandingMotionChrome()
      destroyLandingCine()
      document.documentElement.classList.remove("gl-on")
      document.getElementById(LANDING_MOTION_SCRIPT_ID)?.remove()
      if ("scrollRestoration" in history) {
        history.scrollRestoration = previousRestoration || "auto"
      }
    }
  }, [])

  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo(0, 0)
    }

    setCaseStudyHost((current) =>
      current?.isConnected
        ? current
        : document.getElementById("osonflow-case-study-root")
    )

    runLandingInit()

    return () => {
      window.__destroyOsonflowLanding?.()
      destroyLandingMotionChrome()
      destroyLandingCine()
      document.getElementById(LANDING_MOTION_SCRIPT_ID)?.remove()
      document.body.style.overflow = ""
    }
  }, [])

  // Smooth wheel scrolling, for the lifetime of the homepage only: the
  // dashboard and the other marketing pages keep the browser's own.
  useEffect(() => {
    if (!wantsSmoothScroll()) return

    let stop: (() => void) | null = null
    let cancelled = false

    startLandingSmoothScroll()
      .then((stopSmoothScroll) => {
        if (cancelled) stopSmoothScroll()
        else stop = stopSmoothScroll
      })
      .catch(() => {
        // Without it the page simply scrolls natively.
      })

    return () => {
      cancelled = true
      stop?.()
    }
  }, [])

  return (
    <div className="japandi-landing">
      <JapandiLandingNav />
      <LandingScene />
      {/* Server-rendered so the page has real content before JS runs. */}
      <LandingBody />
      {caseStudyHost
        ? createPortal(<LandingCaseStudyShowcase />, caseStudyHost)
        : null}
    </div>
  )
}
