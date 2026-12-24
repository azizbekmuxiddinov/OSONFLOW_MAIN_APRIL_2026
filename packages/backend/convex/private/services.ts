import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  findBookingSettings,
  listServices,
  MAX_SERVICES,
} from "../lib/bookingStore"
import {
  dayOf,
  DEFAULT_BOOKING_RULES,
  isDay,
  isValidBreak,
  isValidHours,
  MAX_SERVICE_MINUTES,
} from "../lib/bookingTimes"
import { REMIND_CHOICES } from "../lib/bookingMessages"
import { noticeSettings } from "../lib/bookingNotices"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { MAX_PRICE, normalizeWords } from "../lib/shop"

/** What can be booked and when: the "Services and hours" page. */

const MAX_CLOSED_DATES = 100

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const serviceFields = {
  name: v.string(),
  minutes: v.number(),
  price: v.optional(v.number()),
  description: v.optional(v.string()),
}

const cleanService = (input: {
  name: string
  minutes: number
  price?: number
  description?: string
}) => {
  const name = input.name.replace(/\s+/g, " ").trim()

  if (!normalizeWords(name) || name.length > 80) {
    throw invalid("Give the service a name of up to 80 characters.")
  }

  if (
    !Number.isInteger(input.minutes) ||
    input.minutes < 5 ||
    input.minutes > MAX_SERVICE_MINUTES ||
    input.minutes % 5 !== 0
  ) {
    throw invalid("A service can take from 5 minutes to 12 hours.")
  }

  if (
    input.price !== undefined &&
    !(input.price >= 0 && input.price <= MAX_PRICE)
  ) {
    throw invalid("Enter the amount in so'm.")
  }

  return {
    name,
    minutes: input.minutes,
    price: input.price ? Math.round(input.price) : undefined,
    description: input.description?.trim().slice(0, 500) || undefined,
  }
}

const assertNameIsFree = (
  services: Doc<"services">[],
  name: string,
  except?: Id<"services">
) => {
  const wanted = normalizeWords(name)

  // The assistant tells services apart by name.
  if (
    services.some(
      (service) =>
        service._id !== except && normalizeWords(service.name) === wanted
    )
  ) {
    throw invalid("You already have a service with this name.")
  }
}

const getOwned = async (
  ctx: QueryCtx | MutationCtx,
  serviceId: Id<"services">
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const service = await ctx.db.get(serviceId)

  if (!service || service.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Service not found" })
  }

  return { organizationId: orgId, service }
}

export const getSetup = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [services, settings] = await Promise.all([
      listServices(ctx, orgId),
      findBookingSettings(ctx, orgId),
    ])
    const {
      hours,
      closedDates,
      capacity,
      noticeMinutes,
      daysAhead,
      breakTime,
    } = settings ?? DEFAULT_BOOKING_RULES

    return {
      takesBookings: settings?.takesBookings ?? false,
      settings: {
        hours,
        closedDates,
        capacity,
        noticeMinutes,
        daysAhead,
        breakTime,
      },
      messages: noticeSettings(settings),
      services: services.map(
        ({ _id, name, minutes, price, description, isActive }) => ({
          _id,
          name,
          minutes,
          price,
          description,
          isActive,
        })
      ),
    }
  },
})

export const create = mutation({
  args: serviceFields,
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const service = cleanService(args)
    const existing = await listServices(ctx, orgId)

    if (existing.length >= MAX_SERVICES) {
      throw invalid(`You can list up to ${MAX_SERVICES} services.`)
    }

    assertNameIsFree(existing, service.name)

    const now = Date.now()

    return await ctx.db.insert("services", {
      organizationId: orgId,
      ...service,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
  },
})

export const update = mutation({
  args: { serviceId: v.id("services"), ...serviceFields },
  handler: async (ctx, args) => {
    const { organizationId, service } = await getOwned(ctx, args.serviceId)
    const next = cleanService(args)

    assertNameIsFree(
      await listServices(ctx, organizationId),
      next.name,
      service._id
    )

    await ctx.db.patch(service._id, { ...next, updatedAt: Date.now() })
  },
})

export const setActive = mutation({
  args: { serviceId: v.id("services"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const { service } = await getOwned(ctx, args.serviceId)

    await ctx.db.patch(service._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    })
  },
})

/** Bookings keep their own copy of the service, so they stay as they are. */
export const remove = mutation({
  args: { serviceId: v.id("services") },
  handler: async (ctx, args) => {
    const { service } = await getOwned(ctx, args.serviceId)

    await ctx.db.delete(service._id)
  },
})

const writeSettings = async (
  ctx: MutationCtx,
  organizationId: string,
  change: Partial<
    Omit<
      Doc<"bookingSettings">,
      "_id" | "_creationTime" | "organizationId" | "updatedAt"
    >
  >
) => {
  const existing = await findBookingSettings(ctx, organizationId)
  const updatedAt = Date.now()

  if (existing) {
    await ctx.db.patch(existing._id, { ...change, updatedAt })
  } else {
    await ctx.db.insert("bookingSettings", {
      organizationId,
      takesBookings: false,
      ...DEFAULT_BOOKING_RULES,
      ...change,
      updatedAt,
    })
  }
}

export const setTakesBookings = mutation({
  args: { takesBookings: v.boolean() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (args.takesBookings) {
      const services = await listServices(ctx, orgId)

      if (!services.some((service) => service.isActive)) {
        throw invalid("Add a service first.")
      }
    }

    await writeSettings(ctx, orgId, { takesBookings: args.takesBookings })
  },
})

export const saveSettings = mutation({
  args: {
    hours: v.array(
      v.object({ day: v.number(), open: v.number(), close: v.number() })
    ),
    closedDates: v.array(v.string()),
    capacity: v.number(),
    noticeMinutes: v.number(),
    daysAhead: v.number(),
    breakTime: v.optional(v.object({ start: v.number(), end: v.number() })),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const isWhole = (value: number, from: number, to: number) =>
      Number.isInteger(value) && value >= from && value <= to

    if (args.hours.length === 0) {
      throw invalid("Choose at least one open day.")
    }

    if (!isValidHours(args.hours)) {
      throw invalid("Closing time must be after opening time.")
    }

    if (args.breakTime && !isValidBreak(args.breakTime)) {
      throw invalid("The break must end after it starts.")
    }

    if (!args.closedDates.every(isDay)) {
      throw invalid("Check the days off.")
    }

    if (
      !isWhole(args.capacity, 1, 50) ||
      !isWhole(args.noticeMinutes, 0, 14 * 24 * 60) ||
      !isWhole(args.daysAhead, 1, 180)
    ) {
      throw invalid("Check the booking rules.")
    }

    const today = dayOf(Date.now())
    const closedDates = [...new Set(args.closedDates)]
      .filter((day) => day >= today)
      .sort()

    if (closedDates.length > MAX_CLOSED_DATES) {
      throw invalid(`You can add up to ${MAX_CLOSED_DATES} days off.`)
    }

    await writeSettings(ctx, orgId, {
      hours: [...args.hours].sort((left, right) => left.day - right.day),
      closedDates,
      capacity: args.capacity,
      noticeMinutes: args.noticeMinutes,
      daysAhead: args.daysAhead,
      breakTime: args.breakTime,
    })
  },
})

export const saveMessages = mutation({
  args: { tellsChanges: v.boolean(), remindMinutes: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (!(REMIND_CHOICES as readonly number[]).includes(args.remindMinutes)) {
      throw invalid("Check the booking rules.")
    }

    await writeSettings(ctx, orgId, args)
  },
})
