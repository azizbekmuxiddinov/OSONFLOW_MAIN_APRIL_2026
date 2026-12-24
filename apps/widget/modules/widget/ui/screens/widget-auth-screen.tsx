import { type CSSProperties, useMemo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { XIcon } from "lucide-react"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@workspace/ui/components/form"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { useAction } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import { Doc } from "@workspace/backend/_generated/dataModel"
import {
  activeVoiceProviderAtom,
  contactSessionIdAtomFamily,
  organizationIdAtom,
  pendingStartChatAtom,
  screenAtom,
  widgetModeAtom,
  widgetSettingsAtom,
} from "../../atoms/widget-atoms"
import { useSetAtom, useAtomValue } from "jotai"
import type { WidgetWords } from "@workspace/ui/lib/widget-words"
import { useStartWidgetConversation } from "../../hooks/use-start-widget-conversation"
import { useOpenHome } from "../../hooks/use-open-home"
import { useWidgetTheme, useWidgetWords } from "../../hooks/use-widget-words"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const createFormSchema = (words: WidgetWords) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, words.enterName)
      .max(40, words.nameTooLong(40)),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, words.enterEmail)
      .max(50, words.emailTooLong(50))
      .refine((email) => EMAIL_PATTERN.test(email), words.badEmail),
  })

type AuthValues = z.infer<ReturnType<typeof createFormSchema>>

const toCssImageUrl = (url: string) => url.replaceAll('"', "%22")

export const WidgetAuthScreen = () => {
  const setScreen = useSetAtom(screenAtom)
  const { words, copy } = useWidgetWords()
  const formSchema = useMemo(() => createFormSchema(words), [words])
  const { openHome } = useOpenHome()
  const organizationId = useAtomValue(organizationIdAtom)
  const widgetMode = useAtomValue(widgetModeAtom)
  const widgetSettings = useAtomValue(widgetSettingsAtom)
  const theme = useWidgetTheme()
  const setActiveVoiceProvider = useSetAtom(activeVoiceProviderAtom)
  const setContactSessionsId = useSetAtom(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const pendingStartChat = useAtomValue(pendingStartChatAtom)
  const { startConversation } = useStartWidgetConversation()
  const createContactSession = useAction(api.public.contactSessions.create)

  const backgroundImageUrl = theme.backgroundImageUrl.trim()
  const headerStyle: CSSProperties = {
    backgroundColor: theme.headerGradientEnd,
    backgroundImage: backgroundImageUrl
      ? `linear-gradient(180deg, rgba(17, 24, 39, 0.34), rgba(17, 24, 39, 0.78)), url("${toCssImageUrl(backgroundImageUrl)}")`
      : `linear-gradient(135deg, ${theme.headerGradientStart}, ${theme.headerGradientEnd})`,
    backgroundPosition: "center",
    backgroundSize: "cover",
  }

  const form = useForm<AuthValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      email: "",
    },
  })

  const closeWidget = () => {
    window.parent?.postMessage({ type: "close" }, "*")
  }

  const onSubmit = async (values: AuthValues) => {
    if (!organizationId) {
      return
    }
    const metadata: Doc<"contactSessions">["metadata"] = {
      userAgent: navigator.userAgent,
      language: navigator.language,
      languages: navigator.languages?.join(","),
      platform: navigator.platform,
      vendor: navigator.vendor,
      screenResolution: `${screen.width}x${screen.height}`,
      viewportSize: `${window.innerWidth}x${innerHeight}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timezoneOffset: new Date().getTimezoneOffset(),
      cookieEnabled: navigator.cookieEnabled,
      referrer: document.referrer || "direct",
      currentUrl: window.location.href,
    }

    try {
      const contactSessionId = await createContactSession({
        ...values,
        organizationId,
        metadata,
      })

      setContactSessionsId(contactSessionId)

      if (widgetMode === "voice") {
        const nextVoiceProvider = widgetSettings?.openaiRealtimeSettings
          ?.enabled
          ? "openai"
          : widgetSettings?.geminiLiveSettings?.enabled
            ? "gemini"
            : null

        if (nextVoiceProvider) {
          setActiveVoiceProvider(nextVoiceProvider)
          setScreen("voice")
          return
        }
      }

      if (pendingStartChat) {
        await startConversation({
          ...pendingStartChat,
          contactSessionId,
        })
        return
      }

      openHome()
    } catch {
      form.setError("email", {
        type: "server",
        message: words.realEmail,
      })
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={headerStyle}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_34%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent via-background/70 to-background" />
      </div>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        <section className="relative flex min-h-[230px] flex-col overflow-hidden px-6 pt-6 pb-8 text-white">
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              {theme.logoUrl ? (
                <img
                  alt="Assistant logo"
                  className="owc-protected-image size-10 rounded-full bg-white/92 object-contain p-1.5 shadow-sm"
                  draggable={false}
                  src={theme.logoUrl}
                />
              ) : (
                <p className="max-w-[8rem] truncate rounded-full bg-white/16 px-3 py-2 text-sm font-extrabold tracking-tight">
                  {theme.assistantName}
                </p>
              )}
            </div>
            <Button
              aria-label={words.close}
              className="size-9 shrink-0 rounded-full text-white hover:bg-white/12 hover:text-white"
              onClick={closeWidget}
              size="icon"
              type="button"
              variant="transparent"
            >
              <XIcon className="size-5" />
            </Button>
          </div>

          <div className="relative mt-12 max-w-[16rem]">
            <p className="text-2xl font-bold tracking-tight text-white/68">
              {copy.homeGreeting}
            </p>
            <h1 className="mt-1 text-3xl leading-[1.08] font-extrabold tracking-tight">
              {copy.homeHeadline}
            </h1>
          </div>
        </section>

        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col gap-y-4 p-4"
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      autoComplete="name"
                      className="h-10 rounded-full bg-background text-sm"
                      maxLength={40}
                      aria-label={words.yourName}
                      placeholder={words.yourName}
                      type="text"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      autoCapitalize="none"
                      autoComplete="email"
                      autoCorrect="off"
                      className="h-10 rounded-full bg-background text-sm"
                      inputMode="email"
                      maxLength={50}
                      aria-label={words.email}
                      placeholder="email@example.com"
                      spellCheck={false}
                      type="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              className="mt-auto h-10 rounded-full text-sm font-semibold"
              disabled={form.formState.isSubmitting}
              type="submit"
            >
              {words.continue}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  )
}
