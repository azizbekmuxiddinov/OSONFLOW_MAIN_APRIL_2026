"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"

import { useMoney } from "@/modules/shop/lib/money"
import { FormField, NumberInput } from "@/modules/shop/ui/components/shop-parts"

import {
  newPrize,
  oddsText,
  winnersOf,
  type PrizeDraft,
} from "../../lib/offer-draft"

const MAX_PRIZES = 8

/**
 * The odds as a hundred people. "No luck" is never typed: it is whoever the
 * prizes leave over, so the numbers always add up.
 */
const HundredPeople = ({ prizes }: { prizes: PrizeDraft[] }) => {
  const winners = winnersOf(prizes)
  const money = useMoney()
  const atMost = prizes.reduce(
    (sum, prize) =>
      prize.kind === "fixed"
        ? sum + (prize.value ?? 0) * (prize.limit ?? 0)
        : sum,
    0
  )

  return (
    <div>
      <div aria-hidden className="offer-hundred">
        {Array.from({ length: 100 }, (_, person) => (
          <span data-wins={person < winners ? "" : undefined} key={person} />
        ))}
      </div>
      {winners > 100 ? (
        <p className="mt-3 text-sm font-medium text-destructive" role="alert">
          {`That is ${winners} winners out of 100 people. Take ${winners - 100} away.`}
        </p>
      ) : (
        <p className="mt-3 text-[0.9375rem] font-semibold">
          {winners === 100
            ? "Everyone who spins wins something."
            : `Out of 100 people who spin, ${winners} win and ${100 - winners} get no luck this time.`}
        </p>
      )}
      <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
        {atMost > 0
          ? `If every so'm prize is won and used, that is ${money(atMost)} off in all.`
          : "When a prize runs out it leaves the wheel by itself."}
      </p>
    </div>
  )
}

const PrizeRow = ({
  prize,
  number,
  onChange,
  onRemove,
}: {
  prize: PrizeDraft
  number: number
  onChange: (change: Partial<PrizeDraft>) => void
  onRemove: (() => void) | null
}) => {
  const id = (field: string) => `prize-${prize.id}-${field}`

  return (
    <li className="space-y-4 border-t border-[var(--console-hairline-soft)] pt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[0.9375rem] font-semibold">{`Prize ${number}`}</h3>
        {onRemove ? (
          <Button
            aria-label={`Remove prize ${number}`}
            className="text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2Icon />
          </Button>
        ) : null}
      </div>

      <FormField id={id("kind")} label="What they win">
        <select
          className="offer-select"
          id={id("kind")}
          onChange={(event) =>
            onChange({
              kind: event.target.value as PrizeDraft["kind"],
              value: undefined,
              minOrder: undefined,
            })
          }
          value={prize.kind}
        >
          <option value="percent">Percent off their order</option>
          <option value="fixed">So&apos;m off their order</option>
          <option value="gift">A gift you hand over yourself</option>
        </select>
      </FormField>

      {prize.kind === "gift" ? (
        <>
          <FormField
            hint="It is written on their next order, and you see who won it on this page."
            id={id("text")}
            label="The gift"
          >
            <Input
              id={id("text")}
              maxLength={40}
              onChange={(event) => onChange({ text: event.target.value })}
              placeholder="Free delivery"
              value={prize.text}
            />
          </FormField>
          <label
            className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug"
            htmlFor={id("promised")}
          >
            <Checkbox
              checked={prize.isPromised}
              className="mt-0.5"
              id={id("promised")}
              onCheckedChange={(checked) =>
                onChange({ isPromised: checked === true })
              }
            />
            <span>I will give this to everyone who wins it.</span>
          </label>
        </>
      ) : (
        <>
          <FormField id={id("value")} label="How much it takes off">
            <NumberInput
              id={id("value")}
              onChange={(value) => onChange({ value })}
              suffix={prize.kind === "percent" ? "%" : "so'm"}
              value={prize.value}
            />
          </FormField>
          <FormField
            hint="Leave it empty if any order will do."
            id={id("min")}
            label="Works on orders from"
          >
            <NumberInput
              id={id("min")}
              onChange={(minOrder) => onChange({ minOrder })}
              suffix="so'm"
              value={prize.minOrder}
            />
          </FormField>
        </>
      )}

      <FormField id={id("chance")} label="How many of 100 people win it">
        <div className="flex items-center gap-3">
          <NumberInput
            className="w-24"
            id={id("chance")}
            onChange={(chance) => onChange({ chance })}
            value={prize.chance}
          />
          <span className="text-sm text-muted-foreground">
            {prize.chance ? oddsText(prize.chance) : ""}
          </span>
        </div>
      </FormField>

      <FormField
        hint="After that nobody can win it any more."
        id={id("limit")}
        label="How many you give away in all"
      >
        <NumberInput
          className="w-24"
          id={id("limit")}
          onChange={(limit) => onChange({ limit })}
          value={prize.limit}
        />
      </FormField>
    </li>
  )
}

export const PrizeFields = ({
  prizes,
  onChange,
}: {
  prizes: PrizeDraft[]
  onChange: (prizes: PrizeDraft[]) => void
}) => (
  <div className="space-y-6">
    <HundredPeople prizes={prizes} />
    <ul className="space-y-6">
      {prizes.map((prize, index) => (
        <PrizeRow
          key={prize.id}
          number={index + 1}
          onChange={(change) =>
            onChange(
              prizes.map((item) =>
                item.id === prize.id ? { ...item, ...change } : item
              )
            )
          }
          onRemove={
            prizes.length > 2
              ? () => onChange(prizes.filter((item) => item.id !== prize.id))
              : null
          }
          prize={prize}
        />
      ))}
    </ul>
    {prizes.length < MAX_PRIZES ? (
      <Button
        onClick={() => onChange([...prizes, newPrize({ chance: 5 })])}
        type="button"
        variant="secondary"
      >
        <PlusIcon data-icon="inline-start" />
        Add a prize
      </Button>
    ) : null}
  </div>
)
