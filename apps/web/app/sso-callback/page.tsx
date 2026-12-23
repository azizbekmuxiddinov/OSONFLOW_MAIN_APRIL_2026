import { AuthenticateWithRedirectCallback } from "@clerk/nextjs"

import { appPath } from "@/lib/urls"
import { Half, Lock } from "@/modules/marketing/ui/components/site/lock"
import { manrope } from "@/modules/marketing/ui/components/site/manrope"
import "@/modules/auth/ui/styles/auth.css"

export default function SsoCallbackPage() {
  return (
    <div className={`auth-page auth-wait light ${manrope.variable}`}>
      <Lock>
        <Half side="top" tone="ask" />
        <Half side="bottom" tone="white" />
      </Lock>
      <p aria-live="polite" className="auth-title" role="status">
        Signing you in…
      </p>

      <AuthenticateWithRedirectCallback
        signInFallbackRedirectUrl={appPath("/home")}
        signUpFallbackRedirectUrl={appPath("/org-selection")}
      />
      <div id="clerk-captcha" />
    </div>
  )
}
