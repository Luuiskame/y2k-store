import type { ICacheService } from "@medusajs/framework/types"
import { createHash, randomBytes } from "crypto"

import type StoreStatsModuleService from "../../modules/store-stats/service"
import { LAST_USE_DAYS } from "./limits"

/**
 * Keys to read the store's data from outside (`/data`), made and revoked in
 * Ajustes → Acceso a los datos. They can only read. A key is 256 random bits,
 * so a plain hash of it is enough to keep: there is no guessing it.
 */

const PREFIX = "y2k_"

const KEY = /^y2k_[A-Za-z0-9_-]{43}$/

export const hashOf = (key: string): string =>
  createHash("sha256").update(key).digest("hex")

export const newKey = (): { key: string; hash: string; hint: string } => {
  const key = PREFIX + randomBytes(32).toString("base64url")
  return { key, hash: hashOf(key), hint: `${key.slice(0, 8)}…${key.slice(-4)}` }
}

/** The key in `Authorization: Bearer y2k_…`, if there is anything like one. */
export const keyFrom = (header: unknown): string | null => {
  const [, key] = typeof header === "string" ? /^Bearer\s+(\S+)$/i.exec(header) ?? [] : []
  return key && KEY.test(key) ? key : null
}

export type DataKey = { id: string; customers: boolean }

/**
 * The keys in force, all of them, read at most once a minute: a stranger
 * trying keys costs a lookup in memory and not a query each.
 */
const TTL_MS = 60_000
export const MAX_KEYS = 100

let known: { byHash: Map<string, DataKey>; readAt: number } | null = null

export const findKey = async (
  stats: StoreStatsModuleService,
  key: string,
  now: number = Date.now()
): Promise<DataKey | null> => {
  if (!known || now - known.readAt > TTL_MS) {
    const rows = await stats.listStatsKeys(
      {},
      { select: ["id", "hash", "customers"], take: MAX_KEYS }
    )
    known = {
      byHash: new Map(
        rows.map(({ id, hash, customers }) => [hash, { id, customers }])
      ),
      readAt: now,
    }
  }
  return known.byHash.get(hashOf(key)) ?? null
}

/**
 * After making or revoking one, so that it counts right away. Another server
 * process, if there ever is one, takes a minute.
 */
export const forgetKeys = (): void => {
  known = null
}

/* --------------------------------------------------------------- last use */

const useKey = (id: string): string => `data-key:${id}:used`

const notedAt = new Map<string, number>()

/** Noted at most once a minute, and never worth failing a request for. */
export const noteUse = (cache: ICacheService, id: string, now = Date.now()): void => {
  if (now - (notedAt.get(id) ?? 0) < TTL_MS) {
    return
  }
  notedAt.set(id, now)
  cache
    .set(useKey(id), new Date(now).toISOString(), LAST_USE_DAYS * 24 * 60 * 60)
    .catch(() => notedAt.delete(id))
}

export const lastUses = async (
  cache: ICacheService,
  ids: string[]
): Promise<Map<string, string>> => {
  const uses = new Map<string, string>()
  await Promise.all(
    ids.map(async (id) => {
      const used = await cache.get<string>(useKey(id)).catch(() => null)
      if (used) {
        uses.set(id, used)
      }
    })
  )
  return uses
}
