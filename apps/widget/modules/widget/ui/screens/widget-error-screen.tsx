"use client"

import { useAtomValue } from "jotai"
import { AlertTriangleIcon } from "lucide-react"
import { errorMessageAtom } from "@/modules/widget/atoms/widget-atoms"
import { WidgetHeader } from "@/modules/widget/ui/components/widget-header"
import { useWidgetWords } from "../../hooks/use-widget-words"

export const WidgetErrorScreen = () => {
  // What exactly is wrong is for whoever set the widget up, so it stays small
  // and in English under a sentence the customer can read.
  const detail = useAtomValue(errorMessageAtom)
  const { words, copy } = useWidgetWords()

  return (
    <>
      <WidgetHeader className="widget-error-header">
        <p className="px-2 py-6 text-3xl font-semibold">{copy.homeGreeting}</p>
      </WidgetHeader>
      <div className="flex flex-1 flex-col items-center justify-center gap-y-3 p-6 text-center text-muted-foreground">
        <AlertTriangleIcon />
        <p className="text-sm text-foreground">{words.wentWrong}</p>
        {detail ? <p className="text-xs">{detail}</p> : null}
      </div>
    </>
  )
}
