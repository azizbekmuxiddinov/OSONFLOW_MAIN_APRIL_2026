import { v } from "convex/values"

/** Where an order was placed, and what brought the customer to place it. */

export const orderSourceValidator = v.union(
  v.literal("chat"),
  v.literal("voice"),
  v.literal("workflow"),
  v.literal("shop_page"),
  v.literal("telegram_app")
)

export const orderBroughtByValidator = v.union(
  v.literal("unfinished"),
  v.literal("back_in_stock"),
  v.literal("win_back"),
  v.literal("offer"),
  v.literal("comment"),
  v.literal("broadcast"),
  /** The button under a post in the shop's Telegram channel. */
  v.literal("channel")
)
