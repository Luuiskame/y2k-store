import { cleanSize, sizeKey } from "./sizes"

/**
 * Finding a product the way people ask for one, "hoodies rojas m": the words
 * in any order, without accents, in the plural or the other gender, with a
 * slip of the thumb, and with a size among them.
 *
 * Pure, and bundled for the browser too: the admin's phone screens hold the
 * whole catalog and search it as it is typed, and the server answers `q` with
 * this same code.
 *
 * The storefront has a search of its own over the same idea
 * (`matchesQuery` in its lib/util/catalog.ts).
 */

/** Many times the catalog: the most of it that is read, here and there. */
export const MAX_PRODUCTS = 2000

export type FindableVariant = {
  title: string
  sku: string | null
  /** Units that can still be sold; null when nobody counts them. */
  available: number | null
  allow_backorder: boolean
}

/** What of a product (see `CompactProduct`) there is to find it by. */
export type FindableProduct = {
  title: string
  status: string
  /** The names of its categories. */
  categories: string[]
  /** What else it is filed under: its collection, tags and type. */
  keywords: string
  description: string
  variants: FindableVariant[]
}

/* ------------------------------------------------------------------ words */

/** Said between the words that matter: "la negra en talla M". */
const FILLERS = new Set(
  "a al con de del el en la las los para por que talla tallas un una y".split(" ")
)

/** Its words, without accents or capitals; "TightCompression" is two. */
const wordsOf = (text: string): string[] =>
  text
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

/** Whether two products are called the same: the store takes a name once. */
export const isSameName = (a: string, b: string): boolean =>
  wordsOf(a).join(" ") === wordsOf(b).join(" ")

/** A word with its ending changed, unless that leaves next to nothing of it. */
const reworded = (word: string, ending: RegExp, by = ""): string => {
  const rest = word.replace(ending, by)
  return rest.length > 2 ? rest : word
}

/** "azules" is "azul" and "negras" is "negra", but "gris" is no plural. */
const singular = (word: string): string =>
  word.endsWith("ces")
    ? reworded(word, /ces$/, "z")
    : word.endsWith("es")
    ? reworded(word, /es$/)
    : reworded(word, /([^ius])s$/, "$1")

/** The same for "rojo", "roja", "rojos" and "rojas". */
const stem = (word: string): string => reworded(singular(word), /[aeo]$/)

/** One letter missing, added or changed, or two next to each other swapped. */
const oneSlipAway = (a: string, b: string): boolean => {
  if (a === b) {
    return true
  }
  if (Math.abs(a.length - b.length) > 1) {
    return false
  }
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) {
    i++
  }
  if (a.length === b.length) {
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    )
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a]
  return shorter.slice(i) === longer.slice(i + 1)
}

/* ------------------------------------------------------------------ sizes */

/** The size in a variant's title: the "M" of "M" and of "M / Negro". */
export const sizeName = (variant: Pick<FindableVariant, "title">): string =>
  cleanSize(variant.title.split("/")[0])

const sizeOf = (variant: Pick<FindableVariant, "title">): string =>
  sizeKey(sizeName(variant))

/** Whether a variant is of one of these sizes (see `sizeKey`); of any, with none. */
export const isOfSize = (
  variant: Pick<FindableVariant, "title">,
  sizes: readonly string[]
): boolean => sizes.length === 0 || sizes.includes(sizeOf(variant))

/** Whether a product is made in any of these sizes, sold out or not. */
export const comesIn = (
  product: Pick<FindableProduct, "variants">,
  sizes: readonly string[]
): boolean =>
  sizes.length === 0 || product.variants.some((variant) => isOfSize(variant, sizes))

/* ------------------------------------------------------------------- find */

/** The words of a product, by where they are said. */
type Read = { title: string[]; labels: string[]; details: string[] }

const known = new WeakMap<FindableProduct, Read>()

const read = (product: FindableProduct): Read => {
  const before = known.get(product)
  if (before) {
    return before
  }
  const now = {
    title: wordsOf(product.title),
    labels: wordsOf(
      [
        product.keywords,
        ...product.categories,
        ...product.variants.map((variant) => variant.title),
      ].join(" ")
    ),
    details: wordsOf(
      [product.description, ...product.variants.map((variant) => variant.sku ?? "")].join(" ")
    ),
  }
  known.set(product, now)
  return now
}

/** Or how it starts: it may still be being typed. */
const isSame = (word: string, typed: string): boolean =>
  word.startsWith(singular(typed)) || stem(word) === stem(typed)

/** The "shirt" of "sweatshirt". */
const isInside = (word: string, typed: string): boolean =>
  typed.length > 2 && word.includes(typed)

