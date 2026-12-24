import { tool } from "ai"
import { internal } from "../../../_generated/api"
import {
  BOOK_TIME_TOOL,
  FIND_TIMES_TOOL,
  bookTimeSchema,
  findTimesSchema,
} from "./bookingTools"

/** For test runs: free times are looked up for real, nothing gets booked. */
export const buildSandboxBookingTools = (
  ctx: any,
  organizationId: string,
  actions: string[]
) => ({
  [FIND_TIMES_TOOL]: tool({
    description: "See which times are free to book.",
    inputSchema: findTimesSchema,
    execute: async ({ service, day }): Promise<string> =>
      await ctx.runQuery((internal as any).system.bookings.findTimes, {
        organizationId,
        service,
        day,
      }),
  }),
  [BOOK_TIME_TOOL]: tool({
    description:
      "Check one exact time (confirmed: false), or book it once the customer has agreed (confirmed: true).",
    inputSchema: bookTimeSchema,
    execute: async (): Promise<string> => {
      if (!actions.includes("booking")) {
        actions.push("booking")
      }

      return "This time is free but NOT booked yet. Show it to the customer and ask for their phone number to book it."
    },
  }),
})
