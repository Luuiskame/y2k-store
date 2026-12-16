import { HttpTypes } from "@medusajs/types"

type StockVariant = Pick<
  HttpTypes.StoreProductVariant,
  "manage_inventory" | "allow_backorder" | "inventory_quantity"
>

type StockProduct = {
  options?: Pick<HttpTypes.StoreProductOption, "id" | "title">[] | null
  variants?:
    | (StockVariant & {
        options?:
          | Pick<HttpTypes.StoreProductOptionValue, "value" | "option_id">[]
          | null
      })[]
    | null
}

export type ProductAvailability = "in_stock" | "sold_out" | "unknown"

export type SizeAvailability = { size: string; inStock: boolean }

export type ProductStock = {
  status: ProductAvailability
  sizes: SizeAvailability[]
  /**
   * Units that can still be bought, every size together. Null when there is no
   * such number: stock wasn't fetched, or a variant sells without a count.
   */
  units: number | null
}

/**
 * Same rule as the add-to-cart button (product-actions): a variant can be
 * bought when inventory isn't tracked, when backorders are allowed, or when
 * there is stock. A `null` quantity means the variant has no inventory level
 * at the sales channel's locations, which the button also treats as sold out.
 */
export const isVariantInStock = (variant: StockVariant): boolean =>
  variant.manage_inventory === false ||
  !!variant.allow_backorder ||
  (variant.inventory_quantity ?? 0) > 0

/**
 * Stock can only be judged when the caller asked for it. A list fetched
 * without `+variants.inventory_quantity` returns `undefined` quantities, and
 * reading those as zero would badge the whole grid "Agotado".
 */
const hasStockData = (variant: StockVariant) =>
  variant.manage_inventory === false ||
  !!variant.allow_backorder ||
  variant.inventory_quantity !== undefined

const unitsLeft = (variants: StockVariant[]): number | null =>
  variants.some((v) => v.manage_inventory === false || v.allow_backorder)
    ? null
    : variants.reduce(
        (sum, v) => sum + Math.max(0, v.inventory_quantity ?? 0),
        0
      )

// Sizes are typed by hand in the admin ("s", "XXL"), so they're compared in
// one canonical spelling and ordered by fit, not alphabetically.
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"]

// "Medias" is a typo already present in the admin; accepting it is cheaper
// than a size filter that silently skips those products.
const SIZE_OPTION_TITLE = /^(tallas?|medidas?|medias|sizes?)$/i

export const normalizeSize = (value: string) => {
  const size = value.trim().toUpperCase().replace(/\s+/g, "")

  if (size === "XXL") return "2XL"
  if (size === "XXXL") return "3XL"

  return size
}

export const compareSizes = (a: string, b: string) => {
  const ia = SIZE_ORDER.indexOf(a)
  const ib = SIZE_ORDER.indexOf(b)

  if (ia === -1 && ib === -1) return a.localeCompare(b, "es")
  if (ia === -1) return 1
  if (ib === -1) return -1

  return ia - ib
}

const getSizeOptionId = (product: StockProduct): string | null => {
  const options = product.options ?? []

  // Every garment in the catalog has exactly one option, whatever it's
  // called. The title only matters once a product also varies by color.
  if (options.length === 1) return options[0].id

  return (
    options.find((option) => SIZE_OPTION_TITLE.test(option.title?.trim() ?? ""))
      ?.id ?? null
  )
}

/**
 * Whether the product can be bought at all, which sizes are left and how many
 * units. Sizes come back empty when stock is `unknown`, so a card never says
 * anything it can't back up.
 */
export const getProductStock = (product: StockProduct): ProductStock => {
  const variants = product.variants ?? []

  if (!variants.length || !variants.every(hasStockData)) {
    return { status: "unknown", sizes: [], units: null }
  }

  const sizeOptionId = getSizeOptionId(product)
  const bySize = new Map<string, boolean>()

  for (const variant of variants) {
    const values = variant.options ?? []
    const value = sizeOptionId
      ? values.find((v) => v.option_id === sizeOptionId)?.value
      : values.length === 1
        ? values[0].value
        : undefined

    if (!value) continue

    const size = normalizeSize(value)
    bySize.set(size, (bySize.get(size) ?? false) || isVariantInStock(variant))
  }

  const sizes = Array.from(bySize, ([size, inStock]) => ({ size, inStock })).sort(
    (a, b) => compareSizes(a.size, b.size)
  )

  return {
    status: variants.some(isVariantInStock) ? "in_stock" : "sold_out",
    sizes,
    units: unitsLeft(variants),
  }
}

// A garment that comes in one size has no size to name. The last one is what
// Medusa calls the only option of a product created without any.
const ONE_SIZE = /^(TALLA)?[ÚU]NICA$|^UNITALLA$|^ONESIZE$|^DEFAULTOPTIONVALUE$/

/**
 * What is left, said the way a shopper asks it: which sizes. In a catalog of
 * one or two units per size, "pocas unidades" would be true of nearly every
 * garment and tell nobody anything; "Última pieza · talla M" tells one person
 * to buy it and everyone else not to bother. Only ever what the stock says,
 * and null when it isn't known.
 */
export const getStockLine = ({
  status,
  sizes,
  units,
}: ProductStock): string | null => {
  if (status === "unknown") return null
  if (status === "sold_out") return "Agotado"

  const left = sizes
    .filter(({ size, inStock }) => inStock && !ONE_SIZE.test(size))
    .map(({ size }) => size)

  if (units === 1) {
    return left.length ? `Última pieza · talla ${left[0]}` : "Última pieza"
  }

  if (!left.length) return null

  return left.length === 1
    ? `Solo queda talla ${left[0]}`
    : `Quedan ${left.join(" · ")}`
}
