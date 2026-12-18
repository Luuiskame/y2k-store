import { HttpTypes } from "@medusajs/types"

import { getProductStock } from "./product-availability"
import { isBestSeller } from "./product-tags"

type CoverProduct = Pick<
  HttpTypes.StoreProduct,
  | "id"
  | "title"
  | "thumbnail"
  | "collection_id"
  | "categories"
  | "tags"
  | "options"
  | "variants"
>

export type CoverPhoto = { url: string; alt: string }

/**
 * Joggers and buzos are photographed laid flat on a grey floor. Under the dark
 * fades of the hero and of the share picture they read as a grey block, where
 * a garment worn against black blends in.
 */
export const isLaidFlat = (title: string | null | undefined): boolean =>
  /\b(joggers?|buzos?)\b/i.test(title ?? "")

/** Black print on black fabric: at a glance, a silhouette with nothing on it. */
const isAllBlack = (title: string | null | undefined): boolean =>
  /\bfull\s+(black|negr[ao])\b/i.test(title ?? "")

/**
 * What kind of garment it is, for telling two photos of the same kind apart:
 * its category (short sleeve, hoodies…), or its collection when the admin
 * filed it under none.
 */
const kindOf = (product: CoverProduct): string | null =>
  product.categories?.[0]?.id ?? product.collection_id ?? null

/**
 * Product photos for the places where the store shows itself instead of a
 * product: the start page's hero and the picture of a shared link. Chosen from
 * what can be bought today, so neither advertises a sold-out garment: best
 * sellers first, then the newest, and one per kind of garment while there are
 * kinds left to pick from, so the store does not look like it sells one thing.
 *
 * `products` is expected newest first, as the catalog list comes.
 */
export const pickCoverPhotos = (
  products: CoverProduct[],
  count: number
): CoverPhoto[] => {
  const ranked = products
    .filter((product) => product.thumbnail && !isLaidFlat(product.title))
    .map((product, index) => ({
      product,
      index,
      soldOut: getProductStock(product).status === "sold_out",
      allBlack: isAllBlack(product.title),
      bestSeller: isBestSeller(product),
    }))
    .sort(
      (a, b) =>
        Number(a.soldOut) - Number(b.soldOut) ||
        Number(a.allBlack) - Number(b.allBlack) ||
        Number(b.bestSeller) - Number(a.bestSeller) ||
        a.index - b.index
    )
    .map(({ product }) => product)

  const chosen: CoverProduct[] = []
  const kinds = new Set<string>()

  for (const product of ranked) {
    if (chosen.length >= count) break

    const kind = kindOf(product)
    if (kind && kinds.has(kind)) continue

    chosen.push(product)
    if (kind) kinds.add(kind)
  }

  // Fewer kinds than photos asked for: repeat one rather than come short.
  for (const product of ranked) {
    if (chosen.length >= count) break
    if (!chosen.includes(product)) chosen.push(product)
  }

  return chosen.map((product) => ({
    url: product.thumbnail as string,
    alt: product.title,
  }))
}
