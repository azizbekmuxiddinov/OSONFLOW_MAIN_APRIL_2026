"use client"

import { useEffect } from "react"
import { useAuth } from "@clerk/nextjs"
import { useRouter } from "next/navigation"

import { Spinner } from "@workspace/ui/components/spinner"

import { savedToken } from "../../lib/api"

/**
 * The way from the public site into the dashboard, which is another address
 * with a memory of its own. It keeps the secret here, because signing up passes
 * through pages that forget where the visitor was going; the guide picks it up.
 */
export const OpenShopView = ({ token }: { token: string | null }) => {
  const { isLoaded, isSignedIn, orgId } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (token) savedToken.write(token)
    if (!isLoaded) return

    router.replace(
      !isSignedIn
        ? "/sign-up?redirect_url=%2Fstart"
        : orgId
          ? "/start"
          : "/org-selection"
    )
  }, [isLoaded, isSignedIn, orgId, router, token])

  return (
    <main className="flex min-h-dvh items-center justify-center" id="main">
      <Spinner className="size-6 text-muted-foreground" />
    </main>
  )
}
