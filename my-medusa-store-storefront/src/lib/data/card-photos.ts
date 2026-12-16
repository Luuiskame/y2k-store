import "server-only"

import { cache } from "react"

import { catalogFetchOptions } from "@lib/cache-policy"
import { sdk } from "@lib/config"
import {
  CardPhotoStyle,
  DEFAULT_CARD_PHOTO_STYLE,
  isCardPhotoStyle,
} from "@lib/util/card-photos"

/**
 * How the whole store shows him and her on a card, as chosen in the admin
 * (Ajustes → Fotos en la tienda). Cached like the catalog it dresses, and
 * asked for once per page however many cards there are.
 *
 * A card never fails over this: without an answer it uses the default.
 */
export const getStoreCardStyle = cache(async (): Promise<CardPhotoStyle> => {
  try {
    const { style } = await sdk.client.fetch<{ style?: unknown }>(
      "/store/card-photos",
      { method: "GET", ...catalogFetchOptions() }
    )

    return isCardPhotoStyle(style) ? style : DEFAULT_CARD_PHOTO_STYLE
  } catch (error) {
    console.warn(
      `[card-photos] store style unavailable: ${
        error instanceof Error ? error.message : "unknown error"
      }`
    )
    return DEFAULT_CARD_PHOTO_STYLE
  }
})
