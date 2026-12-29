import { useMemo, useRef, useState } from "react"
import { useConvex, useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useAtomValue } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  OPEN_ORDER_FORM_TOOL,
  SCREEN_NOTE,
  VOICE_SHOP_TOOL_NAMES,
} from "@workspace/backend/lib/voiceShopTools"
import { withReachableConvexUrls } from "@workspace/ui/lib/convex-url"
import {
  agentIdAtom,
  contactSessionIdAtomFamily,
  organizationIdAtom,
} from "../atoms/widget-atoms"
import { useWidgetLanguage } from "./use-widget-words"

export type VoiceShopView = FunctionReturnType<
  typeof api.public.voiceShop.getCall
>
export type VoiceShopLine = VoiceShopView["lines"][number]

/** What the voice made of a spoken name, phone or address: a draft to check. */
export type HeardDetails = { name?: string; phone?: string; address?: string }

export type OrderDetails = { name: string; phone: string; address: string }

/** Somebody tapping + three times is told about once, not three times. */
const TELL_DELAY_MS = 700

const FAILED =
  "That did not work just now. Tell the customer briefly and offer to try again."

const heardText = (value: unknown) =>
  typeof value === "string"
    ? value.trim().slice(0, 200) || undefined
    : undefined

/**
 * Shopping during a call, the same for both voices: runs what the voice asks
 * for, keeps the screen live, and tells the voice what the customer tapped.
 */
