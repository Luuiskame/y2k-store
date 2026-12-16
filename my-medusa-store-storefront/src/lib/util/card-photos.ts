import { HttpTypes } from "@medusajs/types"

import { ProductStock } from "./product-availability"

/**
 * Which photos a product card shows, once the owner has marked the one of a
 * woman in the admin (the "Hombre y mujer en la foto" box on a product):
 *
 * - `split`: him and her side by side, half the card each.
 * - `corner`: one of them fills the card, the other goes small in a corner.
 *
 * The box writes the keys read here into the product's metadata, and draws a
 * preview by the same rules: keep this in step with
 * `my-medusa-store/src/admin/lib/card-photos.ts`.
 */
export type CardPhotoStyle = "split" | "corner"

export const DEFAULT_CARD_PHOTO_STYLE: CardPhotoStyle = "split"

const WOMAN_PHOTO_KEY = "card_woman_photo"
const STYLE_KEY = "card_photo_style"
const FIRST_KEY = "card_photo_first"

export const isCardPhotoStyle = (value: unknown): value is CardPhotoStyle =>
  value === "split" || value === "corner"

type PhotoProduct = Pick<
  HttpTypes.StoreProduct,
  "thumbnail" | "images" | "metadata"
>

export type CardPhoto = { url: string; woman: boolean }

export type CardPhotos = {
  style: CardPhotoStyle
  /** Fills the card, or its left half. Null when the product has no photo. */
  main: CardPhoto | null
  /** The other person. Null leaves the card with the one photo it always had. */
  other: CardPhoto | null
}

// What "only small sizes are left" means for who goes first.
const SMALL_SIZES = ["XXS", "XS", "S", "M"]

/**
 * The marked photo, as long as it is still one of the product's: a photo
 * deleted from the gallery leaves its address behind in the metadata.
 */
const getWomanPhoto = ({
  thumbnail,
  images,
  metadata,
}: PhotoProduct): string | null => {
  const url = metadata?.[WOMAN_PHOTO_KEY]

  if (typeof url !== "string" || !url) return null

  return url === thumbnail || images?.some((image) => image.url === url)
    ? url
    : null
}

/**
 * Whether she goes first: fills the card in `corner`, takes the left half in
 * `split`. The owner can settle it product by product. Otherwise, side by
 * side keeps one order across the whole grid, and the big photo goes to her
 * only where nothing above M is left: the people who can still buy it.
 */
const womanGoesFirst = (
  product: PhotoProduct,
  style: CardPhotoStyle,
  stock: ProductStock
): boolean => {
  const chosen = product.metadata?.[FIRST_KEY]

  if (chosen === "woman") return true
  if (chosen === "man") return false
  if (style === "split") return false

  const left = stock.sizes.filter(({ inStock }) => inStock)

  return left.length > 0 && left.every(({ size }) => SMALL_SIZES.includes(size))
}

export const getCardPhotos = (
  product: PhotoProduct,
  stock: ProductStock,
  /** What the store uses for every card; a product can have its own. */
  storeStyle: CardPhotoStyle
): CardPhotos => {
  const ownStyle = product.metadata?.[STYLE_KEY]
  const style = isCardPhotoStyle(ownStyle) ? ownStyle : storeStyle

  const cover = product.thumbnail ?? product.images?.[0]?.url ?? null
  const woman = getWomanPhoto(product)
  // His is the product's main photo, unless that one is already hers.
  const man =
    cover !== woman
      ? cover
      : product.images?.find((image) => image.url !== woman)?.url ?? null

  if (!woman || !man) {
    return {
      style,
      main: cover ? { url: cover, woman: false } : null,
      other: null,
    }
  }

  const her = { url: woman, woman: true }
  const him = { url: man, woman: false }

  return womanGoesFirst(product, style, stock)
    ? { style, main: her, other: him }
    : { style, main: him, other: her }
}

/**
 * The gallery of the product page, opening on the photo the shopper just
 * tapped on the card, with the other person next. Landing on somebody else's
 * photo reads as having opened the wrong garment.
 */
export const orderGallery = <T extends { url: string }>(
  images: T[],
  { main, other }: CardPhotos
): T[] => {
  if (!main || !other) return images

  const first = [main, other].flatMap(
    ({ url }) => images.find((image) => image.url === url) ?? []
  )

  return [...first, ...images.filter((image) => !first.includes(image))]
}
