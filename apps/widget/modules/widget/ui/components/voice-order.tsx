import { useEffect, useId, useRef, useState } from "react"
import { ChevronDownIcon, MinusIcon, PlusIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { formatShopPrice } from "@workspace/ui/lib/shop-window"
import { cn } from "@workspace/ui/lib/utils"
import { useShopCopy } from "../../hooks/use-shop"
import type {
  OrderDetails,
  VoiceShop,
  VoiceShopLine,
  VoiceShopView,
} from "../../hooks/use-voice-shop"
import { useWidgetWords } from "../../hooks/use-widget-words"

const labelOf = (line: VoiceShopLine) =>
  line.option ? `${line.name}, ${line.option}` : line.name

const isShort = (line: VoiceShopLine) =>
  line.most !== null && line.most < line.quantity

const lineKey = (line: VoiceShopLine) => `${line.productId}:${line.option}`

const Totals = ({ view }: { view: VoiceShopView }) => {
  const { language, words } = useWidgetWords()

  if (view.total === null) {
    return null
  }

  return (
    <dl className="mt-2.5 text-[15px] tabular-nums">
      <div className="flex justify-between gap-4 text-zinc-600">
        <dt>{words.delivery}</dt>
        <dd>
          {view.deliveryFee
            ? formatShopPrice(view.deliveryFee, language)
            : words.free}
        </dd>
      </div>
      <div className="mt-1 flex justify-between gap-4 text-[17px] font-bold text-zinc-950">
        <dt>{words.total}</dt>
        <dd>{formatShopPrice(view.total, language)}</dd>
      </div>
    </dl>
  )
}

const LINES_AT_REST = 2

/** The order as it grows, folded to what matters while they still talk. */
export const VoiceBasket = ({ view }: { view: VoiceShopView }) => {
  const { language, words } = useWidgetWords()
  const { copy } = useShopCopy()
  const more = view.lines.length - LINES_AT_REST

  return (
    <section
      aria-label={words.basket}
      className="animate-in rounded-[20px] bg-zinc-100 px-4 py-3 duration-300 fade-in slide-in-from-bottom-6 motion-reduce:animate-none"
    >
      <ul className="space-y-1 text-[15px]">
        {/* The newest is the one just asked for. */}
        {view.lines.slice(-LINES_AT_REST).map((line) => (
          <li className="flex justify-between gap-4" key={lineKey(line)}>
            {/* A long name gives way; the size and the number never do. */}
            <span className="flex min-w-0 text-zinc-950">
              <span className="truncate">{line.name}</span>
              <span className="shrink-0 whitespace-pre">
                {line.option ? `, ${line.option}` : ""}
                {line.quantity > 1 ? ` × ${line.quantity}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-zinc-950 tabular-nums">
              {isShort(line)
                ? line.most
                  ? copy.left(line.most)
                  : copy.soldOut
                : formatShopPrice(line.price * line.quantity, language)}
            </span>
          </li>
        ))}
        {more > 0 ? (
          <li className="text-zinc-600">{words.moreLines(more)}</li>
        ) : null}
      </ul>
      <Totals view={view} />
    </section>
  )
}

const Stepper = ({ line, shop }: { line: VoiceShopLine; shop: VoiceShop }) => {
  const { words } = useWidgetWords()
  const set = (quantity: number) =>
    void shop.tapProduct(line.productId, {
      quantity,
      ...(line.option ? { option: line.option } : {}),
    })
  const buttonClassName =
    "flex size-11 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:text-zinc-300"

  return (
    <div className="flex shrink-0 items-center">
      <button
        aria-label={words.oneLess(labelOf(line))}
        className={buttonClassName}
        onClick={() => set(line.quantity - 1)}
        type="button"
      >
        <MinusIcon className="size-4" />
      </button>
      <span className="w-8 text-center text-[15px] font-semibold tabular-nums">
        {line.quantity}
      </span>
      <button
        aria-label={words.oneMore(labelOf(line))}
        className={buttonClassName}
        disabled={line.most !== null && line.quantity >= line.most}
        onClick={() => set(line.quantity + 1)}
        type="button"
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  )
}

const Field = ({
  label,
  heard,
  problem,
  value,
  onChange,
  ...input
}: {
  label: string
  /** What the voice understood: offered, never filled in by itself. */
  heard?: string
  problem?: string
  value: string
  onChange: (value: string) => void
} & Omit<React.ComponentProps<"input">, "value" | "onChange">) => {
  const { words } = useWidgetWords()
  const id = useId()

  return (
    <div>
      <label className="text-[13px] text-zinc-600" htmlFor={id}>
        {label}
      </label>
      <input
        aria-describedby={problem ? `${id}-problem` : undefined}
        aria-invalid={Boolean(problem)}
        // 16px, or an iPhone zooms the whole page in on it.
        className={cn(
          "mt-1 h-12 w-full rounded-[14px] bg-zinc-100 px-3.5 text-base text-zinc-950 outline-none placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
          problem && "ring-2 ring-rose-600"
        )}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
        {...input}
      />
      {problem ? (
        <p className="mt-1 text-[13px] text-rose-600" id={`${id}-problem`}>
          {problem}
        </p>
      ) : null}
      {heard && !value.trim() ? (
        <button
          className="mt-1.5 flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] px-3.5 text-left text-[13px] text-zinc-600 outline-none hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          onClick={() => onChange(heard)}
          type="button"
        >
          <span className="min-w-0 break-words">{words.heard(heard)}</span>
          <span className="shrink-0 font-semibold text-zinc-950 underline underline-offset-4">
            {words.useHeard}
          </span>
        </button>
      ) : null}
    </div>
  )
}

/** A second tap of the button that opened the form must not order. */
const SETTLE_MS = 600

export const VoiceCheckout = ({
  formId,
  shop,
  view,
  onSending,
}: {
  /** The button that sends it stands beside "end call", outside the form. */
  formId: string
  shop: VoiceShop
  view: VoiceShopView
  onSending: (isSending: boolean) => void
}) => {
  const { language, words } = useWidgetWords()
  const { copy } = useShopCopy()
  const [typed, setTyped] = useState<Partial<OrderDetails>>({})
  const [problem, setProblem] = useState<{
    field?: keyof OrderDetails
    text: string
  } | null>(null)
  const lockRef = useRef(false)
  const openedAtRef = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    openedAtRef.current = performance.now()
  }, [])

  const details: OrderDetails = {
    name: typed.name ?? view.details?.name ?? "",
    phone: typed.phone ?? view.details?.phone ?? "",
    address: typed.address ?? view.details?.address ?? "",
  }
  const set = (field: keyof OrderDetails) => (value: string) => {
    shop.noteActivity()
    setProblem(null)
    setTyped((before) => ({ ...before, [field]: value }))
  }
  const refuse = (field: "phone" | "address") => {
    setProblem({
      field,
      text: field === "phone" ? words.badPhone : words.badAddress,
    })
    formRef.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus()
  }

  const send = async () => {
    if (
      lockRef.current ||
      shop.isSettling ||
      performance.now() - openedAtRef.current < SETTLE_MS
    ) {
      return
    }
    if (details.phone.replace(/\D/g, "").length < 7) return refuse("phone")
    if (details.address.trim().length < 4) return refuse("address")

    lockRef.current = true
    onSending(true)
    setProblem(null)

    try {
      const result = await shop.placeOrder(details)

      if (result?.status === "badPhone") refuse("phone")
      else if (result?.status === "badAddress") refuse("address")
      else if (result?.status === "changed") {
        setProblem({
          text: words.priceChanged(formatShopPrice(result.total, language)),
        })
      } else if (result?.status !== "placed") {
        setProblem({ text: words.orderRefused })
      }
    } catch {
      setProblem({ text: words.orderRefused })
    } finally {
      lockRef.current = false
      onSending(false)
    }
  }

  return (
    <form
      className="flex min-h-0 flex-1 animate-in flex-col duration-300 fade-in slide-in-from-bottom-6 motion-reduce:animate-none"
      id={formId}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
      ref={formRef}
    >
      <div className="flex shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="text-lg font-bold tracking-tight">{words.basket}</h2>
        <Button
          aria-label={words.back}
          className="size-11 rounded-full text-zinc-600 hover:bg-zinc-100"
          onClick={shop.closeForm}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ChevronDownIcon className="size-5" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
        <ul className="space-y-2">
          {view.lines.map((line) => (
            <li className="flex items-center gap-3" key={lineKey(line)}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug font-medium break-words text-zinc-950">
                  {labelOf(line)}
                </span>
                <span
                  className={cn(
                    "text-[13px] tabular-nums",
                    isShort(line)
                      ? "font-semibold text-rose-600"
                      : "text-zinc-600"
                  )}
                >
                  {isShort(line)
                    ? line.most
                      ? copy.left(line.most)
                      : copy.soldOut
                    : formatShopPrice(line.price * line.quantity, language)}
                </span>
              </span>
              {line.most === 0 ? (
                <Button
                  className="h-11 rounded-full bg-zinc-100 px-4 text-[15px] font-semibold"
                  onClick={() =>
                    void shop.tapProduct(line.productId, {
                      quantity: 0,
                      ...(line.option ? { option: line.option } : {}),
                    })
                  }
                  type="button"
                  variant="ghost"
                >
                  {words.takeOut}
                </Button>
              ) : (
                <Stepper line={line} shop={shop} />
              )}
            </li>
          ))}
        </ul>
        <Totals view={view} />

        <div className="mt-5 space-y-3">
          <Field
            autoComplete="name"
            heard={shop.heard.name}
            label={words.name}
            maxLength={80}
            name="name"
            onChange={set("name")}
            value={details.name}
          />
          <Field
            autoComplete="tel"
            heard={shop.heard.phone}
            inputMode="tel"
            label={words.phone}
            maxLength={24}
            name="phone"
            onChange={set("phone")}
            placeholder="+998 90 123 45 67"
            problem={problem?.field === "phone" ? problem.text : undefined}
            type="tel"
            value={details.phone}
          />
          <Field
            autoComplete="street-address"
            heard={shop.heard.address}
            label={words.address}
            maxLength={300}
            name="address"
            onChange={set("address")}
            placeholder={words.addressExample}
            problem={problem?.field === "address" ? problem.text : undefined}
            value={details.address}
          />
        </div>
      </div>

      <p
        className={cn(
          "shrink-0 px-5 pt-2 text-[13px]",
          problem && !problem.field
            ? "font-medium text-rose-600"
            : "text-zinc-600"
        )}
        role={problem && !problem.field ? "alert" : undefined}
      >
        {problem && !problem.field ? problem.text : copy.cash}
      </p>
    </form>
  )
}

export const VoiceOrderPlaced = ({
  order,
}: {
  order: NonNullable<VoiceShopView["order"]>
}) => {
  const { language, words } = useWidgetWords()
  const { copy } = useShopCopy()

  return (
    <section
      className="animate-in rounded-[20px] bg-zinc-100 px-4 py-3.5 duration-300 fade-in slide-in-from-bottom-6 motion-reduce:animate-none"
      role="status"
    >
      <p className="text-[17px] leading-snug font-bold text-zinc-950">
        {words.orderPlaced(order.number)}
      </p>
      <p className="mt-1 text-[15px] text-zinc-600">
        <span className="font-semibold text-zinc-950 tabular-nums">
          {formatShopPrice(order.total, language)}
        </span>
        {". "}
        {copy.cash}
      </p>
    </section>
  )
}
