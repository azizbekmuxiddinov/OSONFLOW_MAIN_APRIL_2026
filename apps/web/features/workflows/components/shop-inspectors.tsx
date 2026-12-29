"use client"

import { api } from "@workspace/backend/_generated/api"
import { formatSom, isAvailable } from "@workspace/backend/lib/shop"
import { MAX_SHOWN_PRODUCTS } from "@workspace/backend/lib/workflowProducts"
import {
  judgeSplit,
  MAX_SPLIT_PATHS,
  MIN_SPLIT_PATHS,
} from "@workspace/backend/lib/workflowSplit"
import { isWaitUsable } from "@workspace/backend/lib/workflowWait"
import { useQuery } from "convex/react"
import Link from "next/link"
import { useState, type ReactNode } from "react"

import { createId } from "../lib/graph"
import {
  useWorkflowShop,
  type ShopProduct,
  type SplitPathCount,
} from "../lib/shop-context"
import { evenShares, ORDER_DETAIL_NAMES, withShare } from "../lib/shop-steps"
import type {
  BlockStep,
  OrderDetailName,
  OrderNodeData,
  ProductsNodeData,
  SplitNodeData,
  WaitNodeData,
} from "../lib/types"
import type { WorkflowVariable } from "../lib/variable-tokens"
import {
  InspectorField,
  InspectorListRow,
  InspectorListSection,
  InspectorNote,
  InspectorSection,
  InspectorSegmented,
  InspectorToggleRow,
} from "./inspector-sections"
import { VariableInput } from "./variable-input"
import "../styles/workflow-shop.css"

type EditorProps<T> = {
  data: T
  onChange: (next: T) => void
  variables: WorkflowVariable[]
}

const Callout = ({
  children,
  href,
  action,
}: {
  children: ReactNode
  href: string
  action: string
}) => (
  <InspectorSection>
    <div className="inspector-callout">
      <span>{children}</span>
      <Link href={href} className="shop-inspector-link">
        {action}
      </Link>
    </div>
  </InspectorSection>
)

/** What a product row says about the shelf, or nothing when it is plain. */
const shelfNote = (product: ShopProduct) =>
  !product.isActive
    ? "Hidden from customers"
    : !isAvailable(product)
      ? "Sold out"
      : null

const ProductChecklist = ({
  products,
  chosen,
  onChange,
}: {
  products: ShopProduct[]
  chosen: string[]
  onChange: (next: string[]) => void
}) => {
  const [search, setSearch] = useState("")
  const wanted = search.trim().toLowerCase()
  const isFull = chosen.length >= MAX_SHOWN_PRODUCTS
  // Chosen ones first, in the order the customer will see them.
  const listed = [
    ...chosen
      .map((id) => products.find((product) => product._id === id))
      .filter((product) => product !== undefined),
    ...products.filter((product) => !chosen.includes(product._id)),
  ].filter((product) => product.name.toLowerCase().includes(wanted))

  return (
    <>
      {products.length > 8 ? (
        <InspectorField label="Find a product">
          <input
            value={search}
            type="search"
            placeholder="Name"
            onChange={(event) => setSearch(event.target.value)}
          />
        </InspectorField>
      ) : null}
      <div className="shop-product-list nowheel">
        {listed.map((product) => {
          const isChosen = chosen.includes(product._id)
          const note = shelfNote(product)

          return (
            <label key={product._id} className="shop-product">
              <input
                type="checkbox"
                checked={isChosen}
                disabled={!isChosen && isFull}
                onChange={() =>
                  onChange(
                    isChosen
                      ? chosen.filter((id) => id !== product._id)
                      : [...chosen, product._id]
                  )
                }
              />
              {product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.imageUrl} alt="" loading="lazy" />
              ) : (
                <span className="shop-product-blank" />
              )}
              <span className="shop-product-name">
                <span translate="no">{product.name}</span>
                {note ? <em>{note}</em> : null}
              </span>
              <span className="shop-product-price" translate="no">
                {formatSom(product.price)}
              </span>
            </label>
          )
        })}
      </div>
      <InspectorNote>
        {isFull
          ? `${MAX_SHOWN_PRODUCTS} is the most one step can show.`
          : "Sold out products are left out by themselves."}
      </InspectorNote>
    </>
  )
}

