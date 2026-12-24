import type { EventType } from "./traffic"

/**
 * What a shopper does on the storefront beyond opening pages: the size they
 * tap, what they search for, how far into the checkout they get.
 *
 * Same rule as `classify.ts`: all of it arrives from an endpoint anybody can
 * write to and ends up in Redis, in Postgres, on the dashboard and in files
 * the owner hands to other tools. So each function here takes anything and
 * returns a short, plain value or null.
 */

const SLUG = /^[a-z0-9][a-z0-9_-]{0,79}$/

/** A product's address in the store: `camiseta-cruz`. */
export const normalizeHandle = (value: unknown): string | null => {
  const handle = typeof value === "string" ? value.trim().toLowerCase() : ""
  return SLUG.test(handle) ? handle : null
}

const MAX_SIZE = 30

/** The title of a variant: "M", "2XL", "M / Negro". */
export const normalizeSize = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const size = value.replace(/\s+/g, " ").trim()
  return size.length <= MAX_SIZE && /^[\p{L}\p{N}][\p{L}\p{N} /.+-]*$/u.test(size)
    ? size
    : null
}

const MAX_SEARCH = 60

/**
 * What was typed in the store's search, in lowercase. A search that carries
 * an email or a phone number is dropped whole: people do paste those in the
 * wrong box, and visits are kept without personal data.
 */
export const normalizeSearch = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  if (value.includes("@") || value.replace(/[^0-9]/g, "").length >= 7) {
    return null
  }
  const text = value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N} .,'’&/+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SEARCH)
    .trim()
  return text.length >= 2 ? text : null
}

/**
 * A campaign tag from the address of an ad or a shared link (`utm_medium`,
 * `utm_campaign`, `utm_content`). Written by the owner or by Meta, so they
 * keep their words and lose anything that is not one.
 */
export const normalizeTag = (value: unknown): string | null => {
  if (typeof value !== "string" || value.includes("@")) {
    return null
  }
  const tag = value
    .replace(/[^\p{L}\p{M}\p{N} ._|-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim()
  return tag || null
}

export const CHECKOUT_STEPS = ["address", "delivery", "payment", "review"] as const

export type CheckoutStep = (typeof CHECKOUT_STEPS)[number]

export const normalizeStep = (value: unknown): CheckoutStep | null =>
  CHECKOUT_STEPS.find((step) => step === value) ?? null

/**
 * How they chose to pay. The storefront sends Medusa's provider id
 * (`pp_transferencia-bac_transferencia-bac`); what is kept is the method's
 * own name, `transferencia_bac`.
 */
export const normalizePaymentMethod = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const name = value.trim().toLowerCase().replace(/^pp_/, "").split("_")[0]
  return /^[a-z][a-z0-9-]{1,39}$/.test(name) ? name.replace(/-/g, "_") : null
}

/** Where paying on delivery starts: a WhatsApp chat, not a payment session. */
export const CONTRA_ENTREGA = "contra_entrega"

const FILTER = /^(category|size|sort):[a-z0-9][a-z0-9 ._-]{0,39}$/

/** A filter or an order put on the catalog: `category:hoodies`, `size:m`. */
export const normalizeFilter = (value: unknown): string | null => {
  const filter = typeof value === "string" ? value.trim().toLowerCase() : ""
  return FILTER.test(filter) ? filter : null
}

/** Which of the store's WhatsApp buttons it was: `contra-entrega`. */
export const normalizePlace = (value: unknown): string | null => {
  const place = typeof value === "string" ? value.trim().toLowerCase() : ""
  return /^[a-z][a-z0-9-]{1,39}$/.test(place) ? place : null
}

const idOf = (prefix: string) => {
  const pattern = new RegExp(`^${prefix}_[0-9A-Za-z]{16,40}$`)
  return (value: unknown): string | null =>
    typeof value === "string" && pattern.test(value) ? value : null
}

export const normalizeCartId = idOf("cart")
export const normalizeOrderId = idOf("order")

export const normalizeCount = (value: unknown, max: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
    ? Math.min(value, max)
    : null

/** What a beacon says was done, as it came. */
export type RawInteraction = {
  type: EventType
  product?: unknown
  size?: unknown
  qty?: unknown
  detail?: unknown
  results?: unknown
  out?: unknown
}

export type Interaction = {
  type: EventType
  product: string | null
  size: string | null
  quantity: number | null
  detail: string | null
  results: number | null
  soldOut: boolean
}

/** The events that mean nothing without their detail, and how to read it. */
const DETAILS: Partial<Record<EventType, (value: unknown) => string | null>> = {
  search: normalizeSearch,
  filter: normalizeFilter,
  checkout_step: normalizeStep,
  payment_method: normalizePaymentMethod,
}

const MAX_QUANTITY = 99
const MAX_RESULTS = 9999

/**
 * One whose meaning did not survive, such as a search with a phone number in
 * it, still says that somebody is there, and nothing else: a ping.
 */
export const readInteraction = (body: RawInteraction): Interaction => {
  const readDetail = DETAILS[body.type]
  const detail = readDetail
    ? readDetail(body.detail)
    : body.type === "whatsapp"
    ? normalizePlace(body.detail)
    : null
  const size = normalizeSize(body.size)
  const meaningless =
    (readDetail && !detail) || (body.type === "select_size" && !size)

  return meaningless
    ? {
        type: "ping",
        product: null,
        size: null,
        quantity: null,
        detail: null,
        results: null,
        soldOut: false,
      }
    : {
        type: body.type,
        product: normalizeHandle(body.product),
        size,
        quantity: normalizeCount(body.qty, MAX_QUANTITY),
        detail,
        results: normalizeCount(body.results, MAX_RESULTS),
        soldOut: body.out === true,
      }
}

/**
 * A product and one of its sizes as one field of a counter. A handle never
 * has a `|` in it, and neither does a size (see above).
 */
export const productSizeKey = (handle: string, size: string | null): string =>
  `${handle}|${size ?? ""}`

export const splitProductSize = (
  key: string
): { handle: string; size: string | null } => {
  const [handle, size] = key.split("|")
  return { handle, size: size || null }
}
