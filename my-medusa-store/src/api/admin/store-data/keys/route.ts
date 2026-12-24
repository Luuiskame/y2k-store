import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { MAX_KEYS, forgetKeys, lastUses, newKey } from "../../../../lib/store-data/keys"
import { STORE_STATS_MODULE } from "../../../../modules/store-stats"
import type StoreStatsModuleService from "../../../../modules/store-stats/service"
import { createDataKeyWorkflow } from "../../../../workflows/store-stats/data-keys"
import type { NewDataKeyBody } from "../validators"

const LISTED = ["id", "name", "hint", "customers", "created_at"] as const

/** The keys that can read the store's data now, and when each was last used. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const stats: StoreStatsModuleService = req.scope.resolve(STORE_STATS_MODULE)
  const keys = await stats.listStatsKeys(
    {},
    { select: [...LISTED], order: { created_at: "DESC" }, take: MAX_KEYS }
  )
  const uses = await lastUses(
    req.scope.resolve(Modules.CACHE),
    keys.map(({ id }) => id)
  )

  res.json({
    keys: keys.map(({ id, name, hint, customers, created_at }) => ({
      id,
      name,
      hint,
      customers,
      created_at,
      last_used_at: uses.get(id) ?? null,
    })),
  })
}

/** Makes one. This answer is the only time the key itself is seen. */
export async function POST(
  req: AuthenticatedMedusaRequest<NewDataKeyBody>,
  res: MedusaResponse
) {
  const stats: StoreStatsModuleService = req.scope.resolve(STORE_STATS_MODULE)
  const [, count] = await stats.listAndCountStatsKeys({}, { select: ["id"], take: 1 })
  if (count >= MAX_KEYS) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Hay demasiadas claves. Quitá las que ya no se usan."
    )
  }

  const { name, customers } = req.validatedBody
  const { key, hash, hint } = newKey()
  const { result } = await createDataKeyWorkflow(req.scope).run({
    input: { name, customers, hash, hint },
  })
  forgetKeys()

  res.set("Cache-Control", "no-store").json({ id: result.id, key })
}
