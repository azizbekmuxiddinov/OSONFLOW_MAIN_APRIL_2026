/**
 * Clerk's profile screens (Organization, Your account) drawn as part of the
 * dashboard: the same borderless paper sheet as every other panel, the width
 * of the page, with section titles in the dashboard's serif.
 */
export const clerkProfileAppearance = {
  elements: {
    rootBox: "w-full!",
    cardBox:
      "w-full! max-w-none! rounded-[var(--console-radius)]! border-0! bg-card! shadow-[var(--console-shadow)]! min-h-[min(34rem,70svh)]!",
    navbar:
      // The page's own top bar already names the screen, so Clerk's repeat of
      // the title above its menu is hidden.
      "bg-transparent! border-r! border-[var(--console-hairline)]! [background-image:none]! [&_h1]:hidden! [&_h1+p]:hidden!",
    navbarButton: "rounded-lg! text-[0.875rem]!",
    scrollBox: "rounded-none! shadow-none! bg-transparent!",
    pageScrollBox: "px-6! py-6! md:px-8!",
    headerTitle:
      "font-serif! text-[1.375rem]! font-semibold! tracking-[-0.012em]!",
    profileSectionTitleText: "text-[0.875rem]! font-medium!",
    footer: "[background-image:none]! bg-transparent!",
  },
} as const
