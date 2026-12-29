import { createTool } from "@convex-dev/agent"
import z from "zod"
import { internal } from "../../../_generated/api"
import type { ActionCtx } from "../../../_generated/server"
import { waitSentences } from "../../../lib/autopilotRules"
import { sendThis, speechOf } from "../../../lib/chatSentences"
import { phoneGiven } from "../../../lib/shop"
import type { WaitResult } from "../../autopilot"
import { loadChat, type ShopChatContext } from "./shopTools"

/**
 * Telling a customer when something sold out is back. The tool exists only
 * while that automation is on and something is sold out, and whether the
 * customer agreed is read from the chat in code, never taken from the model.
 */

export const NOTIFY_WHEN_BACK_TOOL = "notify_when_back"

/** Stock moves, so an answer that used this is never reused. */
export const RESTOCK_TOOL_NAMES = [NOTIFY_WHEN_BACK_TOOL]

export const loadCanWait = async (
  ctx: Pick<ActionCtx, "runQuery">,
  organizationId: string,
  shop: ShopChatContext | null
): Promise<boolean> =>
  shop !== null &&
  (await ctx.runQuery((internal as any).system.autopilot.canWaitForProducts, {
    organizationId,
  }))

/** An answer written without the tool offers nothing, so it is kept apart. */
export const restockFingerprint = (canWait: boolean) =>
  canWait ? "|restock" : ""

export const buildRestockGuidance = () =>
  `- **Sold out:** when what they want is sold out, do not answer yet. Call **${NOTIFY_WHEN_BACK_TOOL}** with it right away and send the text it gives you. When they say yes to that, call it again: they are only noted once it says so. Never promise a date.`

const answer = (
  result: WaitResult,
  sentences: ReturnType<typeof waitSentences> | null
) => {
  switch (result.status) {
    case "offer":
      return `${result.product} is sold out. Nothing is noted yet: ask whether they want to hear when it is back.${sendThis(sentences?.offer(result.product))}`
    case "saved":
      return `Noted: they will be written to when ${result.product} is back.${result.asksPhone ? " Ask for their phone number too, and call this again with the product once they give it." : ""}${sendThis(sentences?.saved(result.product, result.asksPhone))}`
    case "already":
      return `Already noted for ${result.product}. Tell them so.${sendThis(sentences?.saved(result.product, result.asksPhone))}`
    case "phone_saved":
      return `Their phone number is noted with ${result.product}.${sendThis(sentences?.phoneSaved())}`
    case "available":
      return `${result.product} is in stock now. Tell them, and offer to take the order.`
    case "which":
      return `Ask which one they mean: ${result.choices.join(", ")}. Then call this again.`
    case "full":
      return "They are already waiting for many products. Offer to pass this to a person."
    case "off":
      return "This is not possible right now. Do not offer it."
    default:
      return "That is not on the product list."
  }
}

export const buildRestockTools = (organizationId: string) => ({
  [NOTIFY_WHEN_BACK_TOOL]: createTool({
    description:
      "For a sold out product: get the question to ask, and note the customer once they agreed to be told when it is back.",
    inputSchema: z.object({
      product: z.string().describe("The product's name exactly as listed"),
      option: z.string().optional().describe("The size or variant they want"),
    }),
    execute: async (ctx, args): Promise<string> => {
      if (!ctx.threadId) {
        return "Missing thread ID"
      }

      const chat = await loadChat(ctx, ctx.threadId)
      const phone = phoneGiven(chat)
      const result: WaitResult = await ctx.runMutation(
        (internal as any).system.autopilot.waitForProduct,
        {
          organizationId,
          threadId: ctx.threadId,
          product: args.product,
          ...(args.option?.trim() ? { option: args.option.trim() } : {}),
          ...(phone ? { phone } : {}),
          chat,
        }
      )
      const speech = speechOf(chat)

      return answer(result, speech && waitSentences(speech))
    },
  }),
})
