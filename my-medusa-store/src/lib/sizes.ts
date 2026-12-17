/**
 * Clothing sizes as people type them and read them. Pure, and free of
 * imports: the admin panel bundles this file for the browser, so the screens
 * and the server agree on when two sizes are the same one and which goes
 * first.
 *
 * The storefront compares sizes by the same rules (`normalizeSize` in its
 * lib/util/product-availability.ts).
 */

/** What phones offer to tap; anything else is typed. */
export const COMMON_SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const

export const MAX_SIZE_LENGTH = 20

const LETTER_SIZE = /^(x{0,3}[sl]|[2-5]x[sl]|m)$/i

/** A size as it is saved: " xl" is "XL"; "Única" and "30" stay as typed. */
export const cleanSize = (value: string): string => {
  const size = value.replace(/\s+/g, " ").trim()
  return LETTER_SIZE.test(size) ? size.toUpperCase() : size
}

/** Equal for two spellings of one size: "XXL" and "2xl", "Única" and "unica". */
export const sizeKey = (value: string): string =>
  cleanSize(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^(x{2,3})([sl])$/, (_, xs: string, letter: string) => `${xs.length}x${letter}`)

/** Whether a list names the same size twice. */
export const hasRepeatedSize = (sizes: readonly string[]): boolean =>
  new Set(sizes.map(sizeKey)).size !== sizes.length

const SIZE_ORDER = [
  "XXS",
  "2XS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "2XL",
  "XXXL",
  "3XL",
  "4XL",
  "5XL",
]

/** Position of a clothing size in a variant title ("M", "L / Negro"), or -1. */
const sizeRank = (title: string): number => {
  const first = title.split(/[\s/·,-]+/)[0]?.toUpperCase() ?? ""
  return SIZE_ORDER.indexOf(first)
}

/**
 * Sizes in the order a person reads them: S < M < L < XL, then whatever is
 * not a size by name (numbers as numbers, so talla 8 comes before talla 10).
 */
export const compareSizes = (a: string, b: string): number => {
  const aSize = sizeRank(a)
  const bSize = sizeRank(b)
  if (aSize !== bSize) {
    // Titles that are not a size go after the ones that are.
    if (aSize === -1) return 1
    if (bSize === -1) return -1
    return aSize - bSize
  }
  return a.localeCompare(b, "es", { numeric: true })
}
