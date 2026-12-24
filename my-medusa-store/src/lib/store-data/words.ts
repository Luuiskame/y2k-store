import type { Words } from "./table"

/**
 * The names of the values in a file the owner opens. The same ones the
 * dashboard uses (src/admin/i18n/dict/analytics.ts), written again because
 * the server is built without the panel. The data API answers with the values
 * themselves, which are what a program should compare.
 */

const w = (es: string, en: string) => ({ es, en })

export const SOURCE_WORDS: Words = {
  instagram: w("Instagram", "Instagram"),
  facebook: w("Facebook", "Facebook"),
  meta: w("Facebook o Instagram", "Facebook or Instagram"),
  tiktok: w("TikTok", "TikTok"),
  whatsapp: w("WhatsApp", "WhatsApp"),
  google: w("Google", "Google"),
  youtube: w("YouTube", "YouTube"),
  x: w("X (Twitter)", "X (Twitter)"),
  buscadores: w("Otros buscadores", "Other search engines"),
  email: w("Correo", "Email"),
  otro: w("Otros sitios", "Other sites"),
  directo: w("Directo", "Direct"),
  sin_rastro: w("Sin rastro (chat)", "No trace (chat)"),
}

export const DEVICE_WORDS: Words = {
  mobile: w("Celular", "Phone"),
  tablet: w("Tablet", "Tablet"),
  desktop: w("Computadora", "Computer"),
}

export const ORDER_STATUS_WORDS: Words = {
  pending: w("Abierto", "Open"),
  completed: w("Completado", "Completed"),
  archived: w("Archivado", "Archived"),
  canceled: w("Cancelado", "Canceled"),
  requires_action: w("Requiere acción", "Requires action"),
}

export const PAYMENT_STATUS_WORDS: Words = {
  paid: w("Pagado", "Paid"),
  partial: w("Pagado en parte", "Partly paid"),
  pending: w("Sin cobrar", "Unpaid"),
  refunded: w("Devuelto", "Refunded"),
}

export const SHIPPING_STATUS_WORDS: Words = {
  pending: w("Sin despachar", "Not shipped"),
  partial: w("Despachado en parte", "Partly shipped"),
  shipped: w("Despachado", "Shipped"),
  delivered: w("Entregado", "Delivered"),
}

export const PAYMENT_METHOD_WORDS: Words = {
  transferencia_bac: w("Transferencia BAC", "BAC transfer"),
  contra_entrega: w("Contra entrega", "Cash on delivery"),
  system: w("Pago manual", "Manual payment"),
}

export const PLACED_BY_WORDS: Words = {
  store: w("Tienda", "Store"),
  panel: w("Panel", "Panel"),
}

export const GOT_TO_WORDS: Words = {
  cart: w("Carrito", "Cart"),
  address: w("Dirección", "Address"),
  shipping: w("Envío", "Shipping"),
}

export const PRODUCT_STATUS_WORDS: Words = {
  published: w("Publicado", "Published"),
  draft: w("Borrador", "Draft"),
  proposed: w("Propuesto", "Proposed"),
  rejected: w("Rechazado", "Rejected"),
}

export const ACTION_WORDS: Words = {
  view: w("Vio una página", "Viewed a page"),
  select_size: w("Tocó una talla", "Tapped a size"),
  add_to_cart: w("Agregó al carrito", "Added to cart"),
  remove_from_cart: w("Quitó del carrito", "Removed from cart"),
  search: w("Buscó", "Searched"),
  filter: w("Filtró", "Filtered"),
  checkout_step: w("Paso del checkout", "Checkout step"),
  payment_method: w("Eligió cómo pagar", "Chose how to pay"),
  whatsapp: w("Abrió WhatsApp", "Opened WhatsApp"),
  purchase: w("Compró", "Bought"),
}
