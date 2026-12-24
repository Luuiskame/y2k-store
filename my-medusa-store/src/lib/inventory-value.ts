import type { FindableProduct, FindableVariant } from "./product-search"
import { findProducts, isOfSize, isSoldOut, sizeName } from "./product-search"
import { compareSizes, sizeKey } from "./sizes"

/**
 * How many garments there are and what they would sell for at today's prices:
 * the whole store, or whatever a set of filters leaves.
 *
 * Pure, and bundled for the browser too: the admin's page filters and adds up
 * the catalog as the owner taps, and the nightly record, the downloads and
 * the data API add it up with this same code, so no two of them can disagree.
 */

export type InventoryVariant = FindableVariant & {
  id: string
  /** What a customer pays for it today; null with no price. */
  price: number | null
  /** What it costs when it is not on sale, if it is on sale now. */
  full_price: number | null
  /** In the warehouse, and of those the ones set aside for open orders. */
  stocked: number | null
  reserved: number | null
}

export type InventoryProduct = Omit<FindableProduct, "variants"> & {
  id: string
  handle: string
  thumbnail: string | null
  collection: string | null
  type: string | null
  tags: string[]
  /** When it was added to the store. */
  created_at: string
  /** Units sold in the last `STILL_DAYS`. */
  sold: number
  variants: InventoryVariant[]
}

/** A garment nobody has bought in this long is money standing still. */
export const STILL_DAYS = 90

/* ---------------------------------------------------------------- filters */

export const DIMENSIONS = [
  "category",
  "collection",
  "size",
  "tag",
  "type",
  "status",
] as const

export type Dimension = (typeof DIMENSIONS)[number]

/** The products filed under nothing: "sin colección". */
export const NONE = ""

export const STOCK_VIEWS = ["all", "in", "out", "still"] as const

export type StockView = (typeof STOCK_VIEWS)[number]

export type InventoryFilters = Partial<Record<Dimension, string | null>> & {
  q?: string
  /** With units to sell, with none, or with units and no sales lately. */
  stock?: StockView
}

/** What a product is filed under in one dimension; sizes go by variant. */
const labelsOf = (
  product: InventoryProduct,
  dimension: Exclude<Dimension, "size">
): string[] => {
  const labels = {
    category: product.categories,
    collection: product.collection ? [product.collection] : [],
    tag: product.tags,
    type: product.type ? [product.type] : [],
    status: [product.status],
  }[dimension]
  return labels.length > 0 ? labels : [NONE]
}

const unitsToSell = (variant: Pick<InventoryVariant, "available">): number =>
  variant.available ?? 0

const hasUnits = (product: InventoryProduct): boolean =>
  product.variants.some((variant) => unitsToSell(variant) > 0)

/** There are some to sell and nobody has bought one in `STILL_DAYS`. */
export const isStill = (product: InventoryProduct): boolean =>
  product.sold === 0 && hasUnits(product)

/**
 * The products the filters leave. Asking for a size leaves only that size of
 * each, so what is added up afterwards is that size and not the whole garment.
 */
export const filterInventory = (
  products: InventoryProduct[],
  { q = "", stock = "all", ...labels }: InventoryFilters
): InventoryProduct[] => {
  const { found, sizes } = findProducts(products, q)
  const wanted = labels.size ? [labels.size] : sizes

  return found
    .filter((product) =>
      DIMENSIONS.every((dimension) => {
        const label = labels[dimension]
        return (
          dimension === "size" ||
          label === null ||
          label === undefined ||
          labelsOf(product, dimension).includes(label)
        )
      })
    )
    .filter((product) => stock !== "still" || isStill(product))
    .map((product) =>
      wanted.length > 0
        ? {
            ...product,
            variants: product.variants.filter((variant) => isOfSize(variant, wanted)),
          }
        : product
    )
    .filter(
      (product) =>
        product.variants.length > 0 &&
        (stock === "all" ||
          stock === "still" ||
          (stock === "in" ? hasUnits(product) : !hasUnits(product)))
    )
}

/* ----------------------------------------------------------------- totals */

export type InventoryTotals = {
  products: number
  variants: number
  /** Garments in the warehouse. */
  stocked: number
  /** Of those, the ones already sold and not shipped yet. */
  reserved: number
  /** The rest: what can still be sold. */
  available: number
  /** What `available` sells for at today's prices. */
  value: number
  /** The same with nothing on sale. */
  full_value: number
  /** Products on the store with nothing left to sell. */
  sold_out: number
  /** Units left out of the value because they have no price. */
  unpriced: number
  /** Sizes whose units nobody counts: left out of everything above. */
  uncounted: number
}

const cents = (amount: number): number => Math.round(amount * 100) / 100

/** What the units left of a size sell for. */
export const valueOf = (
  variant: Pick<InventoryVariant, "available" | "price">
): number =>
  unitsToSell(variant) * (variant.price ?? 0)

export const totalsOf = (products: InventoryProduct[]): InventoryTotals => {
  const totals: InventoryTotals = {
    products: products.length,
    variants: 0,
    stocked: 0,
    reserved: 0,
    available: 0,
    value: 0,
    full_value: 0,
    sold_out: 0,
    unpriced: 0,
    uncounted: 0,
  }
  for (const product of products) {
    totals.sold_out += isSoldOut(product) ? 1 : 0
    for (const variant of product.variants) {
      totals.variants += 1
      totals.stocked += variant.stocked ?? 0
      totals.reserved += variant.reserved ?? 0
      totals.available += unitsToSell(variant)
      totals.value += valueOf(variant)
      totals.full_value +=
        unitsToSell(variant) * (variant.full_price ?? variant.price ?? 0)
      totals.unpriced += variant.price === null ? unitsToSell(variant) : 0
      totals.uncounted += variant.available === null ? 1 : 0
    }
  }
  return { ...totals, value: cents(totals.value), full_value: cents(totals.full_value) }
}

/* -------------------------------------------------------------- breakdown */

export type InventoryGroup = {
  /** What to filter by to see only this group; `NONE` for "sin colección". */
  key: string
  label: string
  products: number
  available: number
  value: number
}

/**
 * The same products split by collection, category, size… A product in two
 * categories counts in both, so the groups can add up to more than the total.
 */
export const breakdownOf = (
  products: InventoryProduct[],
  dimension: Dimension
): InventoryGroup[] => {
  const groups = new Map<string, InventoryGroup & { seen: Set<string> }>()

  const add = (key: string, label: string, id: string, variants: InventoryVariant[]) => {
    const group = groups.get(key) ?? {
      key,
      label,
      products: 0,
      available: 0,
      value: 0,
      seen: new Set<string>(),
    }
    groups.set(key, group)
    group.seen.add(id)
    for (const variant of variants) {
      group.available += unitsToSell(variant)
      group.value += valueOf(variant)
    }
  }

  for (const product of products) {
    if (dimension === "size") {
      for (const variant of product.variants) {
        const size = sizeName(variant)
        add(sizeKey(size), size, product.id, [variant])
      }
    } else {
      for (const label of labelsOf(product, dimension)) {
        add(label, label, product.id, product.variants)
      }
    }
  }

  const all = [...groups.values()].map(({ seen, ...group }) => ({
    ...group,
    products: seen.size,
    value: cents(group.value),
  }))
  // Sizes read from small to large; everything else, by the money in it.
  return dimension === "size"
    ? all.sort((a, b) => compareSizes(a.label, b.label))
    : all.sort((a, b) => b.value - a.value || b.available - a.available)
}
