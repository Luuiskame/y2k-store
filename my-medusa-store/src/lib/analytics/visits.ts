import { NormalizedPage, handleOf } from "./classify"
import type { TrafficBatch } from "./redis-client"
import { dayKey } from "./time"
import type { EventType, TrafficEvent } from "./traffic"

/**
 * One record per visit: where it came from, what the shopper did in order,
 * and the cart or the order it ended in.
 *
 * Collected here in Redis while the visit goes on and for the rest of the
 * day, and moved to Postgres in one batch by the nightly job
 * (`workflows/store-stats`). A write to Postgres per tap would keep Neon
 * awake all day; one batch a night wakes it once.
 *
 *   analytics:visits           sorted set  session id -> last beacon (ms)
 *   analytics:visit:<sid>      hash        what is known of the visit
 *   analytics:visit:<sid>:a    list        what they did, one JSON each
 *
 * No name, phone, email or address, ever: only the id of the cart or the
 * order, whose own record has the customer. This Redis runs with
 * `noeviction` (see traffic.ts), so the number of visits waiting and the
 * number of actions in each are capped, and the keys expire on their own if
 * the job stops running.
 */

export const VISITS_KEY = "analytics:visits"
const visitKey = (sid: string) => `analytics:visit:${sid}`
const actionsKey = (sid: string) => `analytics:visit:${sid}:a`

/** How long a visit waits for the nightly job before it is lost. */
const VISIT_TTL_SECONDS = 14 * 24 * 60 * 60

/** Two months of today's visits. Past it, a new visit is counted, not kept. */
export const MAX_WAITING_VISITS = 5000

/** The longest visits seen do a few dozen things. */
export const MAX_ACTIONS = 100

export const ACTIONS = [
  "view",
  "select_size",
  "add_to_cart",
  "remove_from_cart",
  "search",
  "filter",
  "checkout_step",
  "payment_method",
  "whatsapp",
  "purchase",
] as const

export type ActionName = (typeof ACTIONS)[number]

export type VisitAction = {
  /** Seconds since the visit began. */
  at: number
  action: ActionName
  /** The page it happened on. */
  page?: string
  /** Handle of the product it was about. */
  product?: string
  size?: string
  quantity?: number
  /** What was searched, filtered, chosen or tapped. */
  detail?: string
  /** How many products a search found. */
  results?: number
  /** The size they tapped had no units left. */
  sold_out?: true
}

export type Visit = {
  /** The same visit always gets the same id, so saving it twice is harmless. */
  id: string
  session_id: string
  visitor_id: string
  /** Store-local day it began on. */
  day: string
  started_at: Date
  last_seen_at: Date
  source: string
  medium: string | null
  campaign: string | null
  content: string | null
  device: string
  country: string | null
  city: string | null
  landing: string
  last_page: string
  pages: number
  new_visitor: boolean
  logged_in: boolean
  viewed_product: boolean
  added_to_cart: boolean
  reached_checkout: boolean
  contacted_whatsapp: boolean
  purchased: boolean
  cart_id: string | null
  order_id: string | null
  actions: VisitAction[]
}

const ACTION_OF: Partial<Record<EventType, ActionName>> = {
  pageview: "view",
  select_size: "select_size",
  add_to_cart: "add_to_cart",
  remove_from_cart: "remove_from_cart",
  search: "search",
  filter: "filter",
  checkout_step: "checkout_step",
  payment_method: "payment_method",
  whatsapp: "whatsapp",
  purchase: "purchase",
}

/** The product an event is about: the one it names, or the page's own. */
export const productOf = (event: {
  product?: string | null
  page: NormalizedPage
}): string | null => event.product ?? event.page.handle

/** The same for a step that was saved: a page view keeps only its path. */
export const productOfStep = ({
  product,
  page = "",
}: Pick<VisitAction, "product" | "page">): string | null => product ?? handleOf(page)

const actionFor = (event: TrafficEvent, startedAt: number, now: number): VisitAction | null => {
  const action = ACTION_OF[event.type]
  if (!action) {
    return null
  }
  const about = event.type === "pageview" ? null : productOf(event)

  return {
    at: Math.max(0, Math.round((now - startedAt) / 1000)),
    action,
    page: event.page.path,
    ...(about ? { product: about } : {}),
    ...(event.size ? { size: event.size } : {}),
    ...(event.quantity != null ? { quantity: event.quantity } : {}),
    ...(event.detail ? { detail: event.detail } : {}),
    ...(event.results != null ? { results: event.results } : {}),
    ...(event.soldOut ? { sold_out: true as const } : {}),
  }
}

/** What a visit can have got to; each is a column of its own once saved. */
export const REACHED = [
  "viewed_product",
  "added_to_cart",
  "reached_checkout",
  "contacted_whatsapp",
  "purchased",
] as const

