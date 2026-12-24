import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { isLiveStore } from "../lib/store-data/live-store"
import { saveStoreStatsWorkflow } from "../workflows/store-stats/save-store-stats"

/**
 * Once a night the day's statistics go from Redis to Postgres. One batch and
 * not a write per visit: Neon charges for the time it is awake, and this
 * wakes it for a few seconds.
 */
export default async function saveStoreStatsJob(container: MedusaContainer) {
  if (!isLiveStore()) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const { result } = await saveStoreStatsWorkflow(container).run()
    logger.info(
      `[store-stats] saved ${result.days.saved} days, ${result.visits.saved} visits and ${result.inventory.saved} stock records; restored ${result.days.restored} days`
    )
  } catch (error) {
    // Tomorrow's run picks up whatever this one left.
    logger.error(`[store-stats] nothing saved: ${(error as Error).message}`)
  }
}

export const config = {
  name: "save-store-stats",
  // 3:30 am in Honduras; the servers run in UTC.
  schedule: "30 9 * * *",
}
