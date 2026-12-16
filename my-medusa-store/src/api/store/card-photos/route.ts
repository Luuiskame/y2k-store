import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { readCardStyle } from "../../../lib/card-photos"

/**
 * The card style of the store, for the storefront. Public, so it answers with
 * that one word and nothing else of what the store record holds.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ style: await readCardStyle(req.scope) })
}
