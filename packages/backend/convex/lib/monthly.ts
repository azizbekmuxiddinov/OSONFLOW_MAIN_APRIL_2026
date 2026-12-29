/**
 * Paying monthly, as the shop itself offers it. Osonflow only shows the owner's
 * terms and works out the sums: it is not a loan and not a way to pay here. A
 * person of the shop agrees it with the customer, and an order's total stays
 * the cash total. No database in here; the dashboard shows the same sums.
 */

export const MAX_MONTHLY_PLANS = 6
export const MAX_MONTHS = 36
export const MAX_MARKUP = 200
export const MAX_MONTHLY_NOTE = 500

export type MonthlyPlan = {
  months: number
  /** Percent the shop adds to the cash price. */
  markup: number
}

export type MonthlyTerms = {
  isOn: boolean
  plans: MonthlyPlan[]
  /** The smallest sum that can be paid monthly. */
  minOrder?: number
  /** Their conditions in their own words. */
  note?: string
}

export type MonthlyPrice = { months: number; perMonth: number }

/** Null unless the owner has switched it on and there is something to show. */
export const activeMonthly = (terms: MonthlyTerms | undefined) =>
  terms?.isOn && terms.plans.length > 0 ? terms : null

/** Rounded up, so nobody is told less than they will be asked for. */
export const perMonth = (amount: number, { months, markup }: MonthlyPlan) => {
  const whole = (amount * (100 + markup)) / 100 / months
  const step = whole >= 10_000 ? 1000 : 100

  return Math.ceil(whole / step) * step
}

/** Every way to pay this sum monthly, shortest first; none when it is too small. */
export const monthlyPrices = (
  terms: MonthlyTerms | null,
  amount: number
): MonthlyPrice[] =>
  !terms || amount <= 0 || amount < (terms.minOrder ?? 0)
    ? []
    : [...terms.plans]
        .sort((left, right) => left.months - right.months)
        .map((plan) => ({
          months: plan.months,
          perMonth: perMonth(amount, plan),
        }))

/** The one to show beside a price: the smallest payment there is. */
export const smallestMonthly = (prices: MonthlyPrice[]) =>
  prices.reduce<MonthlyPrice | null>(
    (best, item) => (!best || item.perMonth < best.perMonth ? item : best),
    null
  )

const ASKS_MONTHLY =
  /(^|[^\p{L}])(muddatli|nasiya\p{L}*|bo.?lib[ -]to.?la\p{L}*|bo.?lib[ -]bo.?lib|oyma[ -]oy|oylik to.?lov\p{L}*|oyiga|kredit\p{L}*|муддатли|насия\p{L}*|бўлиб[ -]тўла\p{L}*|ойма[ -]ой|ойига|рас+роч\p{L}*|кредит\p{L}*|в месяц|помесячн\p{L}*|по месяцам|частями|ras+roch\p{L}*|instal+ment\p{L}*|monthly|per month|a month)(?!\p{L})/iu

/** The customer brought it up themselves; nobody is signed up for it unasked. */
export const mentionsMonthly = (text: string) => ASKS_MONTHLY.test(text)

export const asksForSum = (text: string) =>
  /qan(?:cha|aqa)|necha|сколько|почём|почем|канча|қанча|неча|how much|\d\s*-?\s*(?:oy|ой|мес|month|mes)/iu.test(
    text
  )

/** "12 oyga", "на 6 месяцев", "for 3 months": the length they named last. */
export const monthsNamed = (texts: string[], plans: MonthlyPlan[]) => {
  for (const text of [...texts].reverse()) {
    const found = /(\d{1,2})\s*-?\s*(?:oy|ой|мес|month|mes)/iu.exec(text)?.[1]
    const plan = plans.find((item) => item.months === Number(found))

    if (plan) {
      return plan.months
    }
  }

  return null
}