export const useVoiceShop = ({
  provider,
  tellVoice,
  onActivity,
}: {
  provider: "openai_realtime" | "gemini_live"
  /** Hands the voice a note it reacts to out loud. */
  tellVoice: (note: string) => void
  /** Typing an address is not silence: it must not end the call. */
  onActivity: () => void
}) => {
  const convex = useConvex()
  const organizationId = useAtomValue(organizationIdAtom)
  const agentId = useAtomValue(agentIdAtom)
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const language = useWidgetLanguage()
  const open = useMutation(api.public.voiceShop.openCall)
  const run = useMutation(api.public.voiceShop.runTool)
  const place = useMutation(api.public.voiceShop.placeOrder)
  const tap = useMutation(api.public.voiceShop.tapProduct).withOptimisticUpdate(
    (store, args) => {
      const key = {
        callId: args.callId,
        contactSessionId: args.contactSessionId,
      }
      const view = store.getQuery(api.public.voiceShop.getCall, key)

      if (!view || args.quantity === undefined) {
        return
      }

      const { quantity } = args
      store.setQuery(api.public.voiceShop.getCall, key, {
        ...view,
        lines: view.lines.flatMap((line) =>
          line.productId !== args.productId ||
          line.option !== (args.option ?? null)
            ? [line]
            : quantity > 0
              ? [{ ...line, quantity }]
              : []
        ),
      })
    }
  )

  const [callId, setCallId] = useState<Id<"voiceShopCalls"> | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [heard, setHeard] = useState<HeardDetails>({})
  const [tapsInFlight, setTapsInFlight] = useState(0)
  // The voice calls back into the render its call began in, so what it needs
  // to be current lives in refs.
  const callIdRef = useRef<Id<"voiceShopCalls"> | null>(null)
  const openingRef = useRef<Promise<Id<"voiceShopCalls"> | null> | null>(null)
  const tellTimerRef = useRef<number | null>(null)

  const data = useQuery(
    api.public.voiceShop.getCall,
    callId && contactSessionId ? { callId, contactSessionId } : "skip"
  )
  const view = useMemo(
    () => (data ? withReachableConvexUrls(data) : null),
    [data]
  )
  const viewRef = useRef(view)
  viewRef.current = view

  const tell = (note: string, delay = 0) => {
    if (tellTimerRef.current !== null) {
      window.clearTimeout(tellTimerRef.current)
    }

    tellTimerRef.current = window.setTimeout(() => {
      tellTimerRef.current = null
      tellVoice(`${SCREEN_NOTE} ${note}`)
    }, delay)
  }

  const ensureCall = async () => {
    if (callIdRef.current || !organizationId || !contactSessionId) {
      return callIdRef.current
    }

    openingRef.current ??= open({
      organizationId,
      contactSessionId,
      provider,
      language,
      ...(agentId ? { agentId } : {}),
    })
      .then((id) => {
        callIdRef.current = id
        setCallId(id)
        return id
      })
      .finally(() => {
        openingRef.current = null
      })

    return await openingRef.current
  }

  const isShopTool = (name?: string) =>
    VOICE_SHOP_TOOL_NAMES.some((tool) => tool === name)

  const runTool = async (name: string, args: unknown): Promise<string> => {
    onActivity()

    try {
      const id = await ensureCall()

      if (!id || !contactSessionId) {
        return "This shop does not take orders in a call right now."
      }

      if (name === OPEN_ORDER_FORM_TOOL) {
        const said = (args ?? {}) as Record<string, unknown>
        setHeard((before) => ({
          name: heardText(said.name) ?? before.name,
          phone: heardText(said.phone) ?? before.phone,
          address: heardText(said.address) ?? before.address,
        }))
        setIsFormOpen(true)
      }

      return await run({
        callId: id,
        contactSessionId,
        name,
        args: args ?? {},
      })
    } catch {
      return FAILED
    }
  }

  const tapProduct = async (
    productId: string,
    { option, quantity }: { option?: string; quantity?: number } = {}
  ) => {
    if (!callId || !contactSessionId) return
    onActivity()
    setTapsInFlight((count) => count + 1)

    try {
      const note = await tap({
        callId,
        contactSessionId,
        productId,
        ...(option !== undefined ? { option } : {}),
        ...(quantity !== undefined ? { quantity } : {}),
      })
      if (note) tell(note, TELL_DELAY_MS)
    } catch {
      // The screen goes back to what the server holds.
    } finally {
      setTapsInFlight((count) => count - 1)
    }
  }

  const placeOrder = async (details: OrderDetails) => {
    const current = viewRef.current

    if (!callId || !contactSessionId || current?.total == null) {
      return null
    }

    onActivity()
    const result = await place({
      callId,
      contactSessionId,
      version: current.version,
      agreedTotal: current.total,
      ...details,
    })

    if (result.status === "placed") {
      setIsFormOpen(false)
      setHeard({})
      tell(
        `The customer pressed the button and the order was placed.\n\nSay exactly this to the customer, changing no word, name or number:\n${result.say}`
      )
    } else if (result.status === "changed") {
      tell(
        `The order was NOT placed.\n\nSay exactly this to the customer, changing no word, name or number:\n${result.say}`
      )
    } else if (result.status === "refused") {
      tell(
        `The order was NOT placed:\n- ${result.problems.join("\n- ")}\nTell the customer briefly.`
      )
    }

    return result
  }

  /** A new call starts empty, unless the last one left something unfinished. */
  const begin = () => {
    if (viewRef.current?.lines.length) return
    callIdRef.current = null
    setCallId(null)
    setIsFormOpen(false)
    setHeard({})
  }

  const resume = () => {
    const id = callIdRef.current
    if (!id || !contactSessionId) return

    void convex
      .query(api.public.voiceShop.resumeNote, { callId: id, contactSessionId })
      .then((note) => note && tell(note))
      .catch(() => {})
  }

  return {
    view,
    heard,
    isFormOpen: isFormOpen && Boolean(view?.lines.length),
    /** A tap is still on its way, so the total on screen may be old. */
    isSettling: tapsInFlight > 0,
    isShopTool,
    runTool,
    tapProduct,
    placeOrder,
    openForm: () => {
      onActivity()
      setIsFormOpen(true)
    },
    closeForm: () => setIsFormOpen(false),
    noteActivity: onActivity,
    begin,
    resume,
  }
}

export type VoiceShop = ReturnType<typeof useVoiceShop>
