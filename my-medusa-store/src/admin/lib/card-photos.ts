/**
 * The photo of a product in the store when it has a man and a woman: what the
 * owner chose on that product, kept in its metadata, and what comes out of
 * it. Pure.
 *
 * The storefront reads what this writes and follows the same rules
 * (`src/lib/util/card-photos.ts` there). A preview in the panel is only worth
 * having while the two agree: change them together.
 */

export type CardPhotoStyle = "split" | "corner"

/** Side by side, and one big with the other small in a corner. */
export const CARD_PHOTO_STYLES: readonly CardPhotoStyle[] = ["split", "corner"]

export type Person = "woman" | "man"

export type CardChoice = {
  /** Address of her photo; null while none is marked. */
  woman: string | null
  /** A style of its own; null follows the store's. */
  style: CardPhotoStyle | null
  /** Who goes first; null leaves it to the rule. */
  first: Person | null
}

/** A photo in its place. No address: there is none yet, only who goes there. */
export type CardPhoto = { url: string | null; woman: boolean }

export type CardArrangement = {
  style: CardPhotoStyle
  /** The big one, or the left half. */
  main: CardPhoto
  /** Null leaves the product with the one photo it always had. */
  other: CardPhoto | null
}

type PhotoProduct = {
  thumbnail?: string | null
  images?: { url: string }[] | null
  metadata?: Record<string, unknown> | null
}

type StockVariant = {
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
  options?: { value: string }[] | null
}

const WOMAN_KEY = "card_woman_photo"
const STYLE_KEY = "card_photo_style"
const FIRST_KEY = "card_photo_first"

/** Every photo of a product, in the order Medusa shows them under "Medios". */
export const photosOf = ({ thumbnail, images }: PhotoProduct): string[] => {
  const gallery = (images ?? []).map((image) => image.url)

  return thumbnail && !gallery.includes(thumbnail) ? [thumbnail, ...gallery] : gallery
}

/** His photo: the product's main one, unless that one is hers. */
export const manPhotoOf = (
  product: PhotoProduct,
  woman: string | null
): string | null => {
  const photos = photosOf(product)
  const main = product.thumbnail || photos[0] || null

  return main !== woman ? main : photos.find((url) => url !== woman) ?? null
}

const oneOf = <T extends string>(options: readonly T[], value: unknown): T | null =>
  options.find((option) => option === value) ?? null

/** What is saved on a product. A photo deleted since then counts as none. */
export const choiceOf = (product: PhotoProduct): CardChoice => ({
  woman: oneOf(photosOf(product), product.metadata?.[WOMAN_KEY]),
  style: oneOf(CARD_PHOTO_STYLES, product.metadata?.[STYLE_KEY]),
  first: oneOf<Person>(["woman", "man"], product.metadata?.[FIRST_KEY]),
})

/**
 * What to send as the product's metadata: these three keys and no other,
 * since Medusa merges them with the rest. An empty text takes its key out.
 */
export const choiceMetadata = ({
  woman,
  style,
  first,
}: CardChoice): Record<string, string> => ({
  [WOMAN_KEY]: woman ?? "",
  // Without her photo there is nothing for these two to arrange.
  [STYLE_KEY]: (woman && style) || "",
  [FIRST_KEY]: (woman && first) || "",
})

export const sameChoice = (a: CardChoice, b: CardChoice): boolean =>
  a.woman === b.woman && a.style === b.style && a.first === b.first

const SMALL_SIZES = ["XXS", "XS", "S", "M"]

/** Whether something is left, and all of it in M or smaller. */
export const onlySmallLeft = (variants: StockVariant[]): boolean => {
  const left = variants.filter(
    (variant) =>
      variant.manage_inventory === false ||
      !!variant.allow_backorder ||
      (variant.inventory_quantity ?? 0) > 0
  )

  return (
    left.length > 0 &&
    left.every((variant) =>
      variant.options?.some(({ value }) =>
        SMALL_SIZES.includes(value.replace(/\s+/g, "").toUpperCase())
      )
    )
  )
}

/** Who goes where, for a choice that may not be saved yet. */
export const arrange = (
  product: PhotoProduct,
  { woman, style: ownStyle, first }: CardChoice,
  storeStyle: CardPhotoStyle,
  /** Decides who gets the big photo when the owner leaves it to the rule. */
  onlySmall: boolean
): CardArrangement => {
  const style = ownStyle ?? storeStyle
  const man = manPhotoOf(product, woman)

  if (!woman || !man) {
    return { style, main: { url: man ?? woman, woman: false }, other: null }
  }

  const her = { url: woman, woman: true }
  const him = { url: man, woman: false }
  const womanFirst = first ? first === "woman" : style === "corner" && onlySmall

  return womanFirst
    ? { style, main: her, other: him }
    : { style, main: him, other: her }
}

/**
 * The word "Unisex" in the store comes from a tag, however it was typed: read
 * the way the storefront reads every tag (`product-tags.ts` there).
 */
export const isUnisex = (product: { tags?: { value: string }[] | null }): boolean =>
  !!product.tags?.some(
    ({ value }) => value.toLowerCase().replace(/[^a-z0-9]/g, "") === "unisex"
  )
