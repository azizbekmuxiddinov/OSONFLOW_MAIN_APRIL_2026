import type { CSSProperties } from "react"

import { getContrastingTextColor } from "@workspace/ui/lib/widget-customization"

/** The business's chat colour; one that is not a plain hex colour is ignored. */
export const shopColors = (color: string | null) => {
  const accent = color && /^#[0-9a-f]{6}$/i.test(color) ? color : "#15122b"
  const text = getContrastingTextColor(accent)
  const channels = [1, 3, 5].map((at) => parseInt(accent.slice(at, at + 2), 16))

  return {
    accent,
    text,
    // A near-black button would vanish on the dark page.
    isDark: channels.every((channel) => channel < 0x50),
    isLight: channels.every((channel) => channel > 0xd8),
  }
}

export type ShopColors = ReturnType<typeof shopColors>

export const accentStyle = ({ accent, text, isDark, isLight }: ShopColors) =>
  ({
    "--shop-accent": isLight ? "#15122b" : accent,
    "--shop-accent-text": isLight ? "#ffffff" : text,
    "--shop-accent-on-dark": isDark ? "#ffffff" : accent,
    "--shop-accent-on-dark-text": isDark ? "#111111" : text,
    "--shop-sign": accent,
    "--shop-sign-text": text,
    // The sign is a large area, so at night a black one is only a shade up
    // from the page instead of turning white with the buttons.
    "--shop-sign-on-dark": isDark ? "#232030" : accent,
    "--shop-sign-on-dark-text": isDark ? "#f5f3fb" : text,
  }) as CSSProperties
