import { fetchMutation } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"
import { isShopLanguage } from "@workspace/ui/lib/shop-window"

import { REVIEW_PAGE_COPY } from "@/modules/reviews/page/copy"
import { withPhotoPaths } from "@/modules/reviews/page/data"
import { ReviewForm } from "@/modules/reviews/page/review-form"
import "@/modules/reviews/page/review-page.css"
import { shopPageLanguage } from "@/modules/shop-page/data"

/**
 * Where a customer says how their order was. Opened from a chat, once, on a
 * phone; the token in the address opens this one order and nothing else.
 */

type Props = {
  params: Promise<{ token: string }>
  searchParams: Promise<{ lang?: string | string[] }>
}

const Page = async ({ params, searchParams }: Props) => {
  const [{ token }, { lang }] = await Promise.all([params, searchParams])
  const answer = await fetchMutation(api.public.reviews.open, {
    token,
  }).catch(() => ({ status: "busy" as const }))
  const page = "page" in answer && answer.page ? answer.page : null
  // The chat they came from says more about their language than their phone.
  const language = isShopLanguage(lang)
    ? lang
    : (page?.language ?? (await shopPageLanguage(undefined, "uz")))
  const copy = REVIEW_PAGE_COPY[language]

  if (!page) {
    const words =
      answer.status === "expired"
        ? copy.expired
        : answer.status === "busy"
          ? copy.busy
          : copy.gone

    return (
      <main className="review-page review-nothing" lang={language}>
        <title>{words.title}</title>
        <h1>{words.title}</h1>
        <p>{words.hint}</p>
      </main>
    )
  }

  return (
    <>
      <title>{copy.title}</title>
      <ReviewForm
        language={language}
        page={withPhotoPaths(page)}
        token={token}
      />
    </>
  )
}

export default Page
