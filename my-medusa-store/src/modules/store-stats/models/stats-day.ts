import { model } from "@medusajs/framework/utils"

/**
 * One finished day of storefront traffic, as Redis counted it
 * (`DaySnapshot` in lib/analytics/traffic.ts). Kept whole: it is read back
 * into Redis if Redis ever loses it, never queried piece by piece.
 */
const StatsDay = model.define("stats_day", {
  id: model.id({ prefix: "sday" }).primaryKey(),
  /** Store-local day, `YYYY-MM-DD`. */
  day: model.text().unique(),
  visitors: model.number(),
  visitors_sketch: model.text().nullable(),
  hashes: model.json(),
})

export default StatsDay
