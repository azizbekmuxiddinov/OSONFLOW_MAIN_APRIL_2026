import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery } from "../_generated/server";
import { internal } from "../_generated/api";
import { keepVisitor } from "../lib/contactSessionIdentity";

const DAY_MS = 24 * 60 * 60 * 1000;
const SWEEP_BATCH = 100;

export const refresh = internalMutation({
  args: {
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const contactSession = await ctx.db.get(args.contactSessionId);

    if (!contactSession) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Contact session not found",
      });
    }

    if (contactSession.expiresAt < Date.now()) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Contact session expired",
      });
    }

    return await keepVisitor(ctx, contactSession);
  },
});

export const getOne = internalQuery({
  args: {
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.contactSessionId);
  },
});

/**
 * Deletes visitors who opened the chat, never wrote, and whose session ended:
 * nothing refers to them. Runs over those that ended in the last days; `from: 0`
 * goes through everything once.
 */
export const sweepUnused = internalMutation({
  args: {
    from: v.optional(v.number()),
    until: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const until = args.until ?? Date.now() - DAY_MS;
    const from = args.from ?? until - 3 * DAY_MS;
    const sessions = await ctx.db
      .query("contactSessions")
      .withIndex("by_expires_at", (q) =>
        q.gt("expiresAt", from).lt("expiresAt", until)
      )
      .take(SWEEP_BATCH);
    let deleted = 0;

    for (const session of sessions) {
      if (!session.isAnonymous || session.isRemembered) continue;

      const mine = session._id;
      const used =
        (await ctx.db
          .query("conversations")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first()) ??
        (await ctx.db
          .query("aiVoiceConversations")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first()) ??
        (await ctx.db
          .query("customerContacts")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first()) ??
        (await ctx.db
          .query("orders")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first()) ??
        (await ctx.db
          .query("bookings")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first()) ??
        (await ctx.db
          .query("siteOfferArrivals")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", mine)
          )
          .first());

      if (!used) {
        await ctx.db.delete(mine);
        deleted += 1;
      }
    }

    const last = sessions[sessions.length - 1];

    if (last && sessions.length === SWEEP_BATCH) {
      await ctx.scheduler.runAfter(
        0,
        internal.system.contactSessions.sweepUnused,
        // Rows sharing this exact millisecond are left for good; harmless.
        { from: last.expiresAt, until }
      );
    }

    return { seen: sessions.length, deleted };
  },
});
