import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import type { InventoryProduct } from "../../../../lib/inventory-value"
import { CatalogProduct, readCatalog } from "../../../../lib/store-data/catalog"

/** What the page filters by and shows; the downloads carry the rest. */
const toInventoryProduct = (product: CatalogProduct): InventoryProduct => ({
  id: product.id,
  title: product.title,
  handle: product.handle,
  status: product.status,
  description: product.description,
  keywords: product.keywords,
  thumbnail: product.thumbnail,
  collection: product.collection,
  categories: product.categories,
  type: product.type,
  tags: product.tags,
  created_at: product.created_at,
  sold: product.sold,
  variants: product.variants.map(({ barcode: _, options: __, ...variant }) => variant),
})

/**
 * The whole catalog with its units and prices, for "Valor del inventario".
 * Everything at once: the page filters and adds it up itself, as fast as the
 * owner taps.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { currency, products } = await readCatalog(req.scope)
  res.json({ currency, products: products.map(toInventoryProduct) })
}
