import { cleanSize, compareSizes, sizeKey } from "../../lib/sizes"
import type { CompactProduct, CompactVariant } from "./compact"
import { parsePrice } from "./price"

/**
 * What the owner has changed of a product and not saved yet: how many there
 * are of each size, sizes it did not have, and its price. Pure.
 */

export type SizeUnits = { size: string; units: number }

/** A product as its own page reads it: also what it costs without a sale. */
export type EditableProduct = Omit<CompactProduct, "variants"> & {
  variants: (CompactVariant & { base_price?: number | null })[]
}

/**
 * The units typed for a size, and how many the screen showed before: the
 * server refuses the change if there are no longer that many. Null once it
 * did and the owner was told how many there are now.
 */
type UnitsEdit = { units: number; was: number | null }

export type Edits = {
  /** By variant; only the ones that say something else than the warehouse. */
  units: Record<string, UnitsEdit>
  added: SizeUnits[]
  /** The price as typed; null until it is touched. */
  price: string | null
}

export const NO_EDITS: Edits = { units: {}, added: [], price: null }

export const MAX_UNITS = 99999

/** The body of `POST /admin/compact/products/:id`. */
export type ProductChanges = {
  stock?: { variant_id: string; units: number; was: number }[]
  new_sizes?: SizeUnits[]
  price?: number
}

/**
 * A list with one more size, with one unit: it is added because there is one.
 * The list as it was when it has that size already, however it is spelled.
 */
export const withSize = (sizes: SizeUnits[], size: string): SizeUnits[] => {
  const name = cleanSize(size)
  return !name || hasSize(sizes.map((entry) => entry.size), name)
    ? sizes
    : [...sizes, { size: name, units: 1 }].sort((a, b) => compareSizes(a.size, b.size))
}

export const hasSize = (sizes: readonly string[], size: string): boolean =>
  sizes.some((existing) => sizeKey(existing) === sizeKey(size))

/**
 * The edits with the units of one size changed. The number compared on the
 * server stays the first one seen: the list is read again while there are
 * things to save in it, and an order may have left in between.
 */
export const withUnits = (
  edits: Edits,
  { id, stock }: CompactVariant,
  units: number
): Edits => {
  const { [id]: before, ...others } = edits.units
  return {
    ...edits,
    units:
      !stock || units === stock.stocked
        ? others
        : { ...others, [id]: { units, was: before ? before.was : stock.stocked } },
  }
}

/** After a refusal: the next save is over what the screen shows by then. */
export const overCurrent = (edits: Edits): Edits => ({
  ...edits,
  units: Object.fromEntries(
    Object.entries(edits.units).map(([id, { units }]) => [id, { units, was: null }])
  ),
})

/** What every size costs without a sale; null when they are priced apart. */
export const basePrice = (product: EditableProduct): number | null => {
  const prices = new Set(product.variants.map((variant) => variant.base_price ?? null))
  return prices.size === 1 ? [...prices][0] : null
}

/**
 * Fewer than open orders have set aside. Those leave the warehouse when the
 * order is shipped; taken off before, they would be taken off twice.
 */
export const belowOrders = (
  { stock }: CompactVariant,
  units: number | undefined
): boolean => !!stock && units !== undefined && units < stock.reserved

/** What there is to save, in the words of the server, and how many things. */
export const changesOf = (product: EditableProduct, edits: Edits) => {
  const stock = product.variants.flatMap(({ id, stock }) => {
    const typed = edits.units[id]
    return stock && typed && typed.units !== stock.stocked
      ? [{ variant_id: id, units: typed.units, was: typed.was ?? stock.stocked }]
      : []
  })
  const typed = edits.price === null ? null : parsePrice(edits.price)
  const price = typed === null || typed === basePrice(product) ? null : typed
  const badPrice = edits.price !== null && typed === null

  const changes: ProductChanges = {
    ...(stock.length ? { stock } : {}),
    ...(edits.added.length ? { new_sizes: edits.added } : {}),
    ...(price === null ? {} : { price }),
  }

  return {
    changes,
    count: stock.length + edits.added.length + (price !== null || badPrice ? 1 : 0),
    /** What was typed as the price is not one. */
    badPrice,
    /** Whether all of it can be sent: it is saved whole or not at all. */
    valid:
      !badPrice &&
      !product.variants.some((variant) =>
        belowOrders(variant, edits.units[variant.id]?.units)
      ),
  }
}

/**
 * The edits still to be saved once the product has been read again: what it
 * says by now is no longer one. The same object when nothing is dropped.
 */
export const pendingEdits = (product: EditableProduct, edits: Edits): Edits => {
  const { changes, badPrice } = changesOf(product, edits)
  const units = Object.fromEntries(
    (changes.stock ?? []).map(({ variant_id: id }) => [id, edits.units[id]])
  )
  const names = product.variants.map((variant) => variant.title)
  const added = edits.added.filter(({ size }) => !hasSize(names, size))
  const price = badPrice || changes.price !== undefined ? edits.price : null

  return Object.keys(units).length === Object.keys(edits.units).length &&
    added.length === edits.added.length &&
    price === edits.price
    ? edits
    : { units, added, price }
}
