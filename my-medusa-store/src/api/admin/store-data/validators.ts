import { z } from "@medusajs/framework/zod"

import { PRESETS } from "../../../lib/analytics/time"
import { DATASET_NAMES, DatasetName } from "../../../lib/store-data/datasets"
import { FORMATS } from "../../../lib/store-data/files"
import { KEY_NAME_MAX } from "../../../lib/store-data/limits"

/** The download buttons: everything, or one table of it. */
export const DownloadSchema = z.object({
  dataset: z.enum(DATASET_NAMES as [DatasetName, ...DatasetName[]]).optional(),
  format: z.enum(FORMATS).default("xlsx"),
  preset: z.enum(PRESETS).optional(),
  from: z.string().max(10).optional(),
  to: z.string().max(10).optional(),
  /** With the customers' names and phones. */
  customers: z.enum(["true", "false"]).default("true"),
})

export type DownloadQuery = z.infer<typeof DownloadSchema>

export const NewDataKeySchema = z.object({
  name: z.string().trim().min(1).max(KEY_NAME_MAX),
  customers: z.boolean().default(true),
})

export type NewDataKeyBody = z.infer<typeof NewDataKeySchema>
