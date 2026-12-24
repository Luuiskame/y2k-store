import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ProductCard, productsByHandle } from "../../../../lib/analytics/products"
import {
  InvalidRangeError,
  describeRange,
  resolveRange,
} from "../../../../lib/analytics/time"
import { productOfStep } from "../../../../lib/analytics/visits"
import { money } from "../../../../lib/compact"
import { OPEN_CART_DAYS } from "../../../../lib/store-data/carts"
import { readDataset } from "../../../../lib/store-data/datasets"
import { sourceFor } from "../../../../lib/store-data/source"
import { readJourneys } from "../../../../lib/store-data/visits"
import { AnalyticsRangeQuery } from "../validators"

const JOURNEYS = 12
const LATEST_CARTS = 5

/**
 * What takes visits, carts and orders together to know: which source sells
 * and not only visits, the carts nobody finished, and what the latest
 * interested visitors did step by step.
 *
 * Apart from the sales and traffic reports, and each part apart from the
 * others: one that cannot be read comes back null and the rest still shows.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  let range: ReturnType<typeof resolveRange>
  try {
    range = resolveRange(req.validatedQuery as AnalyticsRangeQuery)
  } catch (error) {
    if (error instanceof InvalidRangeError) {
      return res.status(400).json({ message: error.message })
    }
    throw error
  }

  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const source = sourceFor(req.scope, range)

  const orNull = <T>(what: string, answer: Promise<T>): Promise<T | null> =>
    answer.catch((error: Error) => {
      logger.warn(`[analytics] ${what} not read: ${error.message}`)
      return null
    })

  const [currency, sources, carts, journeys] = await Promise.all([
    source.currency(),
    orNull(
      "sales by source",
      readDataset(source, "sources", { limit: 0, offset: 0, customers: false }).then(
        ({ records }) => records
      )
    ),
    orNull("open carts", source.carts()),
    orNull("journeys", readJourneys(req.scope, range.current, JOURNEYS)),
  ])

  // An order was registered from the others: those did sell.
  const open = carts?.filter((cart) => cart.registered_order === null) ?? null

  const handles = (journeys ?? []).flatMap(({ actions }) =>
    actions.flatMap((action) => productOfStep(action) ?? [])
  )
  const products =
    (await orNull(
      "product names",
      productsByHandle(req.scope.resolve(ContainerRegistrationKeys.QUERY), handles)
    )) ?? new Map<string, ProductCard>()

  res.json({
    range: describeRange(range),
    currency,
    sources,
    carts: open && {
      days: OPEN_CART_DAYS,
      count: open.length,
      units: open.reduce((total, cart) => total + cart.units, 0),
      total: money(open.reduce((total, cart) => total + cart.total, 0)),
      with_phone: open.filter((cart) => cart.customer_phone !== "").length,
      latest: open.slice(0, LATEST_CARTS),
    },
    journeys:
      journeys &&
      journeys.map(({ session_id: _, visitor_id: __, ...visit }) => ({
        ...visit,
        actions: visit.actions.map((action) => ({
          ...action,
          product_title: products.get(productOfStep(action) ?? "")?.title ?? null,
        })),
      })),
  })
}
