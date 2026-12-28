"use client"

import type { CSSProperties } from "react"

import Icon from "../../nodes/StepIcon"
import ColorSlider from "../color-slider"

/**
 * The colour row shared by the card menu and the wire menu: named colours to
 * press, then a slider for anything between them. It previews as it moves and
 * never closes the menu it is in, so trying three colours is three presses.
 */
const ColorSwatches = ({
  label,
  options,
  selected,
  current,
  saturation,
  lightness,
  onPick,
  onSlide,
}: {
  label: string
  options: Array<{ value: string; label: string; hex: string }>
  /** The chosen option, or null when the slider's own colour is in use. */
  selected: string | null
  current: string
  saturation: number
  lightness: number
  onPick: (value: string) => void
  onSlide: (hex: string) => void
}) => (
  <div className="color-swatches" role="group" aria-label={label}>
    <div className="color-swatches-row">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`color-swatch ${selected === option.value ? "selected" : ""}`}
          style={{ "--swatch": option.hex } as CSSProperties}
          aria-label={option.label}
          aria-pressed={selected === option.value}
          onClick={() => onPick(option.value)}
        >
          {selected === option.value ? <Icon name="check" size={13} /> : null}
        </button>
      ))}
    </div>
    <ColorSlider
      label={label}
      value={current}
      saturation={saturation}
      lightness={lightness}
      onChange={onSlide}
    />
  </div>
)

export default ColorSwatches