/** "premiun", "kinght", "camisa" for "camiseta". */
const isSameWithASlip = (word: string, typed: string): boolean => {
  const one = singular(typed)
  return (
    one.length > 3 &&
    (oneSlipAway(singular(word), one) || oneSlipAway(word.slice(0, one.length), one))
  )
}

type Way = (product: Read, typed: string) => boolean

/**
 * How a typed word can be one of a product's, from the surest to the loosest,
 * and in its name before in what it is filed under. Each group is a guess
 * only made for a word that the ones before it find nowhere in the catalog.
 */
const WAYS: Way[][] = [
  [
    ({ title }, typed) => title.some((word) => word.startsWith(typed)),
    ({ title }, typed) => title.some((word) => isSame(word, typed)),
    ({ labels }, typed) => labels.some((word) => isSame(word, typed)),
  ],
  [
    ({ title }, typed) => title.some((word) => isInside(word, typed)),
    ({ labels }, typed) => labels.some((word) => isInside(word, typed)),
  ],
  [
    ({ title }, typed) => title.some((word) => isSameWithASlip(word, typed)),
    ({ labels }, typed) => labels.some((word) => isSameWithASlip(word, typed)),
  ],
  [({ details }, typed) => details.some((word) => isSame(word, typed))],
]

const ALL_WAYS = WAYS.flat()

const LOOSEST = ALL_WAYS.length - 1

/** Which of the ways finds a word in a product; past the loosest one, none. */
const wayOf = (product: Read, typed: string): number => {
  const way = ALL_WAYS.findIndex((finds) => finds(product, typed))
  return way === -1 ? ALL_WAYS.length : way
}

/** The last way of the group this one is in. */
const endOfGroup = (way: number): number => {
  let end = -1
  for (const group of WAYS) {
    end += group.length
    if (way <= end) {
      break
    }
  }
  return end
}

const sum = (numbers: number[]): number => numbers.reduce((total, n) => total + n, 0)

/** Always the same one, so a list drawn with it knows that nothing changed. */
const NO_SIZES: string[] = []

/**
 * The products with everything that was typed: first the ones it is the name
 * of, and those alike in the order they came. A word that is a size some
 * product comes in is taken as one: `sizes` says which, and the products are
 * the ones made in any of them, sold out or not.
 */
export const findProducts = <T extends FindableProduct>(
  products: T[],
  query: string
): { found: T[]; sizes: string[] } => {
  const typed = wordsOf(query).filter((word) => !FILLERS.has(word))
  if (typed.length === 0) {
    return { found: products, sizes: NO_SIZES }
  }

  const made = new Set(products.flatMap(({ variants }) => variants.map(sizeOf)))
  const sizes = [...new Set(typed.map(sizeKey))].filter((size) => made.has(size))
  const words = typed.filter((word) => !sizes.includes(sizeKey(word)))

  const catalog = products
    .filter((product) => comesIn(product, sizes))
    .map((product) => ({
      product,
      ways: words.map((word) => wayOf(read(product), word)),
    }))
  const within = (limits: number[]) =>
    catalog.filter(({ ways }) => ways.every((way, at) => way <= limits[at]))

  const strict = within(
    words.map((_, at) => endOfGroup(Math.min(...catalog.map(({ ways }) => ways[at]))))
  )
  // Each word is somewhere, but no product has them all: any way will do then.
  const found = strict.length > 0 ? strict : within(words.map(() => LOOSEST))

  return {
    sizes: sizes.length > 0 ? sizes : NO_SIZES,
    found: found
      .sort((a, b) => sum(a.ways) - sum(b.ways))
      .map(({ product }) => product),
  }
}

/* ---------------------------------------------------------- what is there */

/**
 * Whether the store can sell any size of a product right now, or any of the
 * given ones: there are units left, it can be sold without any, or nobody
 * counts them.
 */
export const canSell = (
  product: Pick<FindableProduct, "variants">,
  sizes: readonly string[] = []
): boolean =>
  product.variants.some(
    (variant) =>
      isOfSize(variant, sizes) &&
      (variant.available === null || variant.allow_backorder || variant.available > 0)
  )

/** On sale with nothing to sell. One that is not on sale yet is not sold out. */
export const isSoldOut = (
  product: Pick<FindableProduct, "status" | "variants">,
  sizes: readonly string[] = []
): boolean => product.status === "published" && !canSell(product, sizes)

/**
 * A list of products in two: the ones to show first, and the sold-out ones
 * that go after them, each in the order they came.
 */
export const soldOutApart = <T extends FindableProduct>(
  products: T[],
  sizes: readonly string[] = []
): [T[], T[]] => [
  products.filter((product) => !isSoldOut(product, sizes)),
  products.filter((product) => isSoldOut(product, sizes)),
]
