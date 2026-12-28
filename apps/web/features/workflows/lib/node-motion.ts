/**
 * Leaving motion for cards. React Flow unmounts a deleted node at once, so a
 * copy of the card is left in its place for a moment and shrinks away. The
 * workflow itself is already without it.
 */
export const fadeOutCards = (root: ParentNode | null, ids: string[]) => {
  const viewport = root?.querySelector(".react-flow__viewport")

  if (
    !viewport ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return
  }

  for (const id of ids) {
    const card = viewport.querySelector(
      `.react-flow__node[data-id="${CSS.escape(id)}"]`
    )

    if (!card) continue

    const ghost = card.cloneNode(true) as HTMLElement
    ghost.removeAttribute("data-id")
    ghost.removeAttribute("id")
    ghost.setAttribute("aria-hidden", "true")
    ghost.classList.add("node-leaving")
    viewport.append(ghost)

    const body = ghost.firstElementChild ?? ghost
    const leave = body.animate(
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(0.94)" },
      ],
      { duration: 170, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }
    )
    leave.finished.catch(() => undefined).finally(() => ghost.remove())
  }
}
