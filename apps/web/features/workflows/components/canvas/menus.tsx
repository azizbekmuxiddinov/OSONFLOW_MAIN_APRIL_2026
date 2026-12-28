"use client"

import { useState, type ReactNode } from "react"

import { Hint } from "@workspace/ui/components/hint"

import {
  DEFAULT_EDGE_COLOR,
  edgeColorOptions,
  resolveEdgeColor,
  type WorkflowEdge,
  type WorkflowNode,
} from "../../lib/graph"
import { CANVAS_QUICK_ADD } from "../../lib/step-catalog"
import type {
  BlockColor,
  BlockNodeData,
  NodeType,
  NodeVisual,
} from "../../lib/types"
import { STEP_LABELS } from "../../nodes/nodeIcon"
import Icon, { type IconName } from "../../nodes/StepIcon"
import ColorSwatches from "./color-swatches"
import StepTile from "./step-tile"
import { Pop } from "./surfaces"

export type MenuPlacement = { x: number; y: number; from: string }

const colorOptions: Array<{ value: BlockColor; label: string; hex: string }> = [
  { value: "default", label: "Default", hex: "#ffffff" },
  { value: "blue", label: "Blue", hex: "#5b9fd7" },
  { value: "green", label: "Green", hex: "#56b365" },
  { value: "orange", label: "Orange", hex: "#dc8879" },
  { value: "purple", label: "Purple", hex: "#9a63bc" },
  { value: "rose", label: "Rose", hex: "#cb627b" },
]

const MenuRow = ({
  icon,
  tile,
  label,
  keys,
  danger,
  disabled,
  onClick,
}: {
  icon?: IconName
  tile?: NodeType
  label: string
  keys?: string
  danger?: boolean
  disabled?: boolean
  onClick: () => void
}) => (
  <button
    type="button"
    role="menuitem"
    className={`node-menu-row ${danger ? "danger" : ""}`}
    disabled={disabled}
    onClick={onClick}
  >
    {tile ? <StepTile type={tile} size="sm" /> : null}
    {icon ? <Icon name={icon} size={16} /> : null}
    <span>{label}</span>
    {keys ? <kbd className="node-menu-shortcut">{keys}</kbd> : null}
  </button>
)

const Menu = ({
  at,
  label,
  className = "",
  children,
}: {
  at: MenuPlacement
  label: string
  className?: string
  children: ReactNode
}) => (
  <Pop
    className={`node-action-menu ${className}`}
    from={at.from}
    style={{ left: at.x, top: at.y }}
    role="menu"
    aria-label={label}
    onClick={(event) => event.stopPropagation()}
    onContextMenu={(event) => event.preventDefault()}
  >
    {children}
  </Pop>
)

export const CardMenu = ({
  at,
  node,
  isCreatingComponent,
  onColor,
  onCustomColor,
  onRename,
  onCopy,
  onDuplicate,
  onSplit,
  onCreateComponent,
  onDelete,
}: {
  at: MenuPlacement
  node: WorkflowNode
  isCreatingComponent: boolean
  onColor: (color: BlockColor) => void
  onCustomColor: (hex: string) => void
  onRename: () => void
  onCopy: () => void
  onDuplicate: () => void
  onSplit: () => void
  onCreateComponent: () => void
  onDelete: () => void
}) => {
  const isStart = node.type === "start"
  const customColor = (node.data as NodeVisual).customColor
  const preset = node.data.blockColor ?? "default"
  const canSplit =
    node.type === "block" &&
    ((node.data as BlockNodeData).steps?.length ?? 0) > 1

  return (
    <Menu at={at} label="Card options">
      <ColorSwatches
        label="Block color"
        options={colorOptions}
        selected={customColor ? null : preset}
        current={
          customColor ??
          colorOptions.find((option) => option.value === preset)?.hex ??
          "#ffffff"
        }
        saturation={52}
        lightness={58}
        onPick={(value) => onColor(value as BlockColor)}
        onSlide={onCustomColor}
      />
      <div className="node-menu-separator" />
      <MenuRow icon="pencil" label="Rename" onClick={onRename} />
      {isStart ? null : (
        <>
          <MenuRow icon="copy" label="Copy" keys="⌘C" onClick={onCopy} />
          <MenuRow
            icon="duplicate"
            label="Duplicate"
            keys="⌘D"
            onClick={onDuplicate}
          />
          {canSplit ? (
            <MenuRow icon="split" label="Split block" onClick={onSplit} />
          ) : null}
          <MenuRow
            icon="component"
            label="Create component"
            disabled={isCreatingComponent}
            onClick={onCreateComponent}
          />
          <div className="node-menu-separator" />
          <MenuRow
            icon="trash"
            label="Delete"
            keys="⌫"
            danger
            onClick={onDelete}
          />
        </>
      )}
    </Menu>
  )
}

