import Link from "next/link"

import { LanguageSwitcher } from "@/components/i18n/language-switcher"
import { marketingPath } from "@/lib/urls"
import { manrope } from "@/modules/marketing/ui/components/site/manrope"
import { Mark } from "@/modules/marketing/ui/components/site/mark"
import { AuthStage } from "../components/auth-stage"
import "../styles/auth.css"

export const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className={`auth-page auth-split light ${manrope.variable}`}>
      <AuthStage>
        <header className="auth-head">
          <Link
            aria-label="Osonflow home"
            className="auth-logo"
            href={marketingPath("/")}
          >
            <Mark />
            <span translate="no">Osonflow</span>
          </Link>
          <LanguageSwitcher className="auth-lang" compact display="code" />
        </header>

        <main className="auth-main">
          <div className="auth-form-shell">{children}</div>
        </main>

        <footer className="auth-legal">
          <a href={marketingPath("/privacy")}>Privacy</a>
          <a href={marketingPath("/terms")}>Terms</a>
        </footer>
      </AuthStage>
    </div>
  )
}
