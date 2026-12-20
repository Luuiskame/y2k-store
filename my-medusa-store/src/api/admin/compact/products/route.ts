import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import { readHomeRegion } from "../../../../lib/home-region"
import { canSell, findProducts, soldOutApart } from "../../../../lib/product-search"
import { createProductWithStockWorkflow } from "../../../../workflows/products/create-product-with-stock"
import type { CompactProductsQuery, NewProductBody } from "../validators"
import { listCompactProducts } from "./queries"

const DEFAULT_LIMIT = 12

/**
 * Products with what the storefront shows for each variant: the price a
 * customer in Honduras pays (price lists and sales included) and how many
 * can still be sold from the store's sales channel. Plus, for the stock
 * screen, the units in the warehouse.
 *
 * The admin's own product list has neither: its prices are the raw price
 * rows and its stock is not per sales channel. Used by "Nuevo pedido" to
 * pick products, and by the phone views of Productos and Inventario.
 *
 * Newest first, with the sold-out ones after the rest. Those screens ask for
 * the whole catalog once and search it themselves; `q` and the pages are for
 * whoever wants less.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { q, status, limit, offset } = req.validatedQuery as CompactProductsQuery
  const home = await readHomeRegion(req.scope)

  if (!home) {
    return res.json({ products: [], count: 0, currency_code: null })
  }

  const products = await listCompactProducts(
    req.scope,
    home,
    status === "all" || status === "available" ? {} : { status: "published" }
  )
  const { found, sizes } = findProducts(products, q ?? "")
  const listed = soldOutApart(
    status === "available" ? found.filter((product) => canSell(product, sizes)) : found,
    sizes
  ).flat()
  const skip = offset ?? 0

  res.json({
    currency_code: home.currency_code,
    count: listed.length,
    products: listed.slice(skip, skip + (limit ?? DEFAULT_LIMIT)),
  })
}

/** A new product with its sizes and how many there are of each. */
export async function POST(
  req: AuthenticatedMedusaRequest<NewProductBody>,
  res: MedusaResponse
) {
  const { result } = await createProductWithStockWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  res.json({ product: result })
}
