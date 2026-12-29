import type { ChannelProblem } from "@workspace/backend/lib/telegramChannel"

const PROBLEMS: Record<ChannelProblem | "limit" | "model", string> = {
  bad_name: "That doesn't look like a channel. Write it like @yourshop.",
  private: "This channel is private. We can only read a public one.",
  not_found: "There is no such channel. Check how the name is written.",
  not_channel: "This is a person, a bot or a group, not a channel.",
  no_preview:
    "This channel doesn't show its posts on the web, so we can't read them.",
  empty: "There are no posts in this channel yet.",
  unreachable: "Telegram didn't answer. Try again in a minute.",
  changed:
    "Telegram changed how it shows channels, and we can't read them right now. Nothing was added. You can still add products from photos.",
  limit:
    "That's 100 posts and photos today, the most we read in a day. Go on tomorrow, or add products by hand.",
  model: "The posts couldn't be read this time. Try again.",
}

export const channelProblem = (problem: string) =>
  PROBLEMS[problem as ChannelProblem] ?? PROBLEMS.unreachable
