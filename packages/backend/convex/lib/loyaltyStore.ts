import { ConvexError } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { customerPhone } from "./customers"
import { bonusEndsAt, bonusLimit, paidForGoods, shareOf } from "./loyalty"
import type { Quote } from "./shop"

/**
 * Cashback balances. Money only ever moves through `post`, which writes the
 * entry and the balance in the same transaction and refuses to go below zero,
 * so a balance is always the sum of its entries. Two orders at once meet on
 * the account row, and the database makes the second one look again.
 */

type Ctx = QueryCtx | MutationCtx
type Settings = Doc<"loyaltySettings">
type Account = Doc<"loyaltyAccounts">
type Entry = Doc<"loyaltyEntries">

const PROOF_ORDERS = 50
const OWED_ORDERS = 50

export const getLoyaltySettings = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("loyaltySettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const findAccount = async (
  ctx: Ctx,
  organizationId: string,
  phone: string
) =>
  await ctx.db
    .query("loyaltyAccounts")
    .withIndex("by_organization_id_and_phone", (q) =>
      q.eq("organizationId", organizationId).eq("phone", phone)
    )
    .unique()

const hasEnded = (account: Account, settings: Settings | null, now: number) => {
  // Nobody can spend while cashback is off, so nothing ends then either.
  const endsAt = settings?.isActive ? bonusEndsAt(account, settings) : undefined

  return endsAt !== undefined && endsAt <= now
}

/* ── whose balance may be seen ──────────────────────────────────────────── */

/**
 * The rule. A balance belongs to a phone number, and anyone can type anyone's
 * number. So a chat may see or spend the balance of a phone only when the same
 * contact has already placed an order with that phone and that order now
 * stands as delivered: the courier has reached a person on that number and
 * handed the goods over for cash. A typed number, an order still on its way,
 * a cancelled one, or a delivery to the same phone from some other chat prove
 * nothing. Everybody else gets the same neutral sentence whether that phone
 * has a balance or not, so the answer itself gives nothing away. The one thing
 * told without proof is what the order being placed will earn.
 *
 * It is judged again inside the transaction that places the order.
 */
export const provenPhones = async (
  ctx: Ctx,
  organizationId: string,
  contactSessionId: Id<"contactSessions">
) => {
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", contactSessionId)
    )
    .order("desc")
    .take(PROOF_ORDERS)

  return Array.from(
    new Set(
      orders
        .filter(
          (order) =>
            order.organizationId === organizationId &&
            order.status === "delivered"
        )
        .map((order) => customerPhone(order.phone))
        .filter((phone): phone is string => phone !== null)
    )
  )
}

export type ContactBonus = {
  percent: number
  maxShare: number
  /** False: say nothing about any balance. `balance` is then 0. */
  isProven: boolean
  balance: number
  endsAt?: number
}

/** Null when the business gives no cashback. */
export const bonusOfContact = async (
  ctx: Ctx,
  args: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    /** Unset: whichever of this contact's proven numbers has a balance. */
    phone?: string
  },
  known?: Settings | null
): Promise<ContactBonus | null> => {
  const settings =
    known ?? (await getLoyaltySettings(ctx, args.organizationId))

  if (!settings?.isActive) {
    return null
  }

  const proven = await provenPhones(
    ctx,
    args.organizationId,
    args.contactSessionId
  )
  const typed = args.phone ? customerPhone(args.phone) : null
  const phones = args.phone ? proven.filter((phone) => phone === typed) : proven
  const terms = { percent: settings.percent, maxShare: settings.maxShare }

  for (const phone of phones) {
    const account = await findAccount(ctx, args.organizationId, phone)

    if (account?.balance && !hasEnded(account, settings, Date.now())) {
      return {
        ...terms,
        isProven: true,
        balance: account.balance,
        endsAt: bonusEndsAt(account, settings),
      }
    }
  }

  return { ...terms, isProven: phones.length > 0, balance: 0 }
}

export type QuoteBonus = ContactBonus & {
  /** The most this order may be paid with. 0: there is nothing to offer. */
  canUse: number
}

/** What cashback this contact can use on this priced order. */
export const bonusOnQuote = async (
  ctx: Ctx,
  args: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone: string
    quote: Pick<Quote, "subtotal" | "discount">
  }
): Promise<QuoteBonus | null> => {
  const bonus = await bonusOfContact(ctx, args)

  return (
    bonus && {
      ...bonus,
      canUse: bonusLimit(args.quote, bonus.maxShare, bonus.balance),
    }
  )
}

