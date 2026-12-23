import type { Metadata } from "next"
import Link from "next/link"

import { SiteFrame } from "@/modules/marketing/ui/components/site/site-frame"

export const metadata: Metadata = {
  title: "Page not found",
  description:
    "That page does not exist. Head back to the Osonflow homepage or jump straight to the product, pricing, or integrations pages.",
  robots: { index: false, follow: true },
}

// Kept deliberately without the site header: this renders for unmatched routes
// on both the marketing host and the app host, so it cannot assume a session.
const PLACES = [
  { href: "/", label: "Homepage" },
  { href: "/#experience", label: "Live demo" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
  { href: "/#integrations", label: "Integrations" },
]

export default function NotFound() {
  return (
    <SiteFrame>
      <main className="lost wrap" id="main">
        <h1 className="display-1">We could not find that page.</h1>
        <p className="title-1">
          The link may be out of date, or the address may have a typo. These
          pages do exist.
        </p>
        <nav aria-label="Where to go">
          <ul>
            {PLACES.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <a className="quiet" href="mailto:support@osonflow.uz">
          Contact us
        </a>
      </main>
    </SiteFrame>
  )
}