const ProductsEditor = ({
  data,
  onChange,
  variables,
}: EditorProps<ProductsNodeData>) => {
  const { products } = useWorkflowShop()

  return (
    <>
      {products?.length === 0 ? (
        <Callout href="/products" action="Add products">
          Your shop has no products yet, so this step has nothing to show.
        </Callout>
      ) : null}
      <InspectorSection>
        <InspectorField label="Which products" compound>
          <InspectorSegmented
            label="Which products"
            value={data.source}
            options={[
              { value: "newest", label: "Newest" },
              { value: "search", label: "By their words" },
              { value: "chosen", label: "I choose" },
            ]}
            onChange={(source) => onChange({ ...data, source })}
          />
        </InspectorField>
        {data.source === "chosen" ? (
          products?.length ? (
            <ProductChecklist
              products={products}
              chosen={data.productIds ?? []}
              onChange={(productIds) => onChange({ ...data, productIds })}
            />
          ) : null
        ) : (
          <>
            {data.source === "search" ? (
              <InspectorField
                label="Look for"
                compound
                hint="Names and descriptions are searched, in any alphabet."
              >
                <VariableInput
                  value={data.query ?? ""}
                  ariaLabel="Look for"
                  placeholder="{{lastInput}}"
                  variables={variables}
                  onChange={(query) => onChange({ ...data, query })}
                />
              </InspectorField>
            ) : null}
            <InspectorField
              label="Highest price"
              compound
              hint="Leave it empty for any price. A saved answer works too."
            >
              <VariableInput
                value={data.maxPrice ?? ""}
                ariaLabel="Highest price"
                placeholder="Any price"
                variables={variables}
                onChange={(maxPrice) => onChange({ ...data, maxPrice })}
              />
            </InspectorField>
            <InspectorField label="Show at most">
              <select
                value={data.limit}
                onChange={(event) =>
                  onChange({ ...data, limit: Number(event.target.value) })
                }
              >
                {Array.from({ length: MAX_SHOWN_PRODUCTS }, (_, index) => (
                  <option key={index} value={index + 1}>
                    {index + 1}
                  </option>
                ))}
              </select>
            </InspectorField>
          </>
        )}
      </InspectorSection>
      <InspectorSection>
        <InspectorField label="Text above the products" compound>
          <VariableInput
            value={data.text ?? ""}
            ariaLabel="Text above the products"
            placeholder="Here is what we have"
            variables={variables}
            onChange={(text) => onChange({ ...data, text })}
          />
        </InspectorField>
      </InspectorSection>
      <InspectorSection>
        <InspectorField
          label="Button on each product"
          hint="Left empty, it says “Choose” in the customer's language."
        >
          <input
            value={data.buttonLabel ?? ""}
            placeholder="Choose"
            onChange={(event) =>
              onChange({ ...data, buttonLabel: event.target.value })
            }
          />
        </InspectorField>
        <InspectorToggleRow
          label="Offer “None of these”"
          checked={data.offerNone !== false}
          onChange={(offerNone) => onChange({ ...data, offerNone })}
        />
        {data.offerNone !== false ? (
          <InspectorField label="Its words">
            <input
              value={data.noneLabel ?? ""}
              placeholder="None of these"
              onChange={(event) =>
                onChange({ ...data, noneLabel: event.target.value })
              }
            />
          </InspectorField>
        ) : null}
      </InspectorSection>
      <InspectorListSection title="Remember the choice as">
        <InspectorListRow>
          <div className="inspector-row-fields pair">
            <input
              value={data.productVariable ?? ""}
              placeholder="product"
              aria-label="Name for the product"
              spellCheck={false}
              onChange={(event) =>
                onChange({ ...data, productVariable: event.target.value })
              }
            />
            <input
              value={data.priceVariable ?? ""}
              placeholder="price"
              aria-label="Name for the price"
              spellCheck={false}
              onChange={(event) =>
                onChange({ ...data, priceVariable: event.target.value })
              }
            />
          </div>
        </InspectorListRow>
        <InspectorNote>
          The product and its price. Later steps can write them in messages.
        </InspectorNote>
      </InspectorListSection>
    </>
  )
}

