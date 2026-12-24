import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"

import { addDays, dayKey, listDays } from "../../lib/analytics/time"
import { DaySnapshot, HISTORY_DAYS, sharedTraffic } from "../../lib/analytics/traffic"
import { totalsOf } from "../../lib/inventory-value"
import { readCatalog } from "../../lib/store-data/catalog"
import { STORE_STATS_MODULE } from "../../modules/store-stats"
import type StoreStatsModuleService from "../../modules/store-stats/service"

/**
 * Copying what Redis counted into Postgres, once a night.
 *
 * None of these steps undoes itself: what a step saved is right whether or
 * not the next one worked. And none of them throws, for the same reason: a
 * catalog that cannot be read must not leave the visits unsaved. Each says
 * whether it failed, and what it did not save is still in Redis for the next
 * night.
 */

const statsOf = (container: MedusaContainer): StoreStatsModuleService =>
  container.resolve(STORE_STATS_MODULE)

const attempt = async <T extends object>(
  container: MedusaContainer,
  what: string,
  nothing: T,
  work: () => Promise<T>
): Promise<StepResponse<T & { failed: boolean }>> => {
  try {
    return new StepResponse({ ...(await work()), failed: false })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[store-stats] ${what} not saved: ${(error as Error).message}`)
    return new StepResponse({ ...nothing, failed: true })
  }
}

/** Finished days read or written at a time: a busy one is a few kilobytes. */
const DAYS_AT_A_TIME = 50

const chunksOf = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  )

/**
 * The finished days, both ways: into Postgres the ones it does not have, and
 * back into Redis the ones it lost, or let go of after two years. Today is
 * still being counted and waits for tomorrow.
 */
export const saveDaysStep = createStep(
  "save-finished-days",
  async (_: void, { container }) =>
    attempt(container, "days", { saved: 0, restored: 0 }, async () => {
      const stats = statsOf(container)
      const { store } = sharedTraffic()
      const today = dayKey(Date.now())
      const days = listDays(addDays(today, -HISTORY_DAYS), addDays(today, -1))

      const [rows, kept] = await Promise.all([
        stats.listStatsDays(
          { day: { $gte: days[0] } },
          { select: ["id", "day"], take: days.length }
        ),
        store.daysKept(days),
      ])
      const saved = new Set(rows.map(({ day }) => day))

      const missing = kept.filter((day) => !saved.has(day))
      for (const chunk of chunksOf(missing, DAYS_AT_A_TIME)) {
        await stats.createStatsDays((await store.readDays(chunk)) as any)
      }

      const lost = [...saved].filter((day) => day < today && !kept.includes(day))
      for (const chunk of chunksOf(lost, DAYS_AT_A_TIME)) {
        const copies = await stats.listStatsDays({ day: chunk }, { take: chunk.length })
        await store.restoreDays(copies as unknown as DaySnapshot[])
      }

      return { saved: missing.length, restored: lost.length }
    })
)

/**
 * A visit is over once nothing has been heard of it for this long: a little
 * more than what a session lasts on the storefront.
 */
const VISIT_OVER_MS = 35 * 60_000

const VISITS_AT_A_TIME = 250

/** Far more than there is room for in Redis; a loop needs an end. */
const MAX_ROUNDS = 100

/** The visits that are over, moved: once they are in Postgres, Redis lets go. */
export const saveVisitsStep = createStep(
  "save-finished-visits",
  async (_: void, { container }) =>
    attempt(container, "visits", { saved: 0 }, async () => {
      const stats = statsOf(container)
      const { store } = sharedTraffic()
      let saved = 0

      for (let round = 0; round < MAX_ROUNDS; round++) {
        const visits = await store.waitingVisits({
          idleFor: VISIT_OVER_MS,
          limit: VISITS_AT_A_TIME,
        })
        if (visits.length === 0) {
          break
        }
        // One is already there if last night stopped halfway, or if this same
        // visit went on afterwards.
        const rows = await stats.listStatsVisits(
          { id: visits.map(({ id }) => id) },
          { select: ["id"], take: visits.length }
        )
        const known = new Set(rows.map(({ id }) => id))
        const fresh = visits.filter(({ id }) => !known.has(id))
        const again = visits.filter(({ id }) => known.has(id))
        if (fresh.length > 0) {
          await stats.createStatsVisits(fresh as any)
        }
        if (again.length > 0) {
          await stats.updateStatsVisits(again as any)
        }
        await store.forgetVisits(visits.map(({ session_id }) => session_id))
        saved += visits.length
      }
      return { saved }
    })
)

/**
 * What is in stock tonight, once a day: the first time wins, so that every
 * day is taken at the same hour and one can be compared with another.
 */
export const saveInventoryStep = createStep(
  "save-inventory-of-the-day",
  async (_: void, { container }) =>
    attempt(container, "inventory", { saved: 0 }, async () => {
      const stats = statsOf(container)
      const day = dayKey(Date.now())
      const taken = await stats.listStatsInventoryDays(
        { day },
        { select: ["id"], take: 1 }
      )
      if (taken.length > 0) {
        return { saved: 0 }
      }

      const { products } = await readCatalog(container)
      await stats.createStatsInventoryDays({
        day,
        totals: totalsOf(products) as any,
        units: Object.fromEntries(
          products.flatMap(({ variants }) =>
            variants
              .filter(({ available }) => available !== null)
              .map(({ id, available }) => [id, available])
          )
        ),
      })
      return { saved: 1 }
    })
)

type NewDataKey = { name: string; hash: string; hint: string; customers: boolean }

export const createDataKeyStep = createStep(
  "create-data-key",
  async (input: NewDataKey, { container }) => {
    const key = await statsOf(container).createStatsKeys(input)
    return new StepResponse({ id: key.id }, key.id)
  },
  async (id, { container }) => {
    if (id) {
      await statsOf(container).deleteStatsKeys(id)
    }
  }
)

/** Its row stays, marked as deleted: who had access, and until when. */
export const revokeDataKeyStep = createStep(
  "revoke-data-key",
  async ({ id }: { id: string }, { container }) => {
    const stats = statsOf(container)
    // Says so itself when there is no such key.
    await stats.retrieveStatsKey(id, { select: ["id"] })
    await stats.softDeleteStatsKeys([id])
    return new StepResponse({ id }, id)
  },
  async (id, { container }) => {
    if (id) {
      await statsOf(container).restoreStatsKeys([id])
    }
  }
)
