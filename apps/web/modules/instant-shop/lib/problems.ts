import { channelProblem } from "@/modules/channel/lib/problems"

import type { Preview } from "./api"

const OURS: Record<string, string> = {
  changed:
    "Telegram changed how it shows channels, and we can't read them right now.",
  limit: "You've looked at several channels already. Try again in an hour.",
  busy: "Too many channels are being read right now. Try again in a while.",
  closed: "This is switched off for now. You can still sign up and start.",
  offline: "There was no answer. Check your internet and try again.",
}

/** Why there is no shop to show, and what was seen instead. */
export const previewProblem = (
  problem: string,
  preview: Preview | null
): string[] => {
  if (problem === "not_shop" && preview) {
    return [
      `We read ${preview.posts} posts. A few of them name a price, but this doesn't look like a channel that sells goods.`,
    ]
  }

  if (problem !== "no_products" || !preview) {
    return [OURS[problem] ?? channelProblem(problem)]
  }

  return [
    preview.withPhoto
      ? `We read ${preview.posts} posts, ${preview.withPhoto} of them with a photo, and found no products with a clear price in so'm.`
      : `We read ${preview.posts} posts and found no products with a photo.`,
    ...(preview.unclearPrice
      ? [
          `Posts with a price we don't take, such as dollars or several prices at once: ${preview.unclearPrice}.`,
        ]
      : []),
  ]
}
