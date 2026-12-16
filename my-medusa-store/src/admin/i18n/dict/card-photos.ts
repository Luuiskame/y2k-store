import type { CardPhotoStyle } from "../../lib/card-photos"
import type { Words } from "./words"

/**
 * Ajustes → Fotos en la tienda, and the "Hombre y mujer en la foto" box of a
 * product. «Medios», «Organizar» and «miniatura» are Medusa's own names for
 * what the owner has to find, in each language.
 */

export const cardPhotosEs = {
  title: "Fotos en la tienda",
  intro:
    "Cómo se ven el hombre y la mujer en la foto de cada producto, en la portada y en la tienda.",

  man: "Hombre",
  woman: "Mujer",
  styles: {
    split: {
      name: "50/50",
      detail: "El hombre y la mujer lado a lado, mitad y mitad.",
    },
    corner: {
      name: "Una grande y otra pequeña",
      detail:
        "Una foto grande y la otra en la esquina. La grande es la de la mujer donde solo quedan tallas M o menores; en el resto, la del hombre.",
    },
  } as Record<CardPhotoStyle, { name: string; detail: string }>,

  save: "Guardar",
  saved: "Guardado. La tienda puede tardar unos minutos en mostrarlo.",
  saveFailed: "No se pudo guardar.",
  loadError: "No se pudo cargar.",

  store: {
    title: "Estilo para toda la tienda",
    detail:
      "Se aplica a los productos que tienen marcada la foto de la mujer. En cada producto podés elegir otro.",
  },

  list: {
    title: "Productos con hombre y mujer",
    count: (count: number) =>
      count === 1
        ? "1 producto tiene marcada la foto de la mujer."
        : `${count} productos tienen marcada la foto de la mujer.`,
    empty:
      "Todavía no hay ninguno. Entrá a un producto y, en «Hombre y mujer en la foto», tocá la foto de la mujer.",
    goToProducts: "Ir a Productos",
    asStore: "Como la tienda",
  },

  box: {
    title: "Hombre y mujer en la foto",
    detail:
      "Tocá la foto de la mujer. Para el hombre se usa la miniatura del producto.",
    needsTwo:
      "Para mostrar a los dos hacen falta dos fotos. Subí la de la mujer en «Medios» y después marcala acá.",
    photosAria: "Foto de la mujer",
    photoAria: (position: number) => `Foto ${position}`,
    none: "Ninguna",

    style: "Estilo",
    asStore: (style: string) => `Como la tienda (${style})`,

    first: {
      split: "Quién va a la izquierda",
      corner: "Quién va en la foto grande",
    } as Record<CardPhotoStyle, string>,
    automatic: "Automático",
    automaticHelp: {
      split: "Automático: el hombre, igual en todos los productos.",
      corner:
        "Automático: la mujer si solo quedan tallas M o menores; si no, el hombre.",
    } as Record<CardPhotoStyle, string>,

    preview: "Así se ve en la tienda",
    unisexOn: "También dice «Unisex», porque el producto tiene esa etiqueta.",
    unisexOff:
      "Para que también diga «Unisex», agregale la etiqueta Unisex en «Organizar».",
    settings: "Estilo para toda la tienda",
  },
}

export const cardPhotosEn: Words<typeof cardPhotosEs> = {
  title: "Photos in the store",
  intro:
    "How the man and the woman look in each product's photo, on the home page and in the store.",

  man: "Man",
  woman: "Woman",
  styles: {
    split: {
      name: "50/50",
      detail: "The man and the woman side by side, half and half.",
    },
    corner: {
      name: "One big, one small",
      detail:
        "One big photo with the other in the corner. The big one is the woman's where only sizes M or smaller are left; everywhere else, the man's.",
    },
  },

  save: "Save",
  saved: "Saved. The store can take a few minutes to show it.",
  saveFailed: "Could not save.",
  loadError: "Could not load.",

  store: {
    title: "Style for the whole store",
    detail:
      "Applies to the products that have the woman's photo marked. Each product can have a different one.",
  },

  list: {
    title: "Products with a man and a woman",
    count: (count) =>
      count === 1
        ? "1 product has the woman's photo marked."
        : `${count} products have the woman's photo marked.`,
    empty:
      "None yet. Open a product and, under “Man and woman in the photo”, tap the woman's photo.",
    goToProducts: "Go to Products",
    asStore: "Same as the store",
  },

  box: {
    title: "Man and woman in the photo",
    detail: "Tap the woman's photo. For the man, the product's thumbnail is used.",
    needsTwo:
      "Showing both takes two photos. Upload the woman's under “Media”, then mark it here.",
    photosAria: "The woman's photo",
    photoAria: (position) => `Photo ${position}`,
    none: "None",

    style: "Style",
    asStore: (style) => `Same as the store (${style})`,

    first: {
      split: "Who goes on the left",
      corner: "Who gets the big photo",
    },
    automatic: "Automatic",
    automaticHelp: {
      split: "Automatic: the man, the same on every product.",
      corner:
        "Automatic: the woman if only sizes M or smaller are left; otherwise, the man.",
    },

    preview: "How it looks in the store",
    unisexOn: "It also says “Unisex”, because the product has that tag.",
    unisexOff: "To make it say “Unisex” too, add the Unisex tag under “Organize”.",
    settings: "Style for the whole store",
  },
}
