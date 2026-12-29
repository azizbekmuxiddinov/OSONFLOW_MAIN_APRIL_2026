"use client"

import { useEffect, useRef, useState } from "react"

import { READY_EVENT } from "./telegram-boot"

/** The page inside Telegram: https://core.telegram.org/bots/webapps */

type Haptic = {
  impactOccurred: (style: "light" | "medium") => void
  notificationOccurred: (kind: "success" | "error" | "warning") => void
  selectionChanged: () => void
}

type BottomButton = {
  setParams: (params: {
    text?: string
    color?: string
    text_color?: string
    is_active?: boolean
    is_visible?: boolean
  }) => void
  showProgress: (leaveActive?: boolean) => void
  hideProgress: () => void
  onClick: (handler: () => void) => void
  offClick: (handler: () => void) => void
}

export type TelegramApp = {
  initData: string
  initDataUnsafe: {
    user?: { language_code?: string; allows_write_to_pm?: boolean }
  }
  colorScheme: "light" | "dark"
  themeParams: Record<string, string | undefined>
  isVersionAtLeast: (version: string) => boolean
  ready: () => void
  expand: () => void
  close: () => void
  MainButton: BottomButton
  BackButton: {
    show: () => void
    hide: () => void
    onClick: (handler: () => void) => void
    offClick: (handler: () => void) => void
  }
  HapticFeedback: Haptic
  setHeaderColor: (color: string) => void
  setBackgroundColor: (color: string) => void
  setBottomBarColor: (color: string) => void
  enableClosingConfirmation: () => void
  disableClosingConfirmation: () => void
  disableVerticalSwipes: () => void
  enableVerticalSwipes: () => void
  openTelegramLink: (url: string) => void
  openLink: (url: string) => void
  requestWriteAccess: (callback: (isAllowed: boolean) => void) => void
  requestContact: (
    callback: (
      isShared: boolean,
      answer?: {
        responseUnsafe?: { contact?: { phone_number?: string } }
      }
    ) => void
  ) => void
  onEvent: (name: string, handler: () => void) => void
  offEvent: (name: string, handler: () => void) => void
}

type TelegramWindow = Window & {
  Telegram?: { WebApp?: TelegramApp }
}

/** Older Telegram apps throw on what they do not know; none of it is vital. */
export const attempt = (action: () => void) => {
  try {
    action()
  } catch {
    // Left as it was.
  }
}

/** Null in a browser, and until Telegram's script has loaded. */
export const useTelegram = () => {
  const [app, setApp] = useState<TelegramApp | null>(null)
  const [, setTheme] = useState(0)

  useEffect(() => {
    const start = () => {
      const found = (window as TelegramWindow).Telegram?.WebApp

      // The script also answers outside Telegram, with nothing signed.
      if (found?.initData) {
        setApp(found)
        attempt(() => found.ready())
        attempt(() => found.expand())
      }
    }

    start()
    window.addEventListener(READY_EVENT, start)

    return () => window.removeEventListener(READY_EVENT, start)
  }, [])

  useEffect(() => {
    const onTheme = () => setTheme((count) => count + 1)
    app?.onEvent("themeChanged", onTheme)

    return () => app?.offEvent("themeChanged", onTheme)
  }, [app])

  return app
}

export type MainAction = {
  text: string
  isBusy?: boolean
  run: () => void
} | null

/** The big button Telegram draws under the page, in the shop's own colour. */
export const useMainButton = (
  app: TelegramApp | null,
  action: MainAction,
  colors: { color: string; text: string }
) => {
  const run = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    run.current = action?.isBusy ? undefined : action?.run
  })

  useEffect(() => {
    if (!app) return

    const onClick = () => run.current?.()
    app.MainButton.onClick(onClick)

    return () => app.MainButton.offClick(onClick)
  }, [app])

  const text = action?.text
  const isBusy = action?.isBusy ?? false

  useEffect(() => {
    if (!app) return

    attempt(() =>
      app.MainButton.setParams(
        text
          ? {
              text,
              color: colors.color,
              text_color: colors.text,
              is_active: !isBusy,
              is_visible: true,
            }
          : { is_visible: false }
      )
    )
    attempt(() =>
      isBusy ? app.MainButton.showProgress(true) : app.MainButton.hideProgress()
    )
  }, [app, colors.color, colors.text, isBusy, text])
}

export const useBackButton = (
  app: TelegramApp | null,
  onBack: (() => void) | null
) => {
  const run = useRef(onBack)
  const isShown = onBack !== null

  useEffect(() => {
    run.current = onBack
  })

  useEffect(() => {
    if (!app || !isShown) return

    const onClick = () => run.current?.()
    attempt(() => {
      app.BackButton.onClick(onClick)
      app.BackButton.show()
    })

    return () =>
      attempt(() => {
        app.BackButton.offClick(onClick)
        app.BackButton.hide()
      })
  }, [app, isShown])
}
