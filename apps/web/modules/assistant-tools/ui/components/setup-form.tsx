"use client"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"
import { ExternalLinkIcon, EyeIcon, EyeOffIcon } from "lucide-react"
import { useState } from "react"

import type { SetupField, ToolApp } from "../../catalog"
import {
  fieldProblem,
  maskSecret,
  readField,
  type SetupValues,
} from "../../lib/setup-fields"
import { useWords } from "../../lib/use-words"

/** Where to find what the form asks for, one short step a line. */
export const SetupGuide = ({ app }: { app: ToolApp }) => {
  const { say } = useWords()

  if (!app.guide?.length) return null

  return (
    <div className="tools-guide">
      {app.guide.length > 1 ? (
        <ol>
          {app.guide.map((step) => (
            <li key={step}>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p>{app.guide[0]}</p>
      )}
      {app.guideUrl ? (
        <Button asChild size="sm" variant="outline">
          <a href={app.guideUrl} rel="noreferrer" target="_blank">
            <span>{say("Open {app}", { app: app.name })}</span>
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        </Button>
      ) : null}
    </div>
  )
}

const SetupInput = ({
  field,
  value,
  showProblem,
  autoFocus,
  onChange,
}: {
  field: SetupField
  value: string
  showProblem: boolean
  autoFocus?: boolean
  onChange: (value: string) => void
}) => {
  const [isTouched, setIsTouched] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const id = `setup-${field.id}`
  const problem = fieldProblem(field, value)
  // While someone is still typing, half a value isn't a mistake yet.
  const shown =
    problem === "missing"
      ? showProblem
        ? "This is needed."
        : null
      : problem === "invalid" && (isTouched || showProblem)
        ? (field.invalid ?? "This doesn't look right.")
        : null

  return (
    <div>
      <label
        className="mb-1.5 block text-sm font-medium text-foreground"
        htmlFor={id}
      >
        {field.label}
      </label>
      <div className="relative">
        <Input
          aria-describedby={`${id}-hint`}
          aria-invalid={shown ? true : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          className={cn(
            "h-11",
            field.secret && "pr-11",
            field.suffix && "pr-40"
          )}
          id={id}
          onBlur={() => {
            setIsTouched(true)
            // A pasted address collapses to the part that belongs here.
            const found = field.suffix ? readField(field, value) : null
            if (found?.[field.id]) onChange(found[field.id]!)
          }}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          spellCheck={false}
          translate="no"
          type={field.secret && !isVisible ? "password" : "text"}
          value={value}
        />
        {field.suffix ? (
          <span className="tools-suffix" translate="no">
            {field.suffix}
          </span>
        ) : null}
        {field.secret ? (
          <button
            aria-label={isVisible ? "Hide it" : "Show it"}
            className="tools-reveal"
            onClick={() => setIsVisible((current) => !current)}
            type="button"
          >
            {isVisible ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        ) : null}
      </div>
      <div className="tools-hint mt-1.5" id={`${id}-hint`}>
        {shown ? (
          <p className="text-destructive" role="alert">
            {shown}
          </p>
        ) : field.hint ? (
          <p>{field.hint}</p>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Exactly what one app needs, in the app's own words. Anything already saved is
 * shown as a line with a Change button, so nobody pastes a key twice.
 */
export const SetupForm = ({
  fields,
  values,
  saved,
  showProblems = false,
  onChange,
}: {
  fields: SetupField[]
  values: SetupValues
  /** What is stored already, by field. */
  saved?: SetupValues
  showProblems?: boolean
  onChange: (values: SetupValues) => void
}) => {
  const [changing, setChanging] = useState<string[]>([])
  const isSaved = (field: SetupField) =>
    Boolean(saved?.[field.id]) && !changing.includes(field.id)

  return (
    <div className="space-y-5">
      {fields.map((field) =>
        isSaved(field) ? (
          <div className="tools-saved" key={field.id}>
            <span className="min-w-0 flex-1">
              <span className="tools-hint block">{field.label}</span>
              <span
                className="block truncate text-sm font-medium text-foreground"
                translate="no"
              >
                {field.secret
                  ? maskSecret(saved![field.id]!)
                  : `${saved![field.id]}${field.suffix ?? ""}`}
              </span>
            </span>
            <Button
              onClick={() => {
                setChanging((current) => [...current, field.id])
                // A key is replaced whole; an address is usually corrected.
                if (field.secret) onChange({ ...values, [field.id]: "" })
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              Change
            </Button>
          </div>
        ) : (
          <SetupInput
            autoFocus={changing.at(-1) === field.id}
            field={field}
            key={field.id}
            onChange={(value) => onChange({ ...values, [field.id]: value })}
            showProblem={showProblems}
            value={values[field.id] ?? ""}
          />
        )
      )}
    </div>
  )
}
