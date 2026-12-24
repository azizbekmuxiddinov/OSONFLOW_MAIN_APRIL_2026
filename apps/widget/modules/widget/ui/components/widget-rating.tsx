"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { FrownIcon, MehIcon, SmileIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"

const FACES = [
  { score: "bad", icon: FrownIcon },
  { score: "okay", icon: MehIcon },
  { score: "good", icon: SmileIcon },
] as const

type Score = (typeof FACES)[number]["score"]

/** True once `until` has passed, without waiting for something else to render. */
const useHasPassed = (until: number | undefined) => {
  const [passedUntil, setPassedUntil] = useState<number | null>(null)

  useEffect(() => {
    if (until === undefined) {
      return
    }

    const timeoutId = window.setTimeout(
      () => setPassedUntil(until),
      Math.max(0, until - Date.now())
    )

    return () => window.clearTimeout(timeoutId)
  }, [until])

  return until !== undefined && passedUntil === until
}

/**
 * One quiet question under a finished chat. The server decides whether there
 * is anything to ask and in which language, so this shows nothing on its own.
 */
export const WidgetRating = ({
  conversationId,
  contactSessionId,
}: {
  conversationId: Id<"conversations">
  contactSessionId: Id<"contactSessions">
}) => {
  const rating = useQuery(api.public.ratings.getForConversation, {
    conversationId,
    contactSessionId,
  })
  const rate = useMutation(api.public.ratings.rate)
  const [tapped, setTapped] = useState<Score | null>(null)
  const [comment, setComment] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  // Only the last of several quick taps may settle what is shown.
  const latestTapRef = useRef(0)
  const answer = rating?.answer ?? null
  const isClosed = useHasPassed(answer?.changeUntil)

  if (!rating) {
    return null
  }

  const { text } = rating
  const score = tapped ?? answer?.score ?? null

  if (answer && isClosed) {
    return (
      <p className="owc-rating owc-rating-line">
        {text.yourAnswer} {text[answer.score]}
      </p>
    )
  }

  const onTap = async (next: Score) => {
    if (next === score) {
      return
    }

    const tap = ++latestTapRef.current
    setTapped(next)
    setHasFailed(false)

    try {
      await rate({ conversationId, contactSessionId, score: next })
    } catch {
      if (tap === latestTapRef.current) {
        setHasFailed(true)
      }
    } finally {
      if (tap === latestTapRef.current) {
        setTapped(null)
      }
    }
  }

  const onSend = async () => {
    const trimmed = comment.trim()

    if (!score || !trimmed || isSending) {
      return
    }

    setIsSending(true)
    setHasFailed(false)

    try {
      await rate({ conversationId, contactSessionId, score, comment: trimmed })
      setComment("")
    } catch {
      setHasFailed(true)
    } finally {
      setIsSending(false)
    }
  }

  const commentLabel = score === "bad" ? text.whatWentWrong : text.anythingElse

  return (
    <section className="owc-rating" lang={rating.language}>
      <p className="owc-rating-line" role="status">
        {!score
          ? text.question
          : answer?.comment
            ? text.commentSaved
            : text.thanks}
      </p>

      <div aria-label={text.question} className="owc-rating-faces" role="group">
        {FACES.map((face) => (
          <button
            aria-pressed={score === face.score}
            className="owc-rating-face"
            key={face.score}
            onClick={() => void onTap(face.score)}
            type="button"
          >
            <face.icon aria-hidden className="size-5" strokeWidth={1.75} />
            {text[face.score]}
          </button>
        ))}
      </div>

      {score && !answer?.comment ? (
        <form
          className="owc-rating-comment"
          onSubmit={(event) => {
            event.preventDefault()
            void onSend()
          }}
        >
          <input
            aria-label={commentLabel}
            maxLength={rating.commentMaxLength}
            onChange={(event) => setComment(event.target.value)}
            placeholder={commentLabel}
            type="text"
            value={comment}
          />
          <button disabled={!comment.trim() || isSending} type="submit">
            {text.send}
          </button>
        </form>
      ) : null}

      {hasFailed ? (
        <p className="owc-rating-failed" role="alert">
          {text.failed}
        </p>
      ) : null}
    </section>
  )
}
