/**
 * Addresses that changed name.
 *
 * A product's address is its handle, and so is a collection's. When one is
 * renamed in the admin the old address stops existing: links already shared in
 * WhatsApp, saved in a browser or listed by Google would land on "not found".
 * Each entry here sends the old address to the new one for good, which is also
 * what tells a search engine to carry the page's standing over.
 *
 * An entry does nothing while the old handle still exists: the pages only look
 * here after the catalog answers that it has no such product or collection.
 * So the list can be deployed first and the handles renamed later, in any
 * order, without an address ever breaking.
 *
 * Google's advice on moved addresses is to keep each entry at least a year.
 */

/** Product handle as it was → as it is now. */
export const RENAMED_PRODUCT_HANDLES: Record<string, string> = {
  "jogger-breathe-divinity-death-rose-negro-con-blanco-y-negro-gotico":
    "jogger-gotico-death-rose-negro-con-blanco",
  "jogger-breathe-divinity-fallen-kinght-morado-con-negro":
    "jogger-gotico-fallen-knight-negro-con-morado",
  "jogger-breathe-divinity-falleng-kight-negro-con-blanco":
    "jogger-gotico-fallen-knight-negro-con-blanco",
  "jogger-breathe-divinity-skeleton-shield-negro-con-blanco":
    "jogger-gotico-skeleton-shield-negro-con-blanco",
  "jogger-breathe-divinity-negro-con-rojo": "jogger-gotico-negro-con-rojo",

  "breathe-divinity-manga-corta-rosado-con-negro":
    "camiseta-gotica-manga-corta-negra-con-rosado",
  "breathe-divinity-manga-corta-azul-con-negro":
    "camiseta-gotica-manga-corta-negra-con-azul",

  "breathe-divinity-manga-larga-negra-con-blancov2":
    "camiseta-gotica-manga-larga-negra-con-blanco",
  "breathe-divinity-manga-larga-negra-con-blanco":
    "camiseta-gotica-manga-larga-negra-con-blanco-2",
  "breathe-divinity-manga-larga-azul-con-blanco":
    "camiseta-gotica-manga-larga-negra-con-azul-y-blanco",
  "breathe-divinity-manga-larga-full-negra":
    "camiseta-gotica-manga-larga-full-black",
  "breathe-divinity-manga-larga-rosado-con-negro":
    "camiseta-gotica-manga-larga-negra-con-rosado",
  "breathe-divinity-manga-larga-morado-con-negro":
    "camiseta-gotica-manga-larga-negra-con-morado",
  "breathe-divinity-manga-larga-rojo-con-negro":
    "camiseta-gotica-manga-larga-negra-con-rojo",
  "breathe-divinity-manga-larga-morado-con-blanco":
    "camiseta-gotica-manga-larga-negra-con-morado-y-blanco",
  "breathe-divinity-manga-larga-rojo-oscuro":
    "camiseta-gotica-manga-larga-negra-con-rojo-oscuro",
  "breathe-divinity-manga-larga":
    "camiseta-gotica-manga-larga-negra-con-anaranjado",

  "manga-corta-gotica-negro-con-rojo-intenso-calidad-premiun":
    "camiseta-gotica-manga-corta-negra-con-rojo-intenso-premium",
  "manga-corta-gotica-negro-con-blanco-calidad-premiun":
    "camiseta-gotica-manga-corta-negra-con-blanco-premium",
  "manga-corta-gotica-negro-con-azul-calidad-premiun":
    "camiseta-gotica-manga-corta-negra-con-azul-premium",
  "manga-corta-gotica-negro-con-morado-calidad-premiun":
    "camiseta-gotica-manga-corta-negra-con-morado-premium",
  "camiseta-gotica-manga-larga-full-negra-premiun":
    "camiseta-gotica-manga-larga-full-black-premium",
  "camiseta-gotica-manga-larga-negra-con-rojo-oscuro-premiun":
    "camiseta-gotica-manga-larga-negra-con-rojo-oscuro-premium",
}

/** Collection handle as it was → as it is now. */
export const RENAMED_COLLECTION_HANDLES: Record<string, string> = {
  "breathe-divinity": "camisetas-goticas-manga-larga-estandar",
  "camiseta-gotica-manga-larga-premiun": "camisetas-goticas-manga-larga-premium",
  "camiseta-gotica-manga-corta-premiun": "camisetas-goticas-manga-corta-premium",
}

/**
 * The handle a product goes by today, whichever one was written down. The
 * creators' feed names products and collections by handle, and it is edited by
 * hand: this keeps an entry written before a rename pointing at the garment.
 */
export const currentProductHandle = (handle: string): string =>
  RENAMED_PRODUCT_HANDLES[handle] ?? handle

export const currentCollectionHandle = (handle: string): string =>
  RENAMED_COLLECTION_HANDLES[handle] ?? handle