/* ── moving money ───────────────────────────────────────────────────────── */

const addToTotals = async (
  ctx: MutationCtx,
  organizationId: string,
  change: Partial<
    Omit<Doc<"loyaltyTotals">, "_id" | "_creationTime" | "organizationId">
  >
) => {
  const row = await ctx.db
    .query("loyaltyTotals")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()
  const base = row ?? {
    given: 0,
    used: 0,
    ended: 0,
    owed: 0,
    paidOrders: 0,
    paidOrdersTotal: 0,
    customersBack: 0,
  }
  const next = {
    given: base.given + (change.given ?? 0),
    used: base.used + (change.used ?? 0),
    ended: base.ended + (change.ended ?? 0),
    owed: base.owed + (change.owed ?? 0),
    paidOrders: base.paidOrders + (change.paidOrders ?? 0),
    paidOrdersTotal: base.paidOrdersTotal + (change.paidOrdersTotal ?? 0),
    customersBack: base.customersBack + (change.customersBack ?? 0),
  }

  if (row) {
    await ctx.db.patch(row._id, next)
  } else {
    await ctx.db.insert("loyaltyTotals", { organizationId, ...next })
  }
}

const readAccount = async (ctx: MutationCtx, id: Id<"loyaltyAccounts">) => {
  const account = await ctx.db.get(id)

  if (!account) {
    throw new Error("Cashback account is missing")
  }

  return account
}

/** The only way a balance changes. */
const post = async (
  ctx: MutationCtx,
  accountId: Id<"loyaltyAccounts">,
  amount: number,
  entry: Pick<
    Entry,
    "kind" | "orderId" | "orderNumber" | "reason" | "byUserId"
  >
) => {
  const account = await readAccount(ctx, accountId)
  const balance = account.balance + amount

  if (!Number.isInteger(amount) || amount === 0 || balance < 0) {
    throw new Error("Cashback cannot move that much")
  }

  const now = Date.now()

  await ctx.db.patch(accountId, {
    balance,
    // An order or a gift starts the days over; taking something back does not.
    ...(amount > 0 || entry.kind === "used" ? { activeAt: now } : {}),
  })
  await ctx.db.insert("loyaltyEntries", {
    organizationId: account.organizationId,
    accountId,
    amount,
    createdAt: now,
    ...entry,
  })
  await addToTotals(ctx, account.organizationId, {
    owed: amount,
    ...(entry.kind === "used" || entry.kind === "used_returned"
      ? { used: -amount }
      : entry.kind === "ended"
        ? { ended: -amount }
        : { given: amount }),
  })
}

/** Writes off a balance whose days have passed, before anything else is done. */
const endIfDue = async (
  ctx: MutationCtx,
  accountId: Id<"loyaltyAccounts">,
  settings: Settings | null
) => {
  const account = await readAccount(ctx, accountId)
  const now = Date.now()

  if (account.balance > 0 && hasEnded(account, settings, now)) {
    await post(ctx, accountId, -account.balance, { kind: "ended" })
    await ctx.db.patch(accountId, {
      lapsed: account.lapsed + account.balance,
      lapsedAt: now,
    })
  }

  return await readAccount(ctx, accountId)
}

/** Makes sure exactly one look at whether this balance has ended is waiting. */
export const planExpiry = async (
  ctx: MutationCtx,
  account: Account,
  settings: Settings | null,
  { again = false }: { again?: boolean } = {}
) => {
  const endsAt = settings?.isActive ? bonusEndsAt(account, settings) : undefined

  if (
    endsAt === undefined ||
    account.balance === 0 ||
    (!again && (account.expiryCheckAt ?? 0) > Date.now())
  ) {
    return
  }

  await ctx.db.patch(account._id, { expiryCheckAt: endsAt })
  await ctx.scheduler.runAt(
    endsAt,
    (internal as any).system.loyalty.expireAccount,
    { accountId: account._id, checkAt: endsAt }
  )
}

export const expireAccount = async (
  ctx: MutationCtx,
  accountId: Id<"loyaltyAccounts">,
  checkAt: number
) => {
  const account = await ctx.db.get(accountId)

  // A newer look has been planned since.
  if (!account || account.expiryCheckAt !== checkAt) {
    return
  }

  await ctx.db.patch(accountId, { expiryCheckAt: undefined })

  const settings = await getLoyaltySettings(ctx, account.organizationId)
  await planExpiry(ctx, await endIfDue(ctx, accountId, settings), settings)
}

