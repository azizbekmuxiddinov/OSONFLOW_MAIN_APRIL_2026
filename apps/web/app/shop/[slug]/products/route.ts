import { loadShopProducts } from "@/modules/shop-page/data"

/** More of a shop page's products, and its search. */
export const GET = async (
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  const { slug } = await params
  const query = new URL(request.url).searchParams

  try {
    return Response.json(
      await loadShopProducts(
        slug,
        query.get("q")?.slice(0, 80),
        query.get("cursor")
      ),
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    // A made-up cursor lands here too; there is nothing to tell apart.
    return Response.json({ error: "unavailable" }, { status: 502 })
  }
}
