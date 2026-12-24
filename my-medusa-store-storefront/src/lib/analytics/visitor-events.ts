/**
 * Visitor beacons for the admin dashboard: who is on the store, what they look
 * at, and what they do on the way to an order.
 *
 * The browser only sends what it alone knows: two random ids, the page, where
 * the visit came from, and what was just done. `/api/analytics` adds the rest
 * (device, city, the cart) and forwards it to the backend. No IP address,
 * name, phone or email is sent or stored; the backend drops a search that
 * looks like one.
 *
 * Ids live in localStorage: `vid` for the browser, `sid` for the visit, which
 * ends after 30 minutes without activity, as in Shopify and Google Analytics.
 */

export type VisitorEventType =
  | "pageview"
  | "ping"
  | "leave"
  | "add_to_cart"
  | "whatsapp"
  | "purchase"
  | "select_size"
  | "remove_from_cart"
  | "search"
  | "filter"
  | "checkout_step"
  | "payment_method"

/** What an event was about, for the ones that are about something. */
export type VisitorEventDetails = {
  /** Handle of the product. */
  product?: string
  size?: string
  qty?: number
  /** What was searched, filtered, chosen or tapped. */
  detail?: string
  /** How many products a search found. */
  results?: number
  /** The size that was tapped is sold out. */
  out?: boolean
  order?: string
}

const ENDPOINT = "/api/analytics"
const STATE_KEY = "y2k_visit"
const OPT_OUT_KEY = "y2k_notrack"
const SESSION_IDLE_MS = 30 * 60 * 1000

/** Click-id and share parameters, reported by name only, never by value. */
const CLICK_IDS = ["gclid", "ttclid", "fbclid", "igsh", "mibextid"] as const

/**
 * Somebody trying sizes and filters taps a lot. Every beacon is a request that
 * counts towards the limit the backend puts on each visitor, which is there
 * for the shop itself, so these stop well before it.
 */
const MAX_TAPS_PER_MINUTE = 20

const TAPS: VisitorEventType[] = ["select_size", "filter", "search"]

type VisitState = { vid: string; sid: string; last: number }

/** Used when localStorage is unavailable, so ids at least hold for the page. */
let memoryState: VisitState | null = null

/** The referrer only means something on the first page of a page load. */
let firstPageview = true

/** The last thing done, to tell it from the same thing done again. */
let lastDone = ""

let taps: number[] = []

/** The same size tapped twice, or more taps than are worth counting. */
const isNoise = (type: VisitorEventType, details: VisitorEventDetails, now: number) => {
  const done = JSON.stringify([type, details])
  if (done === lastDone) {
    return true
  }
  lastDone = done

  if (!TAPS.includes(type)) {
    return false
  }
  taps = taps.filter((at) => now - at < 60_000)
  if (taps.length >= MAX_TAPS_PER_MINUTE) {
    return true
  }
  taps.push(now)
  return false
}

const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("")

const readState = (): VisitState | null => {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    return raw ? (JSON.parse(raw) as VisitState) : memoryState
  } catch {
    return memoryState
  }
}

const writeState = (state: VisitState) => {
  memoryState = state
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    // Private mode or storage full: the in-memory copy carries the page.
  }
}

/**
 * `?notrack=1` once in a browser stops it being counted; `?notrack=0` undoes
 * it. For the owner, who places orders through the shop and would otherwise
 * count as a visitor every time.
 */
export const applyOptOutFromUrl = () => {
  const value = new URLSearchParams(window.location.search).get("notrack")
  try {
    if (value === "1") {
      localStorage.setItem(OPT_OUT_KEY, "1")
    } else if (value === "0") {
      localStorage.removeItem(OPT_OUT_KEY)
    }
  } catch {
    // Without storage the choice cannot stick; nothing else to do.
  }
}

const optedOut = () => {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === "1"
  } catch {
    return false
  }
}

const send = (body: Record<string, unknown>) => {
  const json = JSON.stringify(body)
  try {
    // A beacon survives the page closing, which "leave" depends on.
    if (
      navigator.sendBeacon?.(ENDPOINT, new Blob([json], { type: "application/json" }))
    ) {
      return
    }
  } catch {
    // Fall through to fetch.
  }
  fetch(ENDPOINT, {
    method: "POST",
    body: json,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => {})
}

/** Repeating these is news: each page seen, each unit added, each chat opened. */
const ALWAYS: VisitorEventType[] = [
  "pageview",
  "ping",
  "leave",
  "add_to_cart",
  "remove_from_cart",
  "whatsapp",
  "purchase",
]

export const trackVisitorEvent = (
  type: VisitorEventType,
  details: VisitorEventDetails = {}
) => {
  if (typeof window === "undefined" || navigator.webdriver || optedOut()) {
    return
  }

  const now = Date.now()
  if (!ALWAYS.includes(type) && isNoise(type, details, now)) {
    return
  }
  const state = readState()

  if (type === "leave") {
    // Nothing to leave without a visit, and leaving must not start one.
    if (state?.sid) {
      send({ type, vid: state.vid, sid: state.sid, path: window.location.pathname })
    }
    return
  }

  const newVisitor = !state?.vid
  const newSession = !state?.sid || now - state.last > SESSION_IDLE_MS
  const vid = state?.vid ?? randomId()
  const sid = newSession ? randomId() : state!.sid
  writeState({ vid, sid, last: now })

  const body: Record<string, unknown> = {
    type,
    vid,
    sid,
    path: window.location.pathname,
    ...details,
  }

  if (type === "pageview") {
    if (newSession && firstPageview) {
      const params = new URLSearchParams(window.location.search)
      const tag = (name: string) => params.get(name)?.slice(0, 200) || undefined
      body.ref = document.referrer || undefined
      body.utm = params.get("utm_source")?.slice(0, 64) || undefined
      body.medium = tag("utm_medium")
      body.campaign = tag("utm_campaign")
      body.content = tag("utm_content")
      body.clid = CLICK_IDS.find((name) => params.has(name))
    }
    if (newVisitor) {
      body.nv = true
    }
    firstPageview = false
  }

  send(body)
}
