import { cronJobs } from "convex/server"

import { internal } from "./_generated/api"

const crons = cronJobs()

// Uploads that were never sent hold a blob nothing references. Sweeping them
// keeps an abandoned composer from accumulating storage indefinitely.
crons.interval(
  "sweep orphaned chat attachments",
  { hours: 6 },
  internal.system.chatAttachments.sweepOrphans,
  {}
)

// Developer API request logs past each organization's retention period, and
// daily usage counters older than the usage chart shows.
crons.interval(
  "purge developer API logs",
  { hours: 1 },
  internal.system.developerApi.gate.purgeExpired,
  {}
)

// The week in one Telegram message for every team that asked for it, then the
// questions customers asked that the assistant could not answer — each one
// answerable by replying. 04:00 UTC is 09:00 in Tashkent.
crons.weekly(
  "weekly team digest",
  { dayOfWeek: "monday", hourUTC: 4, minuteUTC: 0 },
  (internal as any).system.teamAlerts.sendWeeklyDigests,
  {}
)

// The day in one message, for teams that asked for it. 15:00 UTC is 20:00 in
// Tashkent.
crons.daily(
  "daily earnings summary",
  { hourUTC: 15, minuteUTC: 0 },
  (internal as any).system.earnings.sendDailySummaries,
  {}
)

// Customers who bought once and went quiet. 06:00 UTC is 11:00 in Tashkent, a
// polite hour to write.
crons.daily(
  "win back quiet customers",
  { hourUTC: 6, minuteUTC: 0 },
  (internal as any).system.autopilot.sweepWinBack,
  {}
)

// Shops that let us read their Telegram channel for new products, or post one
// product a day to it. Only those due are looked up.
crons.cron(
  "telegram channels",
  "*/15 * * * *",
  internal.system.channelPosts.tick,
  {}
)

// People who opened a shop's chat, wrote nothing and never came back.
crons.daily(
  "sweep unused visitors",
  { hourUTC: 21, minuteUTC: 30 },
  internal.system.contactSessions.sweepUnused,
  {}
)

// Shops shown to visitors who never signed up, two days after they looked.
crons.interval(
  "forget previewed shops",
  { hours: 1 },
  internal.system.instantShop.forgetOld,
  {}
)

export default crons
