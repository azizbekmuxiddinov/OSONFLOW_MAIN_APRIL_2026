import { stepTone } from "../../lib/step-tone"
import type { NodeType } from "../../lib/types"
import { STEP_ICONS } from "../../nodes/nodeIcon"
import Icon from "../../nodes/StepIcon"

/** The small coloured tile that says what a step is and who it belongs to. */
const StepTile = ({
  type,
  size = "md",
}: {
  type: NodeType
  size?: "sm" | "md" | "lg"
}) => (
  <span className={`step-tile step-tile-${size}`} data-tone={stepTone(type)}>
    <Icon
      name={STEP_ICONS[type] ?? "component"}
      size={size === "lg" ? 18 : size === "sm" ? 13 : 15}
    />
  </span>
)

export default StepTile
