const DAY_MS = 24 * 60 * 60 * 1000

/** Contacts of messaging apps and of the developer API. */
export const SESSION_DURATION_MS = DAY_MS

/** A website visitor, counted from their last visit. */
export const VISITOR_SESSION_MS = 14 * DAY_MS

/** The same, once they have ordered or left a way to reach them. */
export const KNOWN_VISITOR_SESSION_MS = 90 * DAY_MS
