import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  QueryContext,
  getVariantAvailability,
} from "@medusajs/framework/utils"
import type { Knex } from "knex"

import { IS_SALE } from "../analytics/sales"
import { iso, money, num } from "../compact"
import { readHomeRegion } from "../home-region"
import { InventoryProduct, InventoryVariant, STILL_DAYS } from "../inventory-value"
import { compareVariants } from "../manual-orders"
import { MAX_PRODUCTS } from "../product-search"

/**
 * The whole catalog as the store sells it today: every product with its
 * collection, categories, tags and type, and every size with its price and
 * its units. What the inventory page, its downloads and the nightly record
 * are made of.
 */

/** What a download says of a product on top of what the page needs. */
export type CatalogProduct = Omit<InventoryProduct, "variants"> & {
  subtitle: string | null
  material: string | null
  weight: number | null
  images: string[]
  collection_handle: string | null
  category_handles: string[]
  updated_at: string
  variants: (InventoryVariant & {
    barcode: string | null
    /** "Talla" -> "M". */
    options: Record<string, string>
  })[]
}

export type Catalog = { currency: string; products: CatalogProduct[] }

const FIELDS = [
  "id",
  "title",
  "subtitle",
  "handle",
  "status",
  "description",
  "thumbnail",
  "material",
  "weight",
  "created_at",
  "updated_at",
  "images.url",
  "collection.title",
  "collection.handle",
  "categories.name",
  "categories.handle",
  "tags.value",
  "type.value",
  "variants.id",
  "variants.title",
  "variants.sku",
  "variants.barcode",
  "variants.variant_rank",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "variants.options.value",
  "variants.options.option.title",
  "variants.calculated_price.*",
  "variants.inventory_items.required_quantity",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
]

const amountOf = (value: unknown): number | null =>
  value === null || value === undefined || !Number.isFinite(num(value))
    ? null
    : money(value)

const texts = (values: unknown[]): string[] =>
  values.filter((value): value is string => typeof value === "string" && value !== "")

const add = (values: unknown[]): number =>
  values.reduce<number>((total, value) => total + num(value), 0)

/**
 * Units of a size in the warehouse and set aside. One made of several items
 * (a set) has as many as its scarcest item gives.
 */
const warehouseOf = (variant: any): { stocked: number; reserved: number } => {
  const items: { stocked: number; reserved: number }[] = (
    variant.inventory_items ?? []
  ).map((link: any) => {
    const levels: any[] = link?.inventory?.location_levels ?? []
    const each = num(link?.required_quantity) || 1
    return {
      stocked: Math.floor(add(levels.map((level) => level?.stocked_quantity)) / each),
      reserved: Math.ceil(add(levels.map((level) => level?.reserved_quantity)) / each),
    }
  })
  return items.length > 0
    ? items.reduce((a, b) =>
        b.stocked - b.reserved < a.stocked - a.reserved ? b : a
      )
    : { stocked: 0, reserved: 0 }
}

type Availability = Record<string, { availability: number | null } | undefined>

export const toCatalogProduct = (
  product: any,
  availability: Availability,
  sold: Map<string, number>
): CatalogProduct => {
  const collection = product.collection?.title ?? null
  const type = product.type?.value ?? null
  const tags = texts((product.tags ?? []).map((tag: any) => tag?.value))
  const variants: any[] = [...(product.variants ?? [])].sort(compareVariants)

  return {
    id: product.id,
    title: product.title ?? "Producto",
    subtitle: product.subtitle ?? null,
    handle: product.handle ?? "",
    status: product.status ?? "draft",
    description: product.description ?? "",
    thumbnail: product.thumbnail ?? null,
    images: texts((product.images ?? []).map((image: any) => image?.url)),
    material: product.material ?? null,
    weight: amountOf(product.weight),
    collection,
    collection_handle: product.collection?.handle ?? null,
    categories: texts((product.categories ?? []).map((c: any) => c?.name)),
    category_handles: texts((product.categories ?? []).map((c: any) => c?.handle)),
    tags,
    type,
    keywords: texts([collection, type, ...tags]).join(" "),
    created_at: iso(product.created_at),
    updated_at: iso(product.updated_at),
    sold: variants.reduce((total, { id }) => total + (sold.get(id) ?? 0), 0),
    variants: variants.map((variant) => {
      const price = amountOf(variant.calculated_price?.calculated_amount)
      const full = amountOf(variant.calculated_price?.original_amount)
      const counted = !!variant.manage_inventory
      const warehouse = counted ? warehouseOf(variant) : null
      return {
        id: variant.id,
        title: variant.title ?? "",
        sku: variant.sku ?? null,
        barcode: variant.barcode ?? null,
        options: Object.fromEntries(
          (variant.options ?? [])
            .filter((option: any) => option?.option?.title)
            .map((option: any) => [option.option.title, option.value ?? ""])
        ),
        price,
        full_price: price !== null && full !== null && full > price ? full : null,
        stocked: warehouse && warehouse.stocked,
        reserved: warehouse && warehouse.reserved,
        available: counted
          ? Math.max(0, num(availability[variant.id]?.availability))
          : null,
        allow_backorder: !!variant.allow_backorder,
      }
    }),
  }
}

const SOLD_SQL = `
select li.variant_id, sum(oi.quantity) as units
from "order" o
join order_item oi
  on oi.order_id = o.id and oi.version = o.version and oi.deleted_at is null
join order_line_item li on li.id = oi.item_id and li.deleted_at is null
where ${IS_SALE}
  and o.created_at >= ?
  and li.variant_id is not null
group by li.variant_id
`

/** Units sold of each variant since a moment. */
const soldSince = async (pg: Knex, since: number): Promise<Map<string, number>> => {
  const { rows } = await pg.raw(SOLD_SQL, [new Date(since).toISOString()])
  return new Map(
    (rows as { variant_id: string; units: unknown }[]).map((row) => [
      row.variant_id,
      num(row.units),
    ])
  )
}

export const readCatalog = async (
  container: MedusaContainer,
  now: number = Date.now()
): Promise<Catalog> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)

  const [home, { data: stores }, sold] = await Promise.all([
    readHomeRegion(container),
    query.graph({ entity: "store", fields: ["id", "default_sales_channel_id"] }),
    soldSince(pg, now - STILL_DAYS * 24 * 60 * 60 * 1000),
  ])

  const { data } = await query.graph({
    entity: "product",
    // Without a region there is nothing to work a price out for.
    fields: home ? FIELDS : FIELDS.filter((field) => !field.includes("calculated_price")),
    pagination: { take: MAX_PRODUCTS, skip: 0, order: { created_at: "DESC" } },
    ...(home ? { context: { variants: { calculated_price: QueryContext(home) } } } : {}),
  })
  const products = data as any[]

  const variant_ids = products.flatMap((product) =>
    (product.variants ?? []).map((variant: any) => variant.id)
  )
  const sales_channel_id = (stores[0] as any)?.default_sales_channel_id
  const availability: Availability =
    sales_channel_id && variant_ids.length
      ? await getVariantAvailability(query, { variant_ids, sales_channel_id })
      : {}

  return {
    currency: home?.currency_code ?? "hnl",
    products: products.map((product) => toCatalogProduct(product, availability, sold)),
  }
}
