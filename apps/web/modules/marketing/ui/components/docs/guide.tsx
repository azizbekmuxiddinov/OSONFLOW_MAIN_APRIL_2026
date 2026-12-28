"use client"

import { useLanguage } from "@/lib/i18n/language-provider"
import { Clip } from "../site/clip"
import { useClipSteps } from "../site/use-clip-steps"
import { GUIDES } from "./guides"

/**
 * One job, shown and written. The step being shown fills up as the clip plays,
 * and pressing a step takes the clip to it.
 */
export const Guide = ({ name }: { name: keyof typeof GUIDES }) => {
  const { t } = useLanguage()
  const { video, step, done, onTime, jump } = useClipSteps(name)
  const steps = GUIDES[name]

  return (
    <div className="docs-guide">
      <Clip
        about={steps.map(({ title }) => t(title)).join(". ")}
        name={name}
        onTime={onTime}
        video={video}
      />
      <p className="docs-guide__note">The real product with a sample shop</p>
      <ol data-count={steps.length}>
        {steps.map(({ title, body }, index) => (
          <li key={title}>
            <button
              aria-current={step === index ? "step" : undefined}
              onClick={() => jump(index)}
              type="button"
            >
              <i
                aria-hidden="true"
                style={{
                  transform: `scaleX(${step === index ? done : 0})`,
                }}
              />
              <span aria-hidden="true">{index + 1}</span>
              <strong>{title}</strong>
              <small>{body}</small>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