export const accountFor = async (
  ctx: MutationCtx,
  organizationId: string,
  phone: string
) =>
  (await findAccount(ctx, organizationId, phone))?._id ??
  (await ctx.db.insert("loyaltyAccounts", {
    organizationId,
    phone,
    balance: 0,
    paidOrders: 0,
    activeAt: Date.now(),
    lapsed: 0,
  }))

/* ── orders ─────────────────────────────────────────────────────────────── */

const findOrderRow = async (ctx: Ctx, orderId: Id<"orders">) =>
  await ctx.db
    .query("loyaltyOrders")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .unique()

/**
 * Fixes the percent an order will earn. It is the one that was on while the
 * order was open, because that is what the customer was told: changing the
 * percent later, or switching cashback off, does not break that word. An order
 * already delivered when cashback was switched on earns nothing.
 */
export const promiseBonus = async (
  ctx: MutationCtx,
  order: Doc<"orders">
): Promise<Doc<"loyaltyOrders"> | null> => {
  const existing = await findOrderRow(ctx, order._id)

  if (existing || order.status === "delivered") {
    return existing
  }

  const settings = await getLoyaltySettings(ctx, order.organizationId)

  if (!settings?.isActive) {
    return null
  }

  const rowId = await ctx.db.insert("loyaltyOrders", {
    organizationId: order.organizationId,
    orderId: order._id,
    percent: settings.percent,
    used: 0,
    earned: 0,
    lapsed: 0,
    owes: false,
  })

  return await ctx.db.get(rowId)
}

/** What an order puts on the balance once it is delivered. */
export const bonusEarnedBy = (
  order: Pick<
    Doc<"orders">,
    "subtotal" | "discount" | "bonusUsed" | "phone"
  >,
  percent: number
) =>
  // A made-up number has no balance to put it on.
  customerPhone(order.phone) ? shareOf(paidForGoods(order), percent) : 0

/** Counts an order paid with cashback once, and uncounts it. */
const countPaidOrder = async (
  ctx: MutationCtx,
  accountId: Id<"loyaltyAccounts">,
  order: Doc<"orders">,
  direction: 1 | -1
) => {
  const account = await readAccount(ctx, accountId)
  const paidOrders = account.paidOrders + direction

  await ctx.db.patch(accountId, { paidOrders })
  await addToTotals(ctx, order.organizationId, {
    paidOrders: direction,
    paidOrdersTotal: direction * order.total,
    customersBack:
      direction === 1 && paidOrders === 1
        ? 1
        : direction === -1 && paidOrders === 0
          ? -1
          : 0,
  })
}

const settleUsed = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  row: Doc<"loyaltyOrders">,
  settings: Settings | null
) => {
  const want = order.status === "cancelled" ? 0 : (order.bonusUsed ?? 0)
  const about = { orderId: order._id, orderNumber: order.number }

  if (want === row.used) {
    return
  }

  if (want < row.used) {
    // Back to whoever paid, even if the phone on the order has changed since.
    await post(ctx, row.usedAccountId!, row.used - want, {
      kind: "used_returned",
      ...about,
    })
    await countPaidOrder(ctx, row.usedAccountId!, order, -1)
  } else {
    const phone = customerPhone(order.phone)
    const accountId =
      row.usedAccountId ??
      (phone
        ? (await findAccount(ctx, order.organizationId, phone))?._id
        : undefined)
    const balance = accountId
      ? (await endIfDue(ctx, accountId, settings)).balance
      : 0

    if (!accountId || balance < want - row.used) {
      throw new ConvexError({
        code: "BONUS_SPENT",
        message:
          "The customer no longer has the cashback this order was paid with.",
      })
    }

    await post(ctx, accountId, row.used - want, { kind: "used", ...about })
    await countPaidOrder(ctx, accountId, order, 1)
    row.usedAccountId = accountId
  }

  row.used = want
  await ctx.db.patch(row._id, { used: want, usedAccountId: row.usedAccountId })
}

