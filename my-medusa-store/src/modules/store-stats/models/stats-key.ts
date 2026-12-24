import { model } from "@medusajs/framework/utils"

/**
 * A key to read the store's data at `/data` (see api/data). The key itself is
 * shown once, when it is made; only its hash is kept.
 */
const StatsKey = model.define("stats_key", {
  id: model.id({ prefix: "skey" }).primaryKey(),
  name: model.text(),
  hash: model.text().unique(),
  /** Its beginning and its end, to tell one from another in the list. */
  hint: model.text(),
  /** Whether it also gets the customers' names and phones. */
  customers: model.boolean().default(true),
})

export default StatsKey
