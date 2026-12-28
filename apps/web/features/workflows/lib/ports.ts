import { internalsSymbol, type HandleElement, type Node } from "reactflow"

/**
 * How far down a card one of its ports is, as last drawn. Null until the card
 * has been measured, or when it has no such port.
 */
export const portY = (
  node: Node | undefined,
  side: "source" | "target",
  id?: string | null
) => {
  const ports = node?.[internalsSymbol]?.handleBounds?.[side] as
    | HandleElement[]
    | null
    | undefined
  const port = id
    ? ports?.find((entry) => entry.id === id)
    : (ports?.find((entry) => !entry.id) ?? ports?.[0])

  return port ? port.y + port.height / 2 : null
}
