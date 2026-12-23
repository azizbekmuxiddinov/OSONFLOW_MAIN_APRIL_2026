"use client"

import { useEffect, useRef, useState } from "react"
import { UserButton, useOrganization, useUser } from "@clerk/nextjs"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { LanguageSwitcher } from "@/components/i18n/language-switcher"
import { appPath } from "@/lib/urls"
import { Mark } from "./mark"

const LINKS = [
  { href: "/#experience", label: "Live demo" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/docs", label: "Docs" },
]

function Account({ onNavigate }: { onNavigate?: () => void }) {
  const { isLoaded, isSignedIn } = useUser()
  const { isLoaded: orgLoaded, organization } = useOrganization()

  if (!isLoaded || !isSignedIn) {
    return (
      <>
        <Link
          className="head__signin"
          href={appPath("/sign-in")}
          onClick={onNavigate}
        >
          Sign in
        </Link>
        <Link
          className="btn2 btn2--ultra"
          href={appPath("/sign-up")}
          onClick={onNavigate}
        >
          Start free
        </Link>
      </>
    )
  }

  return (
    <>
      <Link
        className="btn2 btn2--ultra"
        href={appPath(orgLoaded && !organization ? "/org-selection" : "/home")}
        onClick={onNavigate}
      >
        Open dashboard
      </Link>
      <UserButton />
    </>
  )
}

export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  // On the homepage a section link stays a bare hash, so it scrolls.
  const resolve = (href: string) =>
    pathname === "/" && href.startsWith("/#") ? href.slice(1) : href
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = "hidden"
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      toggle.current?.focus()
    }
    const wide = matchMedia("(min-width: 960px)")
    const onWide = () => wide.matches && setOpen(false)
    addEventListener("keydown", onKey)
    wide.addEventListener("change", onWide)
    return () => {
      document.body.style.overflow = ""
      removeEventListener("keydown", onKey)
      wide.removeEventListener("change", onWide)
    }
  }, [open])

  return (
    <header className="head" data-open={open || undefined}>
      <div className="head__bar">
        <Link
          aria-label="Osonflow home"
          className="head__brand"
          href="/"
          onClick={close}
        >
          <Mark />
          <span translate="no">Osonflow</span>
        </Link>
        <nav aria-label="Primary" className="head__links">
          {LINKS.map(({ href, label }) => (
            <Link
              aria-current={href === pathname ? "page" : undefined}
              href={resolve(href)}
              key={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="head__end">
          <LanguageSwitcher className="head__lang" compact display="code" />
          <div className="head__account">
            <Account />
          </div>
          <button
            aria-controls="site-menu"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="head__toggle"
            onClick={() => setOpen((value) => !value)}
            ref={toggle}
            type="button"
          >
            <i />
            <i />
          </button>
        </div>
      </div>
      <div className="head__panel" id="site-menu" inert={!open}>
        <nav aria-label="Mobile">
          {LINKS.map(({ href, label }, i) => (
            <Link
              href={resolve(href)}
              key={href}
              onClick={close}
              style={{ transitionDelay: open ? `${80 + i * 60}ms` : "0ms" }}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="head__panel-end">
          <Account onNavigate={close} />
        </div>
      </div>
    </header>
  )
}