export const CanvasMenu = ({
  at,
  canPaste,
  onAddStep,
  onQuickAdd,
  onPaste,
  onSelectAll,
  onTidy,
  onFit,
  onReturnToStart,
}: {
  at: MenuPlacement
  canPaste: boolean
  onAddStep: () => void
  onQuickAdd: (type: NodeType) => void
  onPaste: () => void
  onSelectAll: () => void
  onTidy: () => void
  onFit: () => void
  onReturnToStart: () => void
}) => (
  <Menu at={at} label="Canvas actions">
    <MenuRow icon="search" label="Find a step" keys="/" onClick={onAddStep} />
    {CANVAS_QUICK_ADD.map((entry) => (
      <MenuRow
        key={entry.type}
        tile={entry.type}
        label={STEP_LABELS[entry.type]}
        keys={entry.key}
        onClick={() => onQuickAdd(entry.type)}
      />
    ))}
    <div className="node-menu-separator" />
    <MenuRow
      icon="copy"
      label="Paste"
      keys="⌘V"
      disabled={!canPaste}
      onClick={onPaste}
    />
    <MenuRow
      icon="check"
      label="Select everything"
      keys="⌘A"
      onClick={onSelectAll}
    />
    <div className="node-menu-separator" />
    <MenuRow icon="tidy" label="Tidy up" keys="T" onClick={onTidy} />
    <MenuRow icon="fit" label="Fit canvas" keys="F" onClick={onFit} />
    <MenuRow
      icon="start"
      label="Return to Start"
      keys="S"
      onClick={onReturnToStart}
    />
  </Menu>
)

/** Everything about one wire at once: its words, its colour, and its end. */
export const WireMenu = ({
  at,
  wire,
  onLabel,
  onColor,
  onInsert,
  onDelete,
  onClose,
}: {
  at: MenuPlacement
  wire: WorkflowEdge
  onLabel: (label: string) => void
  onColor: (hex: string) => void
  onInsert: () => void
  onDelete: () => void
  onClose: () => void
}) => {
  const [label, setLabel] = useState(wire.data?.label ?? "")
  const color = resolveEdgeColor(wire.data?.color)

  return (
    <Menu at={at} label="Connection actions" className="wire-menu">
      <div className="wire-menu-top">
        <input
          value={label}
          placeholder="Name this path"
          aria-label="Name this path"
          onChange={(event) => {
            setLabel(event.target.value)
            onLabel(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.stopPropagation()
              onClose()
            }
          }}
        />
        <Hint text="Add a step here">
          <button
            type="button"
            className="wire-menu-button"
            aria-label="Add a step here"
            onClick={onInsert}
          >
            <Icon name="plus" size={16} />
          </button>
        </Hint>
        <Hint text="Delete connection">
          <button
            type="button"
            className="wire-menu-button danger"
            aria-label="Delete connection"
            onClick={onDelete}
          >
            <Icon name="trash" size={16} />
          </button>
        </Hint>
      </div>
      <ColorSwatches
        label="Line color"
        options={edgeColorOptions}
        selected={
          edgeColorOptions.some((option) => option.value === color)
            ? color
            : null
        }
        current={color === DEFAULT_EDGE_COLOR ? "#ffffff" : color}
        saturation={72}
        lightness={52}
        onPick={onColor}
        onSlide={onColor}
      />
    </Menu>
  )
}
