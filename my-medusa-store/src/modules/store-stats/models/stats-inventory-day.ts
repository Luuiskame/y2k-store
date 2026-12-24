import { model } from "@medusajs/framework/utils"

/**
 * What was in stock on a day: Medusa only knows how many there are now. Taken
 * once, at night.
 */
const StatsInventoryDay = model.define("stats_inventory_day", {
  id: model.id({ prefix: "sinv" }).primaryKey(),
  day: model.text().unique(),
  /** `InventoryTotals` in lib/inventory-value.ts. */
  totals: model.json(),
  /** Units free to sell of each variant, by its id. */
  units: model.json(),
})

export default StatsInventoryDay
