"use client"

import { useEffect, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import Link from "next/link"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ImportSheet } from "@/modules/product-import/ui/components/import-sheet"
import { errorText } from "@/modules/shop/lib/money"
import { ShopPageSheet } from "@/modules/shop/ui/components/shop-page-sheet"

import { savedToken } from "../../lib/api"

const Step = ({
  title,
  children,
  actions,
}: {
  title: string
  children?: React.ReactNode
  actions: React.ReactNode
}) => (
  <section className="report-panel flex flex-col items-start gap-4 px-5 py-6 sm:px-6">
    <div className="max-w-[56ch] space-y-1.5">
      <h2 className="text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em]">
        {title}
      </h2>
      <div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
    <div className="flex flex-wrap gap-2">{actions}</div>
  </section>
)

/** Somebody who saw their shop and signed up: is it theirs? */
const Claim = ({ token, onDone }: { token: string; onDone: () => void }) => {
  const found = useQuery(api.private.instantShop.look, { token })
  const claim = useMutation(api.private.instantShop.claim)
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const state = found?.state

  const take = async () => {
    setIsSaving(true)
    setProblem(null)

    try {
      await claim({ token })
      onDone()
    } catch (error) {
      setProblem(errorText(error, "Couldn't open it. Try again."))
      setIsSaving(false)
    }
  }

  useEffect(() => {
    if (state === "yours") {
      onDone()
    } else if (state === "nothing") {
      // There was no shop in that channel: only where they came from is kept.
      void claim({ token }).then(onDone, onDone)
    }
    // Only when what is known about it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  if (!found || state === "yours" || state === "nothing") {
    return null
  }

  if (state !== "ready") {
    return (
      <Step
        actions={
          <>
            <Button asChild>
              <Link href="/products">Go to products</Link>
            </Button>
            <Button onClick={onDone} variant="ghost">
              Close
            </Button>
          </>
        }
        title={
          state === "used"
            ? "This shop was already opened by another account"
            : "The preview of your shop has expired"
        }
      >
        <p>
          You can still bring your products in: open Products and choose From
          Telegram channel.
        </p>
      </Step>
    )
  }

  return (
    <Step
      actions={
        <>
          <Button disabled={isSaving} onClick={() => void take()}>
            Yes, it&apos;s mine
          </Button>
          <Button disabled={isSaving} onClick={onDone} variant="ghost">
            No, it isn&apos;t
          </Button>
        </>
      }
      title="Is this your channel?"
    >
      <p className="font-medium text-foreground" translate="no">
        {`${found.title} (@${found.channel})`}
      </p>
      <p>
        {`We'll bring ${found.products} products from it for you to check. Customers see nothing until you add them.`}
      </p>
      {problem ? (
        <p className="text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
    </Step>
  )
}

/**
 * The first step for a shop that began as a preview: check its products, then
 * open the page. Nothing at all for everybody else.
 */
export const InstantShopStep = () => {
  const pending = useQuery(api.private.instantShop.getPending, {})
  const [token, setToken] = useState<string | null>(null)
  const [open, setOpen] = useState<"products" | "page" | null>(null)

  useEffect(() => {
    // Read after mounting: the server has no such memory.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(savedToken.read())
  }, [])

  if (token) {
    return (
      <Claim
        onDone={() => {
          savedToken.write(null)
          setToken(null)
        }}
        token={token}
      />
    )
  }

  if (!pending) {
    return null
  }

  return (
    <>
      {pending.waiting > 0 ? (
        <Step
          actions={
            <Button onClick={() => setOpen("products")}>
              Check the products
            </Button>
          }
          title={
            pending.waiting === 1
              ? "Your shop is almost ready: check 1 product"
              : `Your shop is almost ready: check ${pending.waiting} products`
          }
        >
          <p>
            They come from your channel. Look at the prices, add the right ones,
            and your assistant can sell them.
          </p>
        </Step>
      ) : pending.hasProducts && !pending.hasPage ? (
        <Step
          actions={
            <Button onClick={() => setOpen("page")}>Open the shop</Button>
          }
          title="Your products are in. Open the shop"
        >
          <p>
            Choose its address and customers can order from it. The link is for
            your channel.
          </p>
        </Step>
      ) : null}
      {open === "products" ? (
        <ImportSheet
          onClose={() => setOpen(null)}
          start={{ from: "waiting", channel: pending.channel }}
        />
      ) : null}
      {open === "page" ? (
        <ShopPageSheet onClose={() => setOpen(null)} page={null} />
      ) : null}
    </>
  )
}
