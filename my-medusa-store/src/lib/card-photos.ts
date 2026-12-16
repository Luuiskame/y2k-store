import { updateStoresWorkflow } from "@medusajs/medusa/core-flows"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * How the storefront shows him and her on a product card: side by side
 * (`split`), or one big and the other small in a corner (`corner`).
 *
 * The choice for the whole store is kept in the store's own metadata, so
 * there is no table and no migration. What belongs to one product (which of
 * its photos is the woman's, and any exception to the store's style) is in
 * that product's metadata, written straight by the admin
 * (`src/admin/lib/card-photos.ts`) and read straight by the storefront
 * (`src/lib/util/card-photos.ts` there), which already receives it.
 */
export const CARD_PHOTO_STYLES = ["split", "corner"] as const

export type CardPhotoStyle = (typeof CARD_PHOTO_STYLES)[number]

export const DEFAULT_CARD_PHOTO_STYLE: CardPhotoStyle = "split"

export const CARD_PHOTO_STYLE_KEY = "card_photo_style"

/** The store's style out of its metadata; the default for anything unknown. */
export const cardStyleOf = (
  metadata: Record<string, unknown> | null | undefined
): CardPhotoStyle =>
  CARD_PHOTO_STYLES.find((style) => style === metadata?.[CARD_PHOTO_STYLE_KEY]) ??
  DEFAULT_CARD_PHOTO_STYLE

const loadStore = async (container: MedusaContainer) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "store", fields: ["id", "metadata"] })

  return data[0] as
    | { id: string; metadata: Record<string, unknown> | null }
    | undefined
}

export const readCardStyle = async (
  container: MedusaContainer
): Promise<CardPhotoStyle> => cardStyleOf((await loadStore(container))?.metadata)

/**
 * Sends back what else the store's metadata holds: Medusa merges the metadata
 * of a product or a user, but a store's is replaced by whatever it is given.
 */
export const saveCardStyle = async (
  container: MedusaContainer,
  style: CardPhotoStyle
): Promise<void> => {
  const store = await loadStore(container)

  if (!store) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No se encontró la tienda.")
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: { metadata: { ...store.metadata, [CARD_PHOTO_STYLE_KEY]: style } },
    },
  })
}
