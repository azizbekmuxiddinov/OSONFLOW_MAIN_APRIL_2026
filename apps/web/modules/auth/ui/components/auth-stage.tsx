"use client"

import { usePathname } from "next/navigation"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

import { Half, Lock } from "@/modules/marketing/ui/components/site/lock"

/**
 * The stage beside the form. A customer's question is waiting, and the piece
 * that fits it comes out from behind the form as the form is filled in. On
 * sign in that piece is the person signing in; on sign up it is Osonflow.
 */
type Progress = {
  /** 0 is far away, 1 is locked. */
  near: number
  /** What was entered was refused: the piece tries, and doesn't fit. */
  wrong: boolean
}

const Report = createContext<(progress: Progress | null) => void>(() => {})

/** Called by a form with how much of it is done. */
export const useAuthProgress = (near: number, wrong: boolean) => {
  const report = useContext(Report)
  useEffect(() => {
    report({ near, wrong })
  }, [near, report, wrong])
  useEffect(() => () => report(null), [report])
}

export const AuthStage = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname()
  const [progress, setProgress] = useState<Progress | null>(null)

  const signIn = pathname.startsWith("/sign-in")
  const signUp = pathname.startsWith("/sign-up")
  // Choosing a workspace comes after the form, so there it is already closed.
  const near = progress?.near ?? (signIn || signUp ? 0 : 1)

  return (
    <Report.Provider value={setProgress}>
      {children}
      <aside aria-hidden="true" className="auth-stage">
        <Lock
          data-wrong={progress?.wrong || undefined}
          key={signIn ? "in" : "up"}
        >
          <Half side="top" tone="ask">
            <p className="half__say">
              {signIn
                ? "Can I speak to someone?"
                : "Do you deliver on Sundays?"}
            </p>
          </Half>
          <div
            className="auth-stage__piece"
            style={{ "--away": 1 - near } as CSSProperties}
          >
            <Half side="bottom" tone={signIn ? "person" : "white"}>
              <p className="half__say">
                {signIn
                  ? "Yes, I'm here."
                  : "Yes. Couriers work on weekends too."}
              </p>
            </Half>
          </div>
        </Lock>
      </aside>
    </Report.Provider>
  )
}