export type Reached = (typeof REACHED)[number]

/**
 * Queues on `batch` what this event adds to its visit's record. `startedAt`
 * is null for a visit there is no record of yet, which opens one. `reached`
 * is what this event says the visit got to, if anything.
 */
export const noteVisit = (
  batch: TrafficBatch,
  event: TrafficEvent,
  startedAt: number | null,
  reached: Reached[],
  now: number
): void => {
  const sid = event.sessionId
  const key = visitKey(sid)

  if (startedAt === null) {
    // Entries whose record has expired: only there if the job stopped.
    batch.zremrangebyscore(VISITS_KEY, now - VISIT_TTL_SECONDS * 1000)

    const opening: Record<string, string> = {
      start: String(now),
      vid: event.visitorId,
      source: event.source,
      medium: event.medium ?? "",
      campaign: event.campaign ?? "",
      content: event.content ?? "",
      landing: event.page.path,
      new: event.newVisitor ? "1" : "0",
    }
    // One by one and only if unset: two beacons can open a visit at once.
    for (const [field, value] of Object.entries(opening)) {
      batch.hsetnx(key, field, value)
    }
  }

  batch.zadd(VISITS_KEY, now, sid)

  const action = actionFor(event, startedAt ?? now, now)
  if (startedAt !== null && !action) {
    // A ping: it only says that they are still there.
    return
  }

  batch.hset(key, {
    last: event.page.path,
    device: event.device,
    country: event.country ?? "",
    city: event.city ?? "",
    auth: event.loggedIn ? "1" : "0",
    ...(event.cartId ? { cart: event.cartId } : {}),
    ...(event.orderId ? { order: event.orderId } : {}),
    ...Object.fromEntries(reached.map((name) => [name, "1"])),
  })
  if (event.type === "pageview") {
    batch.hincrby(key, "pages", 1)
  }
  batch.expire(key, VISIT_TTL_SECONDS)

  if (action) {
    batch
      .rpushcap(actionsKey(sid), JSON.stringify(action), MAX_ACTIONS)
      .expire(actionsKey(sid), VISIT_TTL_SECONDS)
  }
}

/** Queues the question of when a visit began; `toStart` reads the answer. */
export const askForStart = (batch: TrafficBatch, sid: string): TrafficBatch =>
  batch.hget(visitKey(sid), "start")

/** When a visit began, or null if there is no record of it. */
export const toStart = (reply: unknown): number | null => {
  const start = Number(reply ?? NaN)
  return Number.isFinite(start) && start > 0 ? start : null
}

/** Queues two replies: what is known of a visit, and what they did. */
export const askForVisit = (batch: TrafficBatch, sid: string): TrafficBatch =>
  batch.hgetall(visitKey(sid)).lrange(actionsKey(sid))

export const forgetVisit = (batch: TrafficBatch, sid: string): TrafficBatch =>
  batch.zrem(VISITS_KEY, sid).del([visitKey(sid), actionsKey(sid)])

const parseAction = (raw: string): VisitAction | null => {
  try {
    const action = JSON.parse(raw)
    return action && typeof action.action === "string" ? action : null
  } catch {
    return null
  }
}

/** The record of a visit out of what Redis has of it; null if it has expired. */
export const toVisit = (
  sid: string,
  lastSeenAt: number,
  hash: Record<string, string>,
  actions: string[]
): Visit | null => {
  const start = toStart(hash.start)
  if (start === null) {
    return null
  }
  const reached = (name: Reached) => hash[name] === "1"

  return {
    id: `visit_${start.toString(36)}_${sid}`,
    session_id: sid,
    visitor_id: hash.vid ?? "",
    day: dayKey(start),
    started_at: new Date(start),
    last_seen_at: new Date(Math.max(start, lastSeenAt)),
    source: hash.source || "directo",
    medium: hash.medium || null,
    campaign: hash.campaign || null,
    content: hash.content || null,
    device: hash.device || "desktop",
    country: hash.country || null,
    city: hash.city || null,
    landing: hash.landing || "/",
    last_page: hash.last || hash.landing || "/",
    pages: Number(hash.pages ?? 0),
    new_visitor: hash.new === "1",
    logged_in: hash.auth === "1",
    viewed_product: reached("viewed_product"),
    added_to_cart: reached("added_to_cart"),
    reached_checkout: reached("reached_checkout"),
    contacted_whatsapp: reached("contacted_whatsapp"),
    purchased: reached("purchased"),
    cart_id: hash.cart || null,
    order_id: hash.order || null,
    actions: actions.map(parseAction).filter((a): a is VisitAction => a !== null),
  }
}
