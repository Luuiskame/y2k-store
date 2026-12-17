import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  QueryContext,
  getVariantAvailability,
} from "@medusajs/framework/utils"

import { canSell, toCompactProduct } from "../../../../lib/compact"
import type { Home } from "../../../../lib/product-editor"

type Filters = { q?: string; status?: "published"; id?: string | string[] }
type Page = { take: number; skip: number }

type Availability = Awaited<ReturnType<typeof getVariantAvailability>>

const NEWEST_FIRST = { created_at: "DESC" } as const

/**
 * How many of each variant can still be sold from the store's own sales
 * channel. Without a default channel there is nothing to count against; an
 * order is still checked for stock when its cart is built.
 */
const availabilityOf = async (
  container: MedusaContainer,
  products: any[]
): Promise<Availability> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const variant_ids = products.flatMap((product) =>
    (product.variants ?? []).map((variant: any) => variant.id)
  )
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "default_sales_channel_id"],
  })
  const sales_channel_id = (stores[0] as any)?.default_sales_channel_id

  return sales_channel_id && variant_ids.length
    ? getVariantAvailability(query, { variant_ids, sales_channel_id })
    : {}
}

/** A page of products as the phone shows them, and how many there are in all. */
export const listCompactProducts = async (
  container: MedusaContainer,
  home: Home,
  filters: Filters,
  page: Page
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data, metadata } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "thumbnail",
      "status",
      "options.id",
      "variants.id",
      "variants.title",
      "variants.sku",
      "variants.variant_rank",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.calculated_price.*",
      "variants.inventory_items.inventory_item_id",
      "variants.inventory_items.required_quantity",
      "variants.inventory_items.inventory.id",
      "variants.inventory_items.inventory.location_levels.location_id",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
      "variants.inventory_items.inventory.location_levels.reserved_quantity",
    ],
    filters: filters as any,
    pagination: { ...page, order: NEWEST_FIRST },
    context: { variants: { calculated_price: QueryContext(home) } },
  })
  const products = data as any[]
  const availability = await availabilityOf(container, products)

  return {
    products: products.map((product) => toCompactProduct(product, availability)),
    count: metadata?.count ?? products.length,
  }
}

/** Many times the catalog. */
const MAX_PRODUCTS = 2000

/**
 * The products with something left to sell, newest first. How many are left
 * is worked out from the stock of every size and what open orders have set
 * aside, which the database cannot be asked to filter by: so every product is
 * looked at, with the little it takes to tell, and only then is a page read.
 */
export const listSellableProductIds = async (
  container: MedusaContainer,
  filters: Filters
): Promise<string[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "variants.id",
      "variants.manage_inventory",
      "variants.allow_backorder",
    ],
    filters: filters as any,
    pagination: { take: MAX_PRODUCTS, skip: 0, order: NEWEST_FIRST },
  })
  const products = data as any[]
  const availability = await availabilityOf(container, products)

  return products
    .filter((product) => canSell(product, availability))
    .map((product) => product.id)
}
