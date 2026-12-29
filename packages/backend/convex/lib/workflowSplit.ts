import { asString, isRecord, type JsonRecord } from "./workflowEngine"

/**
 * The Split step with no database in it: who goes down which path, and when
 * the numbers are enough to say that one path sells better. The dashboard
 * imports this too, so the test run and the canvas follow the same rules.
 */

export const MIN_SPLIT_PATHS = 2
export const MAX_SPLIT_PATHS = 4

/** Fewer customers than this on a path say nothing about its wording. */
export const ENOUGH_CUSTOMERS = 50
/** Nor does a difference of one or two orders. */
const ENOUGH_RESULTS = 10

export type SplitPath = { id: string; name: string; percent: number }

export const readSplitPaths = (data: JsonRecord): SplitPath[] =>
  (Array.isArray(data.paths) ? data.paths : [])
    .filter(isRecord)
    .map((path) => ({
      id: asString(path.id),
      name: asString(path.name).trim(),
      percent:
        typeof path.percent === "number" && Number.isFinite(path.percent)
          ? Math.max(0, path.percent)
          : 0,
    }))
    .filter((path) => path.id)

/** A number from 0 up to 1 that is always the same for the same text. */
const shareOf = (seed: string) => {
  let hash = 0x811c9dc5

  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 0x01000193)
  }

  // Ids that differ in their last letter must not land next to each other.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)

  return ((hash ^ (hash >>> 16)) >>> 0) / 0x100000000
}

/** The path this customer takes. Percents are weights, so any total works. */
export const pickSplitPath = (
  paths: SplitPath[],
  seed: string
): SplitPath | null => {
  const total = paths.reduce((sum, path) => sum + path.percent, 0)

  if (total <= 0) {
    return paths[0] ?? null
  }

  let left = shareOf(seed) * total

  for (const path of paths) {
    left -= path.percent

    if (left < 0) {
      return path
    }
  }

  return paths[paths.length - 1] ?? null
}

export type SplitCount = { pathId: string; taken: number; wins: number }

export type SplitVerdict =
  /** `missing` more customers are needed on the emptiest path. */
  | { kind: "few"; missing: number }
  | { kind: "even" }
  | { kind: "winner"; pathId: string }

/** How sure to be, stricter the more paths are compared with each other. */
const CERTAINTY: Record<number, number> = { 2: 1.96, 3: 2.39, 4: 2.64 }

/**
 * Whether one path really does better, or it only looks that way so far. A
 * standard test of two shares, the best path against the one behind it.
 */
export const judgeSplit = (counts: SplitCount[]): SplitVerdict => {
  const fewest = Math.min(...counts.map((count) => count.taken))
  const missing = Math.max(0, ENOUGH_CUSTOMERS - fewest)
  const wins = counts.reduce((sum, count) => sum + count.wins, 0)

  if (counts.length < MIN_SPLIT_PATHS || missing > 0 || wins < ENOUGH_RESULTS) {
    return { kind: "few", missing }
  }

  const [best, next] = [...counts].sort(
    (left, right) => right.wins / right.taken - left.wins / left.taken
  ) as [SplitCount, SplitCount]
  const shared = (best.wins + next.wins) / (best.taken + next.taken)
  const spread = Math.sqrt(
    shared * (1 - shared) * (1 / best.taken + 1 / next.taken)
  )
  const distance =
    spread > 0 ? (best.wins / best.taken - next.wins / next.taken) / spread : 0

  return distance >= (CERTAINTY[counts.length] ?? 2.64)
    ? { kind: "winner", pathId: best.pathId }
    : { kind: "even" }
}
