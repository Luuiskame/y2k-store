import { HttpTypes } from "@medusajs/types"

type TaggableProduct = Pick<HttpTypes.StoreProduct, "tags">

/**
 * Tags are typed by hand in Medusa Admin, so exact casing and spacing are not
 * something we can lean on ("Best sellers" vs "BestSellers"). Normalising to
 * bare lowercase alphanumerics keeps the lookup working if a tag is retyped,
 * and lets us accept the "PremiunQuality" spelling the admin had for months
 * alongside the corrected one.
 */
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "")

const hasAnyTag = (
  product: TaggableProduct | null | undefined,
  ...values: string[]
): boolean => {
  const tags = product?.tags
  if (!tags?.length) return false

  const wanted = new Set(values.map(normalize))
  return tags.some((tag) => tag?.value && wanted.has(normalize(tag.value)))
}

/**
 * Garments cut for compression. Drives the "sube una talla" fit note next to
 * the size selector — the moment the advice is actually actionable.
 */
export const isTightCompression = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "TightCompression")

/** Cut that follows the muscle without compressing it. */
export const isMediumMuscleFit = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "MediumMuscleFit")

/** Fabric that stretches enough to forgive the neighbouring size. */
export const isHighElasticity = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "HighElasticity")

/** Standard quality is the absence of this tag, so it is only read to rule premium out. */
export const isPremiumQuality = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "PremiunQuality", "PremiumQuality")

/** Worn by men and women alike. Only the owner can say so, garment by garment. */
export const isUnisex = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "Unisex")

/**
 * The original garment, as the owner marks it one by one. Shown as a seal on
 * the card's photo and on the product page. Its own tag rather than a reading
 * of the quality one, so either can be changed without the other.
 */
export const isOriginal = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "Original")

/** Social proof for the product card badge. */
export const isBestSeller = (
  product: TaggableProduct | null | undefined
): boolean => hasAnyTag(product, "Best sellers", "BestSeller")
