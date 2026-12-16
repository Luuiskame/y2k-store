/**
 * Tells the storefront that its copy of the catalog is out of date.
 *
 * The storefront keeps products for 10 minutes (its `lib/cache-policy.ts`).
 * That is fine for a description and wrong for "Última pieza · talla M",
 * which has to stop being said when somebody buys it. Its
 * `POST /api/revalidate` drops the copy at once; this calls it.
 *
 * Config (env), on the server AND the worker, since subscribers run in the
 * worker:
 *   STOREFRONT_URL     - where the storefront lives
 *   REVALIDATE_SECRET  - the same value the storefront has on Vercel
 * Without either of them nothing is sent, and a change shows when the 10
 * minutes are up, as before.
 *
 * That copy is also what keeps a flood of visits away from this backend, so
 * it must not be dropped at will: however many changes there are, the calls
 * stay at least MIN_GAP_MS apart. No change is lost to that, only grouped:
 * one that arrives in between goes out with the next call.
 */

/** Lets a burst (a sale touches several records) end before telling. */
export const SETTLE_MS = 3_000

export const MIN_GAP_MS = 30_000

const TIMEOUT_MS = 15_000

type Logger = { info: (message: string) => void; warn: (message: string) => void }

export const isStorefrontRefreshConfigured = (): boolean =>
  !!process.env.STOREFRONT_URL && !!process.env.REVALIDATE_SECRET

let pending: NodeJS.Timeout | null = null
let lastSentAt = -Infinity

const send = async (logger: Logger): Promise<void> => {
  const url = `${process.env.STOREFRONT_URL!.replace(/\/+$/, "")}/api/revalidate`

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "x-revalidate-secret": process.env.REVALIDATE_SECRET! },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (response.ok) {
      logger.info("storefront-refresh: the storefront dropped its copy of the catalog")
    } else {
      // 401: the two secrets differ. 404: the storefront has none.
      logger.warn(`storefront-refresh: the storefront answered ${response.status}`)
    }
  } catch (error) {
    logger.warn(`storefront-refresh: could not reach the storefront: ${error}`)
  }
}

/** Call it after any change a shopper would see. Returns at once. */
export const scheduleStorefrontRefresh = (logger: Logger): void => {
  // One already on its way will carry this change too.
  if (pending || !isStorefrontRefreshConfigured()) {
    return
  }

  const wait = Math.max(SETTLE_MS, lastSentAt + MIN_GAP_MS - Date.now())

  pending = setTimeout(() => {
    pending = null
    lastSentAt = Date.now()
    void send(logger)
  }, wait)

  // Not a reason to keep a process alive that is shutting down.
  pending.unref()
}