/** The question asked when the owner writes none, shown in their language. */
const ORDER_FIELDS: Record<
  OrderDetailName,
  { label: string; question: string }
> = {
  size: { label: "Size or variant", question: "Which one do you need?" },
  amount: { label: "How many", question: "How many do you need?" },
  name: { label: "Their name", question: "What is your name?" },
  phone: { label: "Phone", question: "What is your phone number?" },
  address: { label: "Address", question: "Where should we deliver it?" },
}

const OrderEditor = ({
  data,
  onChange,
  variables,
}: EditorProps<OrderNodeData>) => {
  const { products, takesOrders } = useWorkflowShop()
  const promos = useQuery(api.private.promos.getAll, {})?.promos
  const [openedAt] = useState(() => Date.now())
  const code = data.promoCode?.trim() ?? ""
  const codes = (promos ?? [])
    .filter(
      (promo) =>
        promo.isActive &&
        (promo.endsAt === undefined || promo.endsAt > openedAt) &&
        (promo.maxUses === undefined || promo.usedCount < promo.maxUses)
    )
    .map((promo) => promo.code)
  const writeDetail = (
    detail: OrderDetailName,
    patch: { question?: string; variable?: string }
  ) =>
    onChange({
      ...data,
      details: {
        ...data.details,
        [detail]: { ...data.details?.[detail], ...patch },
      },
    })

  return (
    <>
      {takesOrders === false ? (
        <Callout href="/products" action="Open Products">
          Orders in chat are switched off, so nobody can order here.
        </Callout>
      ) : null}
      <InspectorSection>
        <InspectorField label="What they order">
          <select
            value={data.productId ?? ""}
            onChange={(event) =>
              onChange({ ...data, productId: event.target.value || undefined })
            }
          >
            <option value="">The product they chose before</option>
            {(products ?? [])
              .filter(
                (product) => product.isActive || product._id === data.productId
              )
              .map((product) => (
                <option key={product._id} value={product._id} translate="no">
                  {product.name}
                </option>
              ))}
          </select>
        </InspectorField>
        <InspectorField
          label="Promo code"
          hint="The discount is taken off the total before they agree to it."
        >
          <select
            value={code}
            onChange={(event) =>
              onChange({ ...data, promoCode: event.target.value })
            }
          >
            <option value="">No code</option>
            {Array.from(new Set([...(code ? [code] : []), ...codes])).map(
              (entry) => (
                <option key={entry} value={entry} translate="no">
                  {entry}
                </option>
              )
            )}
          </select>
          {code && promos && !codes.includes(code) && !code.includes("{{") ? (
            <span className="shop-inspector-warning">
              This code does not work right now. Orders go through without the
              discount.
            </span>
          ) : null}
        </InspectorField>
      </InspectorSection>
      <InspectorListSection title="Questions">
        <InspectorNote>
          Left empty, each one is asked in the customer&apos;s language. What
          they already told you is not asked again.
        </InspectorNote>
        {ORDER_DETAIL_NAMES.map((detail) => (
          <InspectorField
            key={detail}
            label={ORDER_FIELDS[detail].label}
            compound
          >
            <VariableInput
              value={data.details?.[detail]?.question ?? ""}
              ariaLabel={ORDER_FIELDS[detail].label}
              placeholder={ORDER_FIELDS[detail].question}
              variables={variables}
              onChange={(question) => writeDetail(detail, { question })}
            />
          </InspectorField>
        ))}
      </InspectorListSection>
      <InspectorSection>
        <InspectorNote>
          The order is placed only after they see the full total and press
          “Yes”. It appears on your Orders page like any other.
        </InspectorNote>
      </InspectorSection>
      <InspectorListSection title="Remember the answers as">
        {ORDER_DETAIL_NAMES.map((detail) => (
          <InspectorListRow key={detail}>
            <div className="inspector-row-fields shop-remember">
              <span>{ORDER_FIELDS[detail].label}</span>
              <input
                value={data.details?.[detail]?.variable ?? ""}
                placeholder={detail}
                aria-label={ORDER_FIELDS[detail].label}
                spellCheck={false}
                translate="no"
                onChange={(event) =>
                  writeDetail(detail, { variable: event.target.value })
                }
              />
            </div>
          </InspectorListRow>
        ))}
      </InspectorListSection>
    </>
  )
}

