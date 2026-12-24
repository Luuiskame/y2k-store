import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { toEnglish } from "../../../lib/admin-lang"
import {
  InvalidRangeError,
  ResolvedRange,
  STORE_TIME_ZONE,
  resolveRange,
} from "../../../lib/analytics/time"
import { sharedAnswers } from "../../../lib/store-data/answers"
import { toCsv } from "../../../lib/store-data/csv"
import {
  DATASETS,
  DATASET_NAMES,
  isDatasetName,
  readDataset,
  tableOf,
} from "../../../lib/store-data/datasets"
import { sourceFor } from "../../../lib/store-data/source"
import { keyOf } from "../access"
import type { DataQuery } from "../validators"

/** One dataset, as JSON records or as a CSV table. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { customers } = keyOf(req)

  const name = req.params.dataset
  if (!isDatasetName(name)) {
    return res.status(404).json({
      message: `There is no such dataset. There are: ${DATASET_NAMES.join(", ")}. \`GET /data\` describes them.`,
    })
  }

  const { preset, from, to, format, limit, offset } = req.validatedQuery as DataQuery
  let range: ResolvedRange
  try {
    range = resolveRange({ preset, from, to })
  } catch (error) {
    if (error instanceof InvalidRangeError) {
      return res.status(400).json({ message: toEnglish(error.message) })
    }
    throw error
  }

  const { period, paged } = DATASETS[name]
  const days = { from: range.current.from, to: range.current.to }
  const page = paged ? { limit, offset } : { limit: 0, offset: 0 }

  const { body, headers } = await sharedAnswers().get(
    // The preset too: it decides what the period is compared with.
    JSON.stringify([name, format, customers, page, period ? [preset, days] : null]),
    async () => {
      const source = sourceFor(req.scope, range)
      const answer = await readDataset(source, name, { ...page, customers })
      const { total } = answer
      const next = paged && offset + limit < total ? offset + limit : null

      if (format === "csv") {
        return {
          body: toCsv(tableOf(name, answer), null),
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "X-Total": String(total),
            ...(next === null ? {} : { "X-Next-Offset": String(next) }),
          },
        }
      }
      return {
        body: JSON.stringify({
          dataset: name,
          generated_at: new Date().toISOString(),
          period: period ? { ...days, time_zone: STORE_TIME_ZONE } : null,
          currency: await source.currency(),
          total,
          ...(paged ? { limit, offset, next_offset: next } : {}),
          records: answer.records,
        }),
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    }
  )

  res.set(headers).send(body)
}
