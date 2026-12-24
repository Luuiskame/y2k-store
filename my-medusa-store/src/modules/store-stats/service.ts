import { MedusaService } from "@medusajs/framework/utils"

import StatsDay from "./models/stats-day"
import StatsInventoryDay from "./models/stats-inventory-day"
import StatsKey from "./models/stats-key"
import StatsVisit from "./models/stats-visit"

class StoreStatsModuleService extends MedusaService({
  StatsDay,
  StatsVisit,
  StatsInventoryDay,
  StatsKey,
}) {}

export default StoreStatsModuleService
