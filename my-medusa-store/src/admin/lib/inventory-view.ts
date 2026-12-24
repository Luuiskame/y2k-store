import {
  DIMENSIONS,
  Dimension,
  InventoryFilters,
  InventoryProduct,
  InventoryTotals,
  STOCK_VIEWS,
  totalsOf,
} from "../../lib/inventory-value"

/**
 * What "Valor del inventario" is showing, kept in its address, so that
 * opening a product and coming back finds the same thing. Pure.
 */

export const SORTS = ["value", "units", "sold"] as const

export type Sort = (typeof SORTS)[number]

export const MEASURES = ["value", "units"] as const

export type Measure = (typeof MEASURES)[number]

/** One of a list, whatever the address says. */
export const oneOf = <T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(value as T) ? (value as T) : fallback)

/**
 * The filters of an address. `collection=` with nothing after it asks for the
 * products without one, and no `collection` at all asks for any.
 */
export const filtersOf = (params: URLSearchParams): InventoryFilters => ({
  ...(Object.fromEntries(
    DIMENSIONS.map((dimension) => [dimension, params.get(dimension)])
  ) as Record<Dimension, string | null>),
  stock: oneOf(params.get("stock"), STOCK_VIEWS, "all"),
})

/** The same address with some of it changed; null takes something out. */
export const withParams = (
  params: URLSearchParams,
  changes: Record<string, string | null>
): URLSearchParams => {
  const next = new URLSearchParams(params)
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) {
      next.delete(name)
    } else {
      next.set(name, value)
    }
  }
  return next
}

/** What takes every filter off. */
export const NO_FILTERS: Record<string, null> = Object.fromEntries(
  ["q", "stock", ...DIMENSIONS].map((name) => [name, null])
)

export const isFiltered = ({ q, stock, ...labels }: InventoryFilters): boolean =>
  !!q ||
  (stock ?? "all") !== "all" ||
  DIMENSIONS.some((dimension) => (labels[dimension] ?? null) !== null)

export type InventoryRow = { product: InventoryProduct; totals: InventoryTotals }

/** Each product with what it adds up to, in the order asked for. */
export const rowsOf = (products: InventoryProduct[], sort: Sort): InventoryRow[] => {
  const byValue = (a: InventoryRow, b: InventoryRow) =>
    b.totals.value - a.totals.value || b.totals.available - a.totals.available
  const orders: Record<Sort, (a: InventoryRow, b: InventoryRow) => number> = {
    value: byValue,
    units: (a, b) => b.totals.available - a.totals.available || byValue(a, b),
    // The ones that sell the least and hold the most money come first.
    sold: (a, b) => a.product.sold - b.product.sold || byValue(a, b),
  }
  return products
    .map((product) => ({ product, totals: totalsOf([product]) }))
    .sort(orders[sort])
}