const settleEarned = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  row: Doc<"loyaltyOrders">,
  settings: Settings | null
) => {
  const phone = customerPhone(order.phone)
  const about = { orderId: order._id, orderNumber: order.number }
  const want =
    order.status === "delivered" ? bonusEarnedBy(order, row.percent) : 0
  let { earned, earnedAccountId, earnedAt } = row
  let lapsed = 0
  let owes = false

  if (earned > 0 && earnedAccountId) {
    let holder = await endIfDue(ctx, earnedAccountId, settings)

    // Set aside by an earlier run; what is due now is worked out afresh.
    if (row.lapsed > 0) {
      await ctx.db.patch(holder._id, { lapsed: holder.lapsed + row.lapsed })
      holder = await readAccount(ctx, holder._id)
    }

    // The phone was corrected: the cashback follows it, unless some of it is
    // already spent by the number that had it.
    const isMoving =
      want > 0 &&
      phone !== null &&
      holder.phone !== phone &&
      holder.balance >= earned
    const back = isMoving ? earned : earned - want

    if (back > 0) {
      const taken = Math.min(back, holder.balance)

      if (taken > 0) {
        await post(ctx, holder._id, -taken, { kind: "earned_undone", ...about })
        earned -= taken
      }

      const missing = back - taken

      if (
        missing > 0 &&
        holder.lapsedAt !== undefined &&
        (earnedAt ?? 0) <= holder.lapsedAt
      ) {
        lapsed = Math.min(holder.lapsed, missing)
        await ctx.db.patch(holder._id, { lapsed: holder.lapsed - lapsed })
      }

      owes = missing > lapsed
    }

    if (earned === 0) {
      earnedAccountId = undefined
      earnedAt = undefined
    }
  }

  if (want > earned) {
    earnedAccountId ??= await accountFor(ctx, order.organizationId, phone!)
    await endIfDue(ctx, earnedAccountId, settings)
    await post(ctx, earnedAccountId, want - earned, {
      kind: "earned",
      ...about,
    })
    earned = want
    earnedAt = Date.now()
  }

  if (
    earned !== row.earned ||
    lapsed !== row.lapsed ||
    owes !== row.owes ||
    earnedAccountId !== row.earnedAccountId
  ) {
    Object.assign(row, { earned, earnedAccountId, earnedAt, lapsed, owes })
    await ctx.db.patch(row._id, {
      earned,
      earnedAccountId,
      earnedAt,
      lapsed,
      owes,
    })
  }

  if ((order.bonusEarned ?? 0) !== want) {
    await ctx.db.patch(order._id, { bonusEarned: want || undefined })
  }
}

/**
 * Makes the balances match an order as it now stands. What the order should
 * have moved is worked out from the order alone and compared with what it has
 * moved so far, so running it again, in any order, changes nothing.
 */
export const settleOrder = async (ctx: MutationCtx, order: Doc<"orders">) => {
  const row = await promiseBonus(ctx, order)

  if (!row) {
    return
  }

  const settings = await getLoyaltySettings(ctx, order.organizationId)
  const before = { used: row.used, earned: row.earned }

  // Spent cashback first: an order cannot be paid with what it earns itself,
  // and what a cancelled order gives back is there to be taken for the rest.
  await settleUsed(ctx, order, row, settings)
  await settleEarned(ctx, order, row, settings)

  if (row.used === before.used && row.earned === before.earned) {
    return
  }

  for (const accountId of new Set([row.usedAccountId, row.earnedAccountId])) {
    if (!accountId) {
      continue
    }

    // Something undone earlier may still be waiting for a balance to come.
    const owing = await ctx.db
      .query("loyaltyOrders")
      .withIndex("by_earned_account_id_and_owes", (q) =>
        q.eq("earnedAccountId", accountId).eq("owes", true)
      )
      .take(OWED_ORDERS)

    for (const other of owing) {
      const otherOrder = await ctx.db.get(other.orderId)

      if (otherOrder) {
        await settleEarned(ctx, otherOrder, other, settings)
      }
    }

    await planExpiry(ctx, await readAccount(ctx, accountId), settings)
  }
}

/* ── by hand ────────────────────────────────────────────────────────────── */

export const changeByHand = async (
  ctx: MutationCtx,
  args: {
    organizationId: string
    phone: string
    amount: number
    reason: string
    byUserId: string
  }
) => {
  const settings = await getLoyaltySettings(ctx, args.organizationId)
  const accountId = await accountFor(ctx, args.organizationId, args.phone)
  const { balance } = await endIfDue(ctx, accountId, settings)

  if (balance + args.amount < 0) {
    throw new ConvexError({
      code: "INVALID_INPUT",
      message: "The customer does not have that much cashback.",
    })
  }

  await post(ctx, accountId, args.amount, {
    kind: args.amount > 0 ? "added" : "removed",
    reason: args.reason,
    byUserId: args.byUserId,
  })
  await planExpiry(ctx, await readAccount(ctx, accountId), settings)
}
