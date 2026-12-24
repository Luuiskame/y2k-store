import type { MedusaRequest } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import type { DataKey } from "../../lib/store-data/keys"

/**
 * `/data` is outside the folders Medusa protects on its own. The guard in
 * api/middlewares.ts leaves here whose key a request came with, and every
 * route asks for it: one that the guard did not see is refused.
 */
const keys = new WeakMap<object, DataKey>()

export const letIn = (req: MedusaRequest, key: DataKey): void => {
  keys.set(req, key)
}

export const keyOf = (req: MedusaRequest): DataKey => {
  const key = keys.get(req)
  if (!key) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "This needs a key.")
  }
  return key
}
