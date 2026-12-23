import Link from "next/link"

import { appPath } from "@/lib/urls"
import { Mark } from "./mark"

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#inbox", label: "Shared inbox" },
      { href: "/#experience", label: "Live demo" },
      { href: "/#builder", label: "Workflow builder" },
      { href: "/#channels", label: "Channels" },
      { href: "/#integrations", label: "Integrations" },
      { href: "/#pricing", label: "Pricing" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/docs", label: "Docs" },
      { href: "/docs/api", label: "API reference" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "mailto:support@osonflow.uz", label: "Contact us" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms of service" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="foot" id="footer">
      <div className="wrap foot__top">
        <div className="foot__brand">
          <Mark />
        </div>
        {COLUMNS.map(({ title, links }) => (
          <nav aria-label={title} key={title}>
            <h2 className="caption-1">{title}</h2>
            <ul>
              {links.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
              {title === "Company" ? (
                <li>
                  <Link href={appPath("/sign-in")}>Sign in</Link>
                </li>
              ) : null}
            </ul>
          </nav>
        ))}
      </div>
      <p className="wrap foot__legal caption-2">
        <span translate="no">© 2026 Osonflow</span>
      </p>
    </footer>
  )
}
