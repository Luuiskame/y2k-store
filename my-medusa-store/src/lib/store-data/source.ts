import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { pendingWork, reportingCurrency, salesReport } from "../analytics/sales"
import { ResolvedRange, bucketsFor, currentBucket } from "../analytics/time"
import { sharedTraffic } from "../analytics/traffic"
import { STORE_STATS_MODULE } from "../../modules/store-stats"
import type StoreStatsModuleService from "../../modules/store-stats/service"
import { readOpenCarts } from "./carts"
import { readCatalog } from "./catalog"
import { readOrders } from "./orders"
import { readVisits, traceOrders } from "./visits"

/** The first caller reads it and the rest get the same answer. */
const once = <T>(read: () => Promise<T>): (() => Promise<T>) => {
  let answer: Promise<T> | null = null
  return () => (answer ??= read())
}

/**
 * Everything the datasets are made of, for one period and one request. A
 * workbook has a dozen sheets out of the same orders, catalog and visits:
 * each of those is read the first time a sheet asks for it, and only then.
 */
export const sourceFor = (container: MedusaContainer, range: ResolvedRange) => {
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const { store } = sharedTraffic()

  const currency = once(() => reportingCurrency(pg))
  const orders = once(() => readOrders(pg, range.current))

  return {
    range,
    currency,
    orders,
    traces: once(async () => traceOrders(container, await orders())),
    sales: once(async () =>
      salesReport(pg, {
        current: range.current,
        previous: range.previous,
        granularity: range.granularity,
        currentBuckets: bucketsFor(range.current, range.granularity),
        previousBuckets: bucketsFor(range.previous, range.granularity),
        lastBucket: currentBucket(range),
        currency: await currency(),
      })
    ),
    pending: once(async () => pendingWork(pg, await currency())),
    traffic: once(() =>
      store.report(range.current, range.previous, range.granularity)
    ),
    daily: once(() => store.daily(range.current.days)),
    catalog: once(() => readCatalog(container)),
    carts: once(() => readOpenCarts(container)),
    stock: once(() =>
      container
        .resolve<StoreStatsModuleService>(STORE_STATS_MODULE)
        .listStatsInventoryDays(
          { day: { $gte: range.current.from, $lte: range.current.to } },
          { select: ["id", "day", "totals"], order: { day: "ASC" }, take: 1000 }
        )
    ),
    visits: (page: { limit: number; offset: number }) =>
      readVisits(container, range.current, page),
  }
}

export type Source = ReturnType<typeof sourceFor>
