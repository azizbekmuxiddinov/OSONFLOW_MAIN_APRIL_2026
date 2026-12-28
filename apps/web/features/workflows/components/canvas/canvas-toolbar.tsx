"use client"

import type { ReactNode } from "react"
import { useReactFlow, useStore } from "reactflow"

import { Hint } from "@workspace/ui/components/hint"

import Icon, { type IconName } from "../../nodes/StepIcon"

const ToolButton = ({
  icon,
  label,
  hint = label,
  keys,
  active,
  pressed,
  disabled,
  onClick,
}: {
  icon: IconName
  label: string
  /** Said in the tooltip when the label alone would not explain it. */
  hint?: string
  keys?: string[]
  active?: boolean
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
}) => (
  <Hint text={hint} keys={keys}>
    <button
      type="button"
      className={active ? "active" : ""}
      aria-label={label}
      aria-pressed={pressed}
      // Not `disabled`: a disabled button takes no pointer, so its tooltip
      // could never say why.
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
    >
      <Icon name={icon} size={18} />
    </button>
  </Hint>
)

/** Subscribes to the zoom on its own, so zooming redraws one number. */
const ZoomControls = ({ onFit }: { onFit: () => void }) => {
  const flow = useReactFlow()
  const percent = useStore((state) => Math.round(state.transform[2] * 100))

  return (
    <>
      <ToolButton
        icon="zoomOut"
        label="Zoom out"
        keys={["−"]}
        onClick={() => flow.zoomOut({ duration: 200 })}
      />
      <Hint text="Reset zoom" keys={["0"]}>
        <button
          type="button"
          className="zoom-readout"
          aria-label="Reset zoom"
          onClick={() => flow.zoomTo(1, { duration: 200 })}
        >
          {percent}%
        </button>
      </Hint>
      <ToolButton
        icon="zoomIn"
        label="Zoom in"
        keys={["+"]}
        onClick={() => flow.zoomIn({ duration: 200 })}
      />
      <ToolButton icon="fit" label="Fit canvas" keys={["F"]} onClick={onFit} />
    </>
  )
}

type CanvasToolbarProps = {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onFit: () => void
  onTidy: () => void
  navigationOpen: boolean
  onToggleNavigation: () => void
  navigationPanel: ReactNode
  isSaved: boolean
  trafficOn: boolean
  onToggleTraffic: () => void
  replayOpen: boolean
  onToggleReplay: () => void
  settingsOpen: boolean
  onToggleSettings: () => void
  libraryOpen: boolean
  onToggleLibrary: () => void
}

/** Everything about looking at the canvas rather than changing what is on it. */
const CanvasToolbar = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onFit,
  onTidy,
  navigationOpen,
  onToggleNavigation,
  navigationPanel,
  isSaved,
  trafficOn,
  onToggleTraffic,
  replayOpen,
  onToggleReplay,
  settingsOpen,
  onToggleSettings,
  libraryOpen,
  onToggleLibrary,
}: CanvasToolbarProps) => (
  <div className="bottom-tools-anchor">
    {navigationPanel}
    <nav className="bottom-tools" aria-label="Canvas tools">
      <ToolButton
        icon="undo"
        label="Undo"
        keys={["⌘", "Z"]}
        disabled={!canUndo}
        onClick={onUndo}
      />
      <ToolButton
        icon="redo"
        label="Redo"
        keys={["⇧", "⌘", "Z"]}
        disabled={!canRedo}
        onClick={onRedo}
      />
      <span className="bottom-tools-divider" aria-hidden />
      <ZoomControls onFit={onFit} />
      <ToolButton
        icon="tidy"
        label="Tidy up"
        hint="Line everything up neatly"
        keys={["T"]}
        onClick={onTidy}
      />
      <span className="bottom-tools-divider" aria-hidden />
      <ToolButton
        icon="navigation"
        label="Canvas navigation"
        hint="Trackpad or mouse"
        active={navigationOpen}
        onClick={onToggleNavigation}
      />
      <ToolButton
        icon="heat"
        label="Show traffic"
        hint={
          isSaved
            ? "Show how many conversations reached each step"
            : "Save this workflow to see its traffic."
        }
        active={trafficOn}
        pressed={trafficOn}
        disabled={!isSaved}
        onClick={onToggleTraffic}
      />
      <ToolButton
        icon="replay"
        label="Real conversations"
        hint={
          isSaved
            ? "Replay real conversations on this canvas"
            : "Save this workflow to replay conversations."
        }
        active={replayOpen}
        disabled={!isSaved}
        onClick={onToggleReplay}
      />
      <span className="bottom-tools-divider" aria-hidden />
      <ToolButton
        icon="settings"
        label="Name and description"
        active={settingsOpen}
        pressed={settingsOpen}
        onClick={onToggleSettings}
      />
      <ToolButton
        icon="library"
        label="Switch workflow"
        active={libraryOpen}
        pressed={libraryOpen}
        onClick={onToggleLibrary}
      />
    </nav>
  </div>
)

export default CanvasToolbar
