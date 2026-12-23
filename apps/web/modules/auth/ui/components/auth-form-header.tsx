import { ArrowLeftIcon } from "lucide-react"

type AuthFormHeaderProps = {
  title: string
  /** One line, only where the title can't say what to do. */
  description?: string
  /** A way back to the previous step, above everything else. */
  onBack?: () => void
  backLabel?: string
}

export const AuthFormHeader = ({
  title,
  description,
  onBack,
  backLabel = "Back",
}: AuthFormHeaderProps) => {
  return (
    <header className="auth-form-header">
      {onBack ? (
        <button className="auth-back" onClick={onBack} type="button">
          <ArrowLeftIcon aria-hidden />
          {backLabel}
        </button>
      ) : null}
      <h1 className="auth-title">{title}</h1>
      {description ? <p className="auth-description">{description}</p> : null}
    </header>
  )
}
