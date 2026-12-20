import {
  comesIn,
  findProducts,
  isOfSize,
  sizeName,
} from "../../lib/product-search"
import { compareSizes, sizeKey } from "../../lib/sizes"
import type { CompactProduct } from "./compact"
import { isSellable } from "./manual-order-form"

/** Looking through the catalog for what goes in an order. Pure. */

/** A way to narrow the list down, and how many products it would leave. */
export type Facet = { key: string; label: string; count: number }

export type Narrowing = {
  /** What was typed; a size can be among the words. */
  q: string
  /** A chosen size (see `sizeKey`), over the ones typed. */
  size: string | null
  category: string | null
}

const sells = (product: CompactProduct, sizes: readonly string[] = []): boolean =>
  product.variants.some((variant) => isSellable(variant) && isOfSize(variant, sizes))

const isIn = (product: CompactProduct, category: string | null): boolean =>
  category === null || product.categories.includes(category)

/** The sizes there is something to sell in, by key, in the order they go. */
const sizesToSell = (products: CompactProduct[]): [string, string][] =>
  [
    ...new Map(
      products
        .filter((product) => product.takes_sizes)
        .flatMap(({ variants }) => variants.filter(isSellable))
        .map((variant) => [sizeKey(sizeName(variant)), sizeName(variant)] as const)
    ),
  ].sort(([, a], [, b]) => compareSizes(a, b))

const categoriesToSell = (products: CompactProduct[]): string[] =>
  [
    ...new Set(products.filter((product) => sells(product)).flatMap((product) => product.categories)),
  ].sort((a, b) => a.localeCompare(b, "es"))

/**
 * The products on sale that are left by what was typed and chosen, with the
 * sold-out ones apart, and what else they can be narrowed down by. The sizes
 * and categories on offer are always the same ones; only how many products
 * each would leave changes.
 */
export const browse = (catalog: CompactProduct[], { q, size, category }: Narrowing) => {
  const onSale = catalog.filter(({ status }) => status === "published")
  const { found, sizes: typed } = findProducts(onSale, q)
  const sizes = size === null ? typed : [size]
  const listed = found.filter(
    (product) => isIn(product, category) && comesIn(product, sizes)
  )
  const left = (inCategory: string | null, inSizes: readonly string[]) =>
    found.filter((product) => isIn(product, inCategory) && sells(product, inSizes)).length

  return {
    /** The sizes asked for; none is any of them. */
    sizes,
    toSell: listed.filter((product) => sells(product, sizes)),
    soldOut: listed.filter((product) => !sells(product, sizes)),
    bySize: sizesToSell(onSale).map(
      ([key, label]): Facet => ({ key, label, count: left(category, [key]) })
    ),
    byCategory: categoriesToSell(onSale).map(
      (name): Facet => ({ key: name, label: name, count: left(name, sizes) })
    ),
  }
}
