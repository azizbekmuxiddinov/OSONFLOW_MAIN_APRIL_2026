"use client"

import { type CSSProperties } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { useStore } from "reactflow"

import Icon from "../../nodes/StepIcon"

/** Whether at least a corner of the workflow is on screen. */
const useIsLost = () =>
  useStore((state) => {
    const nodes = state.getNodes()
    const [x, y, zoom] = state.transform

    return (
      nodes.length > 0 &&
      nodes.every((node) => node.width && node.height) &&
      !nodes.some((node) => {
        const left = node.position.x * zoom + x
        const top = node.position.y * zoom + y

        return (
          left < state.width &&
          top < state.height &&
          left + (node.width ?? 0) * zoom > 0 &&
          top + (node.height ?? 0) * zoom > 0
        )
      })
    )
  })

/** A way back for somebody who has thrown the canvas too far. */
export const LostPill = ({ onReturn }: { onReturn: () => void }) => {
  const isLost = useIsLost()

  return (
    <AnimatePresence>
      {isLost ? (
        <motion.button
          type="button"
          className="lost-pill"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ type: "spring", bounce: 0, duration: 0.3 }}
          onClick={onReturn}
        >
          <Icon name="fit" size={16} />
          <span>Back to your workflow</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  )
}

export type RemoteCursor = {
  userId: string
  name: string
  color: string
  x: number
  y: number
}

/** Teammates' pointers, in canvas coordinates so they stay on what they touch. */
export const RemoteCursors = ({ cursors }: { cursors: RemoteCursor[] }) => {
  const x = useStore((state) => state.transform[0])
  const y = useStore((state) => state.transform[1])
  const zoom = useStore((state) => state.transform[2])

  return (
    <div className="remote-cursor-layer" aria-hidden>
      {cursors.map((cursor) => (
        <div
          key={cursor.userId}
          className="remote-cursor"
          style={
            {
              "--cursor-color": cursor.color,
              transform: `translate3d(${cursor.x * zoom + x}px, ${cursor.y * zoom + y}px, 0)`,
            } as CSSProperties
          }
        >
          <span className="remote-cursor-pointer" />
          <span className="remote-cursor-label">{cursor.name}</span>
        </div>
      ))}
    </div>
  )
}
