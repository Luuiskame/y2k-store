import type { Visit } from "./visits"

/**
 * Which visits an order came out of. An order knows its cart (or, registered
 * from the admin, the customer's cart it was copied from) and a visit knows
 * the cart it filled, so the two meet there; from that visit on, whoever it
 * was is followed back through their earlier ones. An order typed in from a
 * chat has no cart of the storefront and stays without a source.
 */

export type VisitTrace = Pick<
  Visit,
  | "visitor_id"
  | "source"
  | "medium"
  | "campaign"
  | "started_at"
  | "cart_id"
  | "order_id"
>

export type OrderTrace = {
  source: string
  medium: string | null
  campaign: string | null
  /** How many visits it took them, and when the first one was. */
  visits: number
  first_visit_at: Date
}

/** An ad seen longer ago than this did not make the sale. */
export const TRACE_DAYS = 30

const DIRECT = "directo"

/** Whether a visit filled the cart the order came from, or placed it. */
export const leadsTo = (
  order: { id: string; cart_ids: string[] },
  { order_id, cart_id }: Pick<VisitTrace, "order_id" | "cart_id">
): boolean =>
  order_id === order.id || (cart_id !== null && order.cart_ids.includes(cart_id))

/**
 * The last visit that says where it came from, before the order was placed;
 * "directo" only if none of them does. Someone who sees an ad, leaves, and
 * comes back the next day by typing the address came from the ad.
 */
export const traceOrder = (
  order: { id: string; created_at: Date; cart_ids: string[] },
  visits: VisitTrace[]
): OrderTrace | null => {
  const people = new Set(
    visits.filter((visit) => leadsTo(order, visit)).map(({ visitor_id }) => visitor_id)
  )
  const placed = order.created_at.getTime()
  const since = placed - TRACE_DAYS * 24 * 60 * 60 * 1000
  const theirs = visits
    .filter(({ visitor_id, started_at }) => {
      const at = started_at.getTime()
      return people.has(visitor_id) && at <= placed && at >= since
    })
    .sort((a, b) => a.started_at.getTime() - b.started_at.getTime())
  if (theirs.length === 0) {
    return null
  }
  const last =
    theirs.filter((visit) => visit.source !== DIRECT).pop() ?? theirs[theirs.length - 1]

  return {
    source: last.source,
    medium: last.medium,
    campaign: last.campaign,
    visits: theirs.length,
    first_visit_at: theirs[0].started_at,
  }
}
