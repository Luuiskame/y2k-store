import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { STORE_TIME_ZONE } from "../analytics/time"
import { num } from "../compact"

export type Kept = { count: number; from: string | null; to: string | null }

export type SavedStatus = {
  /** What the nightly copy has put in Postgres so far. */
  days: Kept
  visits: Kept
  inventory: Kept
  /** The first day there is anything of, orders included. */
  since: string | null
}

const STATUS_SQL = `
select 'days' as what, min(day) as first, max(day) as last, count(*) as count
from stats_day where deleted_at is null
union all
select 'visits', min(day), max(day), count(*)
from stats_visit where deleted_at is null
union all
select 'inventory', min(day), max(day), count(*)
from stats_inventory_day where deleted_at is null
union all
select 'orders',
  to_char(min(created_at) at time zone ?, 'YYYY-MM-DD'),
  to_char(max(created_at) at time zone ?, 'YYYY-MM-DD'),
  count(*)
from "order" where deleted_at is null and is_draft_order = false
`

export const readSavedStatus = async (
  container: MedusaContainer
): Promise<SavedStatus> => {
  const { rows } = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw(STATUS_SQL, [STORE_TIME_ZONE, STORE_TIME_ZONE])

  const kept = (what: string): Kept => {
    const row = rows.find((candidate: { what: string }) => candidate.what === what)
    return { count: num(row?.count), from: row?.first ?? null, to: row?.last ?? null }
  }
  const days = kept("days")
  const [since] = [days.from, kept("orders").from]
    .filter((day): day is string => day !== null)
    .sort()

  return {
    days,
    visits: kept("visits"),
    inventory: kept("inventory"),
    since: since ?? null,
  }
}
