import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { isLiveStore } from "../../../../lib/store-data/live-store"
import { readSavedStatus } from "../../../../lib/store-data/status"
import { saveStoreStatsWorkflow } from "../../../../workflows/store-stats/save-store-stats"

/** How much of the statistics is in Postgres, for good. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ saved: await readSavedStatus(req.scope) })
}

/** "Guardar ahora": what the nightly job does, without waiting for it. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isLiveStore()) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Esta es una copia de la tienda en una computadora: desde acá no se guardan estadísticas."
    )
  }

  const { result } = await saveStoreStatsWorkflow(req.scope).run()
  if (result.days.failed || result.visits.failed || result.inventory.failed) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "No se pudo guardar todo. Probá de nuevo en unos minutos."
    )
  }
  res.json({ saved: await readSavedStatus(req.scope) })
}
