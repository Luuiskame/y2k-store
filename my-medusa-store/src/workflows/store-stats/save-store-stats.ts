import {
  WorkflowResponse,
  createWorkflow,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, releaseLockStep } from "@medusajs/medusa/core-flows"

import { saveDaysStep, saveInventoryStep, saveVisitsStep } from "./steps"

const LOCK = "store-stats"

/**
 * Keeps for good what is only in Redis: the finished days, the visits that
 * are over and tonight's stock. The nightly job runs it on the worker and the
 * button in Estadísticas on the server, so a lock both see keeps them apart.
 * Running it twice changes nothing.
 */
export const saveStoreStatsWorkflow = createWorkflow(
  "save-store-stats",
  function () {
    acquireLockStep({ key: LOCK, timeout: 5, ttl: 5 * 60 })

    const days = saveDaysStep()
    const visits = saveVisitsStep()
    const inventory = saveInventoryStep()

    releaseLockStep({ key: LOCK })

    const result = transform(
      { days, visits, inventory },
      ({ days, visits, inventory }) => ({ days, visits, inventory })
    )
    return new WorkflowResponse(result)
  }
)
