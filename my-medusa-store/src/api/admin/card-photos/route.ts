import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import { readCardStyle, saveCardStyle } from "../../../lib/card-photos"
import type { CardPhotosBody } from "./validators"

/** How every card of the store shows him and her. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ style: await readCardStyle(req.scope) })
}

export async function POST(
  req: AuthenticatedMedusaRequest<CardPhotosBody>,
  res: MedusaResponse
) {
  await saveCardStyle(req.scope, req.validatedBody.style)
  res.json({ style: await readCardStyle(req.scope) })
}
