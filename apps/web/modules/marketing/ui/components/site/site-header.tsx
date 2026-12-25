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
  { href: "/#orders", label: "Orders" },
  { href: "/#developers", label: "Developers" },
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
          className="gx-bar__signin"
          href={appPath("/sign-in")}
          onClick={onNavigate}
        >
          Sign in
        </Link>
        <Link
          className="gx-bar__cta"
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
        className="gx-bar__cta"
        href={appPath(orgLoaded && !organization ? "/org-selection" : "/home")}
        onClick={onNavigate}
      >
        Open dashboard
      </Link>
      <span className="gx-bar__user">
        <UserButton />
      </span>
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
    const wide = matchMedia("(min-width: 1000px)")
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
    <header className="gx-bar" data-open={open || undefined}>
      <div className="gx-rail gx-bar__row">
        <Link
          aria-label="Osonflow home"
          className="gx-brand"
          href="/"
          onClick={close}
        >
          <Mark />
          <span translate="no">Osonflow</span>
        </Link>
        <nav aria-label="Primary" className="gx-bar__links">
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
        <div className="gx-bar__end">
          <LanguageSwitcher className="gx-bar__lang" compact display="code" />
          <div className="gx-bar__account">
            <Account />
          </div>
          <button
            aria-controls="site-menu"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="gx-bar__toggle"
            onClick={() => setOpen((value) => !value)}
            ref={toggle}
            type="button"
          >
            <i />
            <i />
          </button>
        </div>
      </div>
      <div className="gx-menu" id="site-menu" inert={!open}>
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
        <div className="gx-menu__end">
          <Account onNavigate={close} />
        </div>
      </div>
    </header>
  )
}
