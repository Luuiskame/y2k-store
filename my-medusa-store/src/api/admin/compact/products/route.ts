import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import { readHomeRegion } from "../../../../lib/home-region"
import { createProductWithStockWorkflow } from "../../../../workflows/products/create-product-with-stock"
import type { CompactProductsQuery, NewProductBody } from "../validators"
import { listCompactProducts, listSellableProductIds } from "./queries"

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
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { q, status, limit, offset } = req.validatedQuery as CompactProductsQuery
  const home = await readHomeRegion(req.scope)

  if (!home) {
    return res.json({ products: [], count: 0, currency_code: null })
  }

  const search = (q ?? "").trim()
  const take = limit ?? DEFAULT_LIMIT
  const skip = offset ?? 0
  const filters = search ? { q: search } : {}

  if (status === "available") {
    const ids = await listSellableProductIds(req.scope, filters)
    const page = ids.slice(skip, skip + take)
    const { products } = page.length
      ? await listCompactProducts(req.scope, home, { id: page }, { take, skip: 0 })
      : { products: [] }

    return res.json({
      currency_code: home.currency_code,
      count: ids.length,
      products,
    })
  }

  const { products, count } = await listCompactProducts(
    req.scope,
    home,
    status === "all" ? filters : { ...filters, status: "published" },
    { take, skip }
  )

  res.json({ currency_code: home.currency_code, count, products })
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
