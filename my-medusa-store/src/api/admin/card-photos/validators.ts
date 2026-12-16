import { z } from "@medusajs/framework/zod"

import { CARD_PHOTO_STYLES } from "../../../lib/card-photos"

/** The style chosen in "Ajustes → Fotos en la tienda". */
export const CardPhotosSchema = z.object({ style: z.enum(CARD_PHOTO_STYLES) }).strict()

export type CardPhotosBody = z.infer<typeof CardPhotosSchema>
