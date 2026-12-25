import Link from "next/link"

import { appPath } from "@/lib/urls"
import { Mark } from "./mark"

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#inbox", label: "Shared inbox" },
      { href: "/#experience", label: "Live demo" },
      { href: "/#orders", label: "Orders" },
      { href: "/#builder", label: "Workflow builder" },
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
    <footer className="gx-foot" id="footer">
      <div className="gx-rail gx-foot__top">
        <Link aria-label="Osonflow home" className="gx-foot__brand" href="/">
          <Mark />
        </Link>
        {COLUMNS.map(({ title, links }) => (
          <nav aria-label={title} key={title}>
            <h2>{title}</h2>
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
      <p className="gx-rail gx-foot__legal">
        <span translate="no">© 2026 Osonflow</span>
      </p>
    </footer>
  )
}
