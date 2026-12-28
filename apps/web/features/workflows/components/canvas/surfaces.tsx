"use client"

import type { ComponentProps } from "react"
import { motion } from "framer-motion"

/**
 * How things open and close on the canvas.
 *
 * Menus grow out of the point that opened them and are gone sooner than they
 * came. Docked panels slide in from the edge they are docked to and leave the
 * same way. Both are springs, so opening one while it is still closing simply
 * turns it around.
 */
const MENU_IN = { type: "spring", bounce: 0.12, duration: 0.28 } as const
const MENU_OUT = { duration: 0.11, ease: [0.4, 0, 1, 1] } as const
const SHEET_IN = { type: "spring", bounce: 0, duration: 0.42 } as const
const SHEET_OUT = { duration: 0.2, ease: [0.4, 0, 1, 1] } as const

type PopProps = ComponentProps<typeof motion.section> & {
  /** Transform origin: the corner nearest whatever opened it. */
  from?: string
}

/** A menu or popover. Inside AnimatePresence it closes as well as it opens. */
export const Pop = ({ from = "top left", style, ...props }: PopProps) => (
  <motion.section
    initial={{ opacity: 0, scale: 0.92 }}
    animate={{ opacity: 1, scale: 1, transition: MENU_IN }}
    exit={{ opacity: 0, scale: 0.97, transition: MENU_OUT }}
    style={{ transformOrigin: from, ...style }}
    {...props}
  />
)

/** A panel docked to the right edge. */
export const sheetMotion = {
  initial: { opacity: 0, x: 36 },
  animate: { opacity: 1, x: 0, transition: SHEET_IN },
  exit: { opacity: 0, x: 28, transition: SHEET_OUT },
}

/** A panel docked to the bottom edge. */
export const dockMotion = {
  initial: { opacity: 0, y: 36 },
  animate: { opacity: 1, y: 0, transition: SHEET_IN },
  exit: { opacity: 0, y: 28, transition: SHEET_OUT },
}

/** The dimmed layer behind a dialog, and the dialog on it. */
export const scrimMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.18 } },
  exit: { opacity: 0, transition: { duration: 0.14 } },
}

export const dialogMotion = {
  initial: { opacity: 0, scale: 0.96, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0, transition: SHEET_IN },
  exit: { opacity: 0, scale: 0.98, y: 6, transition: MENU_OUT },
}
