import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { forgetKeys } from "../../../../../lib/store-data/keys"
import { revokeDataKeyWorkflow } from "../../../../../workflows/store-stats/data-keys"

/** Takes a key's access away. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  await revokeDataKeyWorkflow(req.scope).run({ input: { id } })
  forgetKeys()

  res.json({ id, deleted: true })
}