const WaitEditor = ({
  data,
  onChange,
}: Omit<EditorProps<WaitNodeData>, "variables">) => (
  <>
    <InspectorListSection title="Carry on after">
      <InspectorListRow>
        <div className="inspector-row-fields pair">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={Number.isFinite(data.amount) ? data.amount : ""}
            aria-label="How long"
            onChange={(event) =>
              onChange({
                ...data,
                amount: Math.max(0, Math.floor(Number(event.target.value))),
              })
            }
          />
          <select
            value={data.unit}
            aria-label="Minutes, hours or days"
            onChange={(event) =>
              onChange({
                ...data,
                unit: event.target.value as WaitNodeData["unit"],
              })
            }
          >
            <option value="minutes">minutes</option>
            <option value="hours">hours</option>
            <option value="days">days</option>
          </select>
        </div>
      </InspectorListRow>
      {isWaitUsable(data) ? null : (
        <span className="shop-inspector-warning">
          Choose from 1 minute up to 7 days.
        </span>
      )}
    </InspectorListSection>
    <InspectorSection>
      <InspectorNote>
        If the customer writes before that, the chat carries on right away
        through “They wrote first”.
      </InspectorNote>
      <InspectorNote>
        It stops by itself when the chat is closed or a teammate answers.
      </InspectorNote>
      <InspectorNote>
        What comes next is written in the chat on your website. A customer who
        has left sees it when they come back.
      </InspectorNote>
    </InspectorSection>
  </>
)

const SplitResults = ({
  paths,
  counts,
  goal,
  isCapped,
}: {
  paths: Array<{ id: string; name: string; percent: number }>
  counts: SplitPathCount[]
  goal: "ordered" | "finished"
  isCapped: boolean
}) => {
  const rows = paths.map((path) => {
    const count = counts.find((entry) => entry.pathId === path.id)
    return { ...path, taken: count?.taken ?? 0, wins: count?.[goal] ?? 0 }
  })
  const verdict = judgeSplit(
    rows
      .filter((row) => row.percent > 0)
      .map((row) => ({ pathId: row.id, taken: row.taken, wins: row.wins }))
  )
  const winner =
    verdict.kind === "winner"
      ? rows.find((row) => row.id === verdict.pathId)?.name
      : undefined

  return (
    <>
      <div className="split-results">
        {rows.map((row) => (
          <div key={row.id} data-best={row.name === winner}>
            <span>{row.name}</span>
            <span>
              {goal === "ordered"
                ? `${row.taken} came, ${row.wins} ordered`
                : `${row.taken} came, ${row.wins} reached the end`}
            </span>
            <strong>
              {row.taken > 0
                ? `${Math.round((row.wins / row.taken) * 100)}%`
                : "–"}
            </strong>
          </div>
        ))}
      </div>
      <p className="split-verdict" role="status">
        {verdict.kind === "winner"
          ? goal === "ordered"
            ? `“${winner}” sells better, and by more than chance.`
            : `“${winner}” works better, and by more than chance.`
          : verdict.kind === "even"
            ? "No clear difference so far."
            : verdict.missing > 0
              ? `Not enough yet to tell. The smallest path needs ${verdict.missing} more customers.`
              : goal === "ordered"
                ? "Not enough yet to tell. There are too few orders."
                : "Not enough yet to tell. Too few people reached the end."}
      </p>
      {isCapped ? (
        <InspectorNote>Only the latest customers are counted.</InspectorNote>
      ) : null}
    </>
  )
}

