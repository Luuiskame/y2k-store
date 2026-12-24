import { z } from "@medusajs/framework/zod"

import { PRESETS } from "../../lib/analytics/time"

const queryInt = (min: number, max: number, unasked: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() !== "" ? Number(value) : value,
    z.number().int().min(min).max(max).default(unasked)
  )

export const DEFAULT_LIMIT = 1000
export const MAX_LIMIT = 5000

/** What can be asked of a dataset at `/data/:dataset`. */
export const DataQuerySchema = z.object({
  preset: z.enum(PRESETS).optional(),
  from: z.string().max(10).optional(),
  to: z.string().max(10).optional(),
  format: z.enum(["json", "csv"]).default("json"),
  limit: queryInt(1, MAX_LIMIT, DEFAULT_LIMIT),
  offset: queryInt(0, 1_000_000, 0),
})

export type DataQuery = z.infer<typeof DataQuerySchema>
