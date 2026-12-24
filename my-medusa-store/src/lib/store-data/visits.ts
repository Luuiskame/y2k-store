import type { MedusaContainer } from "@medusajs/framework/types"

import {
  OrderTrace,
  TRACE_DAYS,
  leadsTo,
  traceOrder,
} from "../analytics/attribution"
import { sharedTraffic } from "../analytics/traffic"
import type { Visit } from "../analytics/visits"
import { STORE_STATS_MODULE } from "../../modules/store-stats"
import type StoreStatsModuleService from "../../modules/store-stats/service"
import type { OrderRecord } from "./orders"

/**
 * Visits one by one. The finished ones are in Postgres since last night; the
 * ones of today are still in Redis. Whoever reads them should not have to
 * know, so everything here answers with both.
 */

type Days = { from: string; to: string }

const statsOf = (container: MedusaContainer): StoreStatsModuleService =>
  container.resolve(STORE_STATS_MODULE)

/** What is still in Redis, newest first. */
const waiting = async (): Promise<Visit[]> =>
  (await sharedTraffic().store.waitingVisits()).reverse()

const toVisit = (row: any): Visit => ({
  id: row.id,
  session_id: row.session_id,
  visitor_id: row.visitor_id,
  day: row.day,
  started_at: new Date(row.started_at),
  last_seen_at: new Date(row.last_seen_at),
  source: row.source,
  medium: row.medium,
  campaign: row.campaign,
  content: row.content,
  device: row.device,
  country: row.country,
  city: row.city,
  landing: row.landing,
  last_page: row.last_page,
  pages: row.pages,
  new_visitor: row.new_visitor,
  logged_in: row.logged_in,
  viewed_product: row.viewed_product,
  added_to_cart: row.added_to_cart,
  reached_checkout: row.reached_checkout,
  contacted_whatsapp: row.contacted_whatsapp,
  purchased: row.purchased,
  cart_id: row.cart_id,
  order_id: row.order_id,
  actions: row.actions ?? [],
})

/**
 * The visits of some days, newest first. `total` is how many there are in
 * all; the ones still in Redis go before the saved ones, which are older.
 */
export const readVisits = async (
  container: MedusaContainer,
  { from, to }: Days,
  { limit, offset }: { limit: number; offset: number }
): Promise<{ visits: Visit[]; total: number }> => {
  const recent = (await waiting()).filter(({ day }) => day >= from && day <= to)
  const page = recent.slice(offset, offset + limit)

  const [rows, saved] = await statsOf(container).listAndCountStatsVisits(
    {
      day: { $gte: from, $lte: to },
      // Saved a moment ago and not let go of yet.
      ...(recent.length > 0 ? { id: { $nin: recent.map(({ id }) => id) } } : {}),
    },
    {
      order: { started_at: "DESC" },
      skip: Math.max(0, offset - recent.length),
      take: Math.max(1, limit - page.length),
    }
  )

  return {
    visits: [...page, ...(page.length < limit ? rows.map(toVisit) : [])],
    total: recent.length + saved,
  }
}

/** The latest visits that went beyond looking, whatever day they were. */
export const readJourneys = async (
  container: MedusaContainer,
  { from, to }: Days,
  limit: number
): Promise<Visit[]> => {
  const wanted = (visit: Visit) =>
    visit.added_to_cart ||
    visit.reached_checkout ||
    visit.contacted_whatsapp ||
    visit.purchased

  const recent = (await waiting()).filter(
    (visit) => visit.day >= from && visit.day <= to && wanted(visit)
  )
  if (recent.length >= limit) {
    return recent.slice(0, limit)
  }
  const rows = await statsOf(container).listStatsVisits(
    {
      day: { $gte: from, $lte: to },
      $or: [
        { added_to_cart: true },
        { reached_checkout: true },
        { contacted_whatsapp: true },
        { purchased: true },
      ],
    } as any,
    { order: { started_at: "DESC" }, take: limit }
  )
  const seen = new Set(recent.map(({ id }) => id))
  return [...recent, ...rows.map(toVisit).filter(({ id }) => !seen.has(id))].slice(
    0,
    limit
  )
}

/** More than a month of everybody's visits; a query needs an end. */
const MAX_TRACED = 5000

const TRACED = [
  "id",
  "visitor_id",
  "source",
  "medium",
  "campaign",
  "started_at",
  "cart_id",
  "order_id",
]

/** What brought each order; the ones no visit can be tied to are not here. */
export const traceOrders = async (
  container: MedusaContainer,
  orders: OrderRecord[]
): Promise<Map<string, OrderTrace>> => {
  const traces = new Map<string, OrderTrace>()
  if (orders.length === 0) {
    return traces
  }
  const stats = statsOf(container)
  const recent = await waiting()

  // First the visits that filled those carts, then every earlier one by the
  // same people.
  const buying = await stats.listStatsVisits(
    {
      $or: [
        { order_id: orders.map(({ id }) => id) },
        { cart_id: orders.flatMap(({ cart_ids }) => cart_ids) },
      ],
    } as any,
    { select: TRACED, take: MAX_TRACED }
  )
  const people = new Set(
    [
      ...buying,
      ...recent.filter((visit) => orders.some((order) => leadsTo(order, visit))),
    ].map(({ visitor_id }) => visitor_id)
  )
  if (people.size === 0) {
    return traces
  }
  const first = Math.min(...orders.map(({ created_at }) => created_at.getTime()))
  const theirs = await stats.listStatsVisits(
    {
      visitor_id: [...people],
      started_at: { $gte: new Date(first - TRACE_DAYS * 24 * 60 * 60 * 1000) },
    },
    { select: TRACED, take: MAX_TRACED, order: { started_at: "DESC" } }
  )

  const visits = [
    ...new Map(
      [...theirs, ...recent].map((visit) => [
        visit.id,
        { ...visit, started_at: new Date(visit.started_at) },
      ])
    ).values(),
  ]
  for (const order of orders) {
    const trace = traceOrder(order, visits)
    if (trace) {
      traces.set(order.id, trace)
    }
  }
  return traces
}
