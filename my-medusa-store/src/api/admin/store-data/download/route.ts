import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { adminLangOf } from "../../../../lib/admin-lang"
import { InvalidRangeError, resolveRange } from "../../../../lib/analytics/time"
import { buildDownload } from "../../../../lib/store-data/files"
import { sourceFor } from "../../../../lib/store-data/source"
import type { DownloadQuery } from "../validators"

/**
 * The store's data as a file: a workbook with a sheet per table, one table as
 * CSV, or JSON for an agent.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { dataset, format, preset, from, to, customers } =
    req.validatedQuery as DownloadQuery

  if (format === "csv" && !dataset) {
    return res.status(400).json({ message: "Un CSV lleva una sola tabla: elegí cuál." })
  }

  let range: ReturnType<typeof resolveRange>
  try {
    range = resolveRange({ preset, from, to })
  } catch (error) {
    if (error instanceof InvalidRangeError) {
      return res.status(400).json({ message: error.message })
    }
    throw error
  }

  const { filename, type, body } = await buildDownload(sourceFor(req.scope, range), {
    only: dataset ?? null,
    format,
    lang: adminLangOf(req.headers),
    customers: customers === "true",
  })

  res
    .set({
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    })
    .send(body)
}
