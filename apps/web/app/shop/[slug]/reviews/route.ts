import { loadProductReviews } from "@/modules/shop-page/data"

/** What buyers said about one product: the newest few, or `all`. */
export const GET = async (
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  const { slug } = await params
  const query = new URL(request.url).searchParams

  try {
    return Response.json(
      await loadProductReviews(
        slug,
        query.get("p")?.slice(0, 64) ?? "",
        query.has("all")
      ),
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 })
  }
}