const SplitEditor = ({
  stepId,
  data,
  onChange,
}: Omit<EditorProps<SplitNodeData>, "variables"> & { stepId: string }) => {
  const { splits, splitGoal } = useWorkflowShop()
  const paths = data.paths ?? []
  const stats = splits.get(stepId)
  const total = paths.reduce((sum, path) => sum + path.percent, 0)
  const setPaths = (next: SplitNodeData["paths"]) =>
    onChange({ ...data, paths: next })
  const shareEvenly = (next: SplitNodeData["paths"]) => {
    const shares = evenShares(next.length)
    setPaths(next.map((path, index) => ({ ...path, percent: shares[index]! })))
  }

  return (
    <>
      <InspectorListSection
        title="Paths"
        addLabel="Add a path"
        onAdd={
          paths.length < MAX_SPLIT_PATHS
            ? () =>
                shareEvenly([
                  ...paths,
                  { id: createId("path"), name: "", percent: 0 },
                ])
            : undefined
        }
      >
        {paths.map((path, index) => (
          <InspectorListRow
            key={path.id}
            removeLabel={`Remove ${path.name || `path ${index + 1}`}`}
            onRemove={
              paths.length > MIN_SPLIT_PATHS
                ? () =>
                    shareEvenly(paths.filter((entry) => entry.id !== path.id))
                : undefined
            }
          >
            <div className="inspector-row-fields split-path">
              <input
                value={path.name}
                placeholder={`Path ${index + 1}`}
                aria-label={`Path ${index + 1} name`}
                onChange={(event) =>
                  setPaths(
                    paths.map((entry) =>
                      entry.id === path.id
                        ? { ...entry, name: event.target.value }
                        : entry
                    )
                  )
                }
              />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={path.percent}
                aria-label={`Path ${index + 1} percent`}
                onChange={(event) =>
                  setPaths(
                    withShare(paths, path.id, Number(event.target.value))
                  )
                }
              />
              <span aria-hidden>%</span>
            </div>
          </InspectorListRow>
        ))}
        {total === 100 ? null : (
          <button
            type="button"
            className="inspector-add-row"
            onClick={() => shareEvenly(paths)}
          >
            Share equally
          </button>
        )}
        <InspectorNote>
          A customer keeps the same path every time they come back.
        </InspectorNote>
      </InspectorListSection>
      <InspectorListSection title="How it is going">
        {stats && stats.paths.length > 0 ? (
          <>
            <SplitResults
              paths={paths.map((path, index) => ({
                ...path,
                name: path.name.trim() || `Path ${index + 1}`,
              }))}
              counts={stats.paths}
              goal={splitGoal}
              isCapped={stats.isCapped}
            />
            <button
              type="button"
              className="inspector-add-row"
              onClick={() => onChange({ ...data, countFrom: Date.now() })}
            >
              Start counting again
            </button>
            <InspectorNote>
              Do this after you change the wording, or old and new results mix.
            </InspectorNote>
          </>
        ) : (
          <InspectorNote>
            Nobody has come through here yet. The numbers appear once this
            workflow is published and customers use it.
          </InspectorNote>
        )}
      </InspectorListSection>
    </>
  )
}

/** The editor of one shop, wait or split step. Null for every other type. */
const ShopStepEditor = ({
  step,
  onChange,
  variables,
}: {
  step: BlockStep
  onChange: (next: BlockStep["data"]) => void
  variables: WorkflowVariable[]
}) => {
  switch (step.type) {
    case "products":
      return (
        <ProductsEditor
          data={step.data as ProductsNodeData}
          onChange={onChange}
          variables={variables}
        />
      )
    case "order":
      return (
        <OrderEditor
          data={step.data as OrderNodeData}
          onChange={onChange}
          variables={variables}
        />
      )
    case "wait":
      return <WaitEditor data={step.data as WaitNodeData} onChange={onChange} />
    case "split":
      return (
        <SplitEditor
          stepId={step.id}
          data={step.data as SplitNodeData}
          onChange={onChange}
        />
      )
    default:
      return null
  }
}

export default ShopStepEditor
