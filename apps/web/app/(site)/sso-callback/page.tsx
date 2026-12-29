import { AuthenticateWithRedirectCallback } from "@clerk/nextjs"

import { appPath } from "@/lib/urls"
import { Half, Lock } from "@/modules/marketing/ui/components/site/lock"
import { siteFonts } from "@/modules/marketing/ui/components/site/fonts"
import "@/modules/auth/ui/styles/auth.css"

export default function SsoCallbackPage() {
  return (
    <div className={`auth-page auth-wait light ${siteFonts}`}>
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
