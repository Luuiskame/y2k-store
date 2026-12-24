import { tr } from "../i18n/tr"
import type { JourneyAction } from "./analytics"
import { pageLabel, paymentChoiceLabel, prettySlug } from "./analytics-format"

/**
 * What a visitor did, told in the language of the panel. The names come from
 * `ACTIONS` in src/lib/analytics/visits.ts. Pure.
 */

/** "2× Hoodie Cruz Negra (M)"; null when nobody said what it was. */
const garmentOf = ({
  product,
  product_title,
  size,
  quantity = 1,
}: JourneyAction): string | null => {
  const name = product_title ?? (product ? prettySlug(product) : null)
  return (
    name &&
    `${quantity > 1 ? `${quantity}× ` : ""}${name}${size ? ` (${size})` : ""}`
  )
}

export const describeStep = (step: JourneyAction): string => {
  const { did } = tr().analytics.journeys
  const { steps } = tr().analytics.checkout
  const { detail = "", size = "" } = step

  switch (step.action) {
    case "view":
      return did.view(
        pageLabel(step.page ?? "", step.product_title ? { title: step.product_title } : null)
      )
    case "select_size":
      return step.sold_out ? did.soldOutSize(size) : did.selectSize(size)
    case "add_to_cart":
      return did.addToCart(garmentOf(step))
    case "remove_from_cart":
      return did.removeFromCart(garmentOf(step))
    case "search":
      return step.results === 0 ? did.searchNothing(detail) : did.search(detail)
    case "filter": {
      const [kind, ...value] = detail.split(":")
      const name = value.join(":")
      return kind === "category"
        ? did.filterCategory(prettySlug(name))
        : kind === "size"
        ? did.filterSize(name.toUpperCase())
        : did.sort
    }
    case "checkout_step":
      return did.checkoutStep(steps[detail] ?? detail)
    case "payment_method":
      return did.paymentMethod(paymentChoiceLabel(detail))
    case "whatsapp":
      return detail === "contra-entrega" ? did.whatsappCashOnDelivery : did.whatsapp
    case "purchase":
      return did.purchase
    default:
      return did.other
  }
}

/** How long into the visit: "0:45", "12:03", "1:02:03". */
export const formatElapsed = (seconds: number): string => {
  const pad = (value: number) => String(value).padStart(2, "0")
  const [hours, minutes, rest] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    Math.floor(seconds) % 60,
  ]
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(rest)}`
    : `${minutes}:${pad(rest)}`
}
