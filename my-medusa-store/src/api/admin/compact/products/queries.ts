import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  QueryContext,
  getVariantAvailability,
} from "@medusajs/framework/utils"

import { CompactProduct, toCompactProduct } from "../../../../lib/compact"
import type { Home } from "../../../../lib/product-editor"
import { MAX_PRODUCTS } from "../../../../lib/product-search"

type Filters = { status?: "published"; id?: string }

type Availability = Awaited<ReturnType<typeof getVariantAvailability>>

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

/**
 * The products as the phone shows them, newest first. All of them and not a
 * page: what a list is ordered and searched by (how many are left of each
 * size, words as people type them) is not something the database can be asked.
 */
export const listCompactProducts = async (
  container: MedusaContainer,
  home: Home,
  filters: Filters
): Promise<CompactProduct[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "description",
      "thumbnail",
      "status",
      "categories.name",
      "collection.title",
      "type.value",
      "tags.value",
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
    pagination: { take: MAX_PRODUCTS, skip: 0, order: { created_at: "DESC" } },
    context: { variants: { calculated_price: QueryContext(home) } },
  })
  const products = data as any[]
  const availability = await availabilityOf(container, products)

  return products.map((product) => toCompactProduct(product, availability))
}
