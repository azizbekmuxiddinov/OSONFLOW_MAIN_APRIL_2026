import { ConvexError, v } from "convex/values"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import {
  addressProblem,
  MAX_ADDRESSES,
  MAX_PAGE_NAME,
} from "../lib/shopAddress"

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const pageOf = async (ctx: QueryCtx | MutationCtx, organizationId: string) =>
  await ctx.db
    .query("shopPages")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

const addressRow = async (ctx: QueryCtx | MutationCtx, slug: string) =>
  await ctx.db
    .query("shopAddresses")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique()

/** Null until the owner has set the page up. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const page = await pageOf(ctx, orgId)

    return page
      ? { slug: page.slug, name: page.name, isPublished: page.isPublished }
      : null
  },
})

export const checkAddress = query({
  args: { slug: v.string() },
  handler: async (
    ctx,
    args
  ): Promise<"free" | "yours" | "taken" | "invalid" | "reserved"> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const problem = addressProblem(args.slug)

    if (problem) {
      return problem
    }

    const owner = await addressRow(ctx, args.slug)

    return !owner ? "free" : owner.organizationId === orgId ? "yours" : "taken"
  },
})

export const save = mutation({
  args: {
    slug: v.string(),
    name: v.string(),
    isPublished: v.boolean(),
    /** The dashboard's language, for visitors whose own is not known. */
    language: v.union(v.literal("en"), v.literal("uz"), v.literal("ru")),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const slug = args.slug.trim().toLowerCase()
    const name = args.name.replace(/\s+/g, " ").trim()
    const problem = addressProblem(slug)

    if (!name || name.length > MAX_PAGE_NAME) {
      throw invalid(`Enter a shop name of up to ${MAX_PAGE_NAME} characters.`)
    }

    if (problem === "invalid") {
      throw invalid(
        "Use 3 to 40 latin letters, numbers and hyphens in the address."
      )
    }

    if (problem === "reserved") {
      throw invalid("This address can't be used. Choose another one.")
    }

    const [page, owner] = await Promise.all([
      pageOf(ctx, orgId),
      addressRow(ctx, slug),
    ])

    if (owner && owner.organizationId !== orgId) {
      throw invalid("This address is already taken.")
    }

    const now = Date.now()

    if (!owner) {
      const mine = await ctx.db
        .query("shopAddresses")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .take(MAX_ADDRESSES)

      if (page && !page.publishedAt) {
        // Nobody has ever seen the old address, so it goes back.
        for (const row of mine) {
          await ctx.db.delete(row._id)
        }
      } else if (mine.length >= MAX_ADDRESSES) {
        throw invalid(
          "You have changed the address too many times. Go back to one of your earlier ones."
        )
      }

      await ctx.db.insert("shopAddresses", {
        slug,
        organizationId: orgId,
        createdAt: now,
      })
    }

    const publishedAt =
      page?.publishedAt ?? (args.isPublished ? now : undefined)
    const fields = {
      slug,
      name,
      language: args.language,
      isPublished: args.isPublished,
      publishedAt,
      updatedAt: now,
    }

    if (page) {
      await ctx.db.patch(page._id, fields)
    } else {
      await ctx.db.insert("shopPages", { organizationId: orgId, ...fields })
    }
  },
})

export const setPublished = mutation({
  args: { isPublished: v.boolean() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const page = await pageOf(ctx, orgId)

    if (!page) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Choose an address first.",
      })
    }

    const now = Date.now()
    await ctx.db.patch(page._id, {
      isPublished: args.isPublished,
      publishedAt: page.publishedAt ?? (args.isPublished ? now : undefined),
      updatedAt: now,
    })
  },
})
