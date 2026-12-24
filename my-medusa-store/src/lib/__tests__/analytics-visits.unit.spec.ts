import { normalizePage } from "../analytics/classify"
import { memoryTrafficClient } from "../analytics/redis-client"
import { resolveRange } from "../analytics/time"
import { OVERFLOW_FIELD, TrafficEvent, createTrafficStore } from "../analytics/traffic"
import { MAX_ACTIONS } from "../analytics/visits"

/** Store-local wall-clock time in Tegucigalpa (UTC-6). */
const local = (day: string, hour: number, minute = 0) => {
  const [y, m, d] = day.split("-").map(Number)
  return Date.UTC(y, m - 1, d, hour + 6, minute)
}

const CART = "cart_01KDPQ6Y8WQ2M4N7R9T1V3X5Z7"
const ORDER = "order_01KDPQ6Y8WQ2M4N7R9T1V3X5Z8"
const IDLE = 35 * 60_000

const setup = (start: number, options: { maxWaitingVisits?: number } = {}) => {
  let now = start
  const store = createTrafficStore(memoryTrafficClient(() => now), options)
  return {
    store,
    at: (time: number) => {
      now = time
    },
  }
}

const event = (overrides: Partial<TrafficEvent> & { path?: string } = {}): TrafficEvent => {
  const { path = "/hn", ...rest } = overrides
  return {
    type: "pageview",
    visitorId: "visitor-aaaa",
    sessionId: "session-aaaa",
    page: normalizePage(path),
    device: "mobile",
    source: "directo",
    country: "HN",
    city: "Tegucigalpa",
    newVisitor: false,
    hasCart: false,
    loggedIn: false,
    ...rest,
  }
}

const morning = local("2026-12-23", 10)

describe("the record of a visit", () => {
  it("tells the visit in order, with where it came from and where it ended", async () => {
    const { store } = setup(morning)
    const product = "/hn/products/hoodie-noche"

    await store.record(
      event({ source: "instagram", medium: "cpc", campaign: "Navidad", newVisitor: true }),
      morning
    )
    await store.record(event({ path: product }), morning + 20_000)
    await store.record(event({ type: "ping", path: product }), morning + 50_000)
    await store.record(
      event({ type: "select_size", path: product, size: "S", soldOut: true }),
      morning + 60_000
    )
    await store.record(
      event({ type: "add_to_cart", path: product, size: "M", quantity: 1, cartId: CART }),
      morning + 75_000
    )
    await store.record(event({ path: "/hn/checkout", cartId: CART }), morning + 90_000)
    await store.record(
      event({ type: "checkout_step", path: "/hn/checkout", detail: "payment" }),
      morning + 150_000
    )
    await store.record(
      event({ type: "purchase", path: `/hn/order/${ORDER}/confirmed`, orderId: ORDER }),
      morning + 200_000
    )

    const [visit, ...others] = await store.waitingVisits({}, morning + 210_000)
    expect(others).toEqual([])
    expect(visit).toMatchObject({
      session_id: "session-aaaa",
      visitor_id: "visitor-aaaa",
      day: "2026-12-23",
      started_at: new Date(morning),
      last_seen_at: new Date(morning + 200_000),
      source: "instagram",
      medium: "cpc",
      campaign: "Navidad",
      content: null,
      landing: "/",
      last_page: "/order/:id/confirmed",
      pages: 3,
      new_visitor: true,
      viewed_product: true,
      added_to_cart: true,
      reached_checkout: true,
      contacted_whatsapp: false,
      purchased: true,
      cart_id: CART,
      order_id: ORDER,
    })
    expect(visit.actions).toEqual([
      { at: 0, action: "view", page: "/" },
      { at: 20, action: "view", page: "/products/hoodie-noche" },
      {
        at: 60,
        action: "select_size",
        page: "/products/hoodie-noche",
        product: "hoodie-noche",
        size: "S",
        sold_out: true,
      },
      {
        at: 75,
        action: "add_to_cart",
        page: "/products/hoodie-noche",
        product: "hoodie-noche",
        size: "M",
        quantity: 1,
      },
      { at: 90, action: "view", page: "/checkout" },
      { at: 150, action: "checkout_step", page: "/checkout", detail: "payment" },
      { at: 200, action: "purchase", page: "/order/:id/confirmed" },
    ])
  })

  it("is finished only once nobody has touched it for a while", async () => {
    const { store } = setup(morning)
    await store.record(event({ sessionId: "session-old1" }), morning)
    await store.record(event({ sessionId: "session-new1" }), morning + 20 * 60_000)

    const at = morning + 40 * 60_000
    const finished = await store.waitingVisits({ idleFor: IDLE }, at)
    expect(finished.map((v) => v.session_id)).toEqual(["session-old1"])
    expect(await store.waitingVisits({}, at)).toHaveLength(2)
  })

  it("is forgotten when told to, and gets another id if they come back", async () => {
    const { store, at } = setup(morning)
    await store.record(event(), morning)
    const [first] = await store.waitingVisits({}, morning)
    await store.forgetVisits([first.session_id])
    expect(await store.waitingVisits({}, morning)).toEqual([])

    const later = morning + 60 * 60_000
    at(later)
    await store.record(event({ path: "/hn/store" }), later)
    const [second] = await store.waitingVisits({}, later)
    expect(second.id).not.toBe(first.id)
    expect(second.landing).toBe("/store")
  })

  it("keeps the same id however many times it is read", async () => {
    const { store } = setup(morning)
    await store.record(event(), morning)
    const [a] = await store.waitingVisits({}, morning)
    await store.record(event({ path: "/hn/store" }), morning + 5_000)
    const [b] = await store.waitingVisits({}, morning + 5_000)
    expect(b.id).toBe(a.id)
  })

  it("notes when they left, without opening a visit for it", async () => {
    const { store } = setup(morning)
    await store.record(event({ type: "leave", sessionId: "session-none" }), morning)
    expect(await store.waitingVisits({}, morning)).toEqual([])

    await store.record(event(), morning)
    await store.record(event({ type: "leave" }), morning + 12_000)
    const [visit] = await store.waitingVisits({}, morning + 12_000)
    expect(visit.last_seen_at).toEqual(new Date(morning + 12_000))
  })

  it("stops at a cap: of actions in a visit, and of visits waiting", async () => {
    const { store } = setup(morning, { maxWaitingVisits: 2 })
    for (let i = 0; i < MAX_ACTIONS + 5; i++) {
      await store.record(event({ path: `/hn/products/p-${i}` }), morning + i)
    }
    await store.record(event({ sessionId: "session-bbbb" }), morning + 500)
    // No room for its record, but it still counts as a visit.
    await store.record(event({ sessionId: "session-cccc" }), morning + 600)

    const visits = await store.waitingVisits({}, morning + 1_000)
    expect(visits).toHaveLength(2)
    expect(visits[0].actions).toHaveLength(MAX_ACTIONS)
    expect(visits[0].pages).toBe(MAX_ACTIONS + 5)
    expect((await store.live(morning + 1_000)).today.sessions).toBe(3)
  })

  it("expires by itself if the nightly job never comes", async () => {
    const { store, at } = setup(morning)
    await store.record(event(), morning)
    const muchLater = morning + 15 * 24 * 60 * 60_000
    at(muchLater)
    expect(await store.waitingVisits({}, muchLater)).toEqual([])
  })
})

describe("the counters behind the new cards", () => {
  const today = (now: number) => resolveRange({ preset: "today" }, now)
  const report = (store: ReturnType<typeof setup>["store"], now: number) => {
    const range = today(now)
    return store.report(range.current, range.previous, range.granularity, now)
  }

  it("counts searches, and apart the ones that found nothing", async () => {
    const { store } = setup(morning)
    await store.record(event({ type: "search", detail: "hoodie", results: 4 }), morning)
    await store.record(event({ type: "search", detail: "hoodie", results: 4 }), morning + 1)
    await store.record(event({ type: "search", detail: "gorra", results: 0 }), morning + 2)
    // Personal data, dropped on the way in: there is nothing to count.
    await store.record(event({ type: "search", detail: null, results: 0 }), morning + 3)

    const { searches, empty_searches } = await report(store, morning + 10)
    expect(searches).toEqual([
      { key: "hoodie", count: 2 },
      { key: "gorra", count: 1 },
    ])
    expect(empty_searches).toEqual([{ key: "gorra", count: 1 }])
  })

  it("counts sold-out sizes tapped and what went into the cart", async () => {
    const { store } = setup(morning)
    const path = "/hn/products/hoodie-noche"
    await store.record(event({ type: "select_size", path, size: "S", soldOut: true }), morning)
    await store.record(event({ type: "select_size", path, size: "M" }), morning + 1)
    await store.record(event({ type: "add_to_cart", path, size: "M" }), morning + 2)
    // An older storefront names neither the product nor the size.
    await store.record(event({ type: "add_to_cart", path }), morning + 3)

    const { sold_out_sizes, cart_adds } = await report(store, morning + 10)
    expect(sold_out_sizes).toEqual([{ key: "hoodie-noche|S", count: 1 }])
    expect(cart_adds).toEqual([
      { key: "hoodie-noche|", count: 1 },
      { key: "hoodie-noche|M", count: 1 },
    ])
  })

  it("counts each step of the checkout once per visit", async () => {
    const { store } = setup(morning)
    const step = (detail: string, at: number, sessionId = "session-aaaa") =>
      store.record(
        event({ type: "checkout_step", path: "/hn/checkout", detail, sessionId }),
        morning + at
      )
    await step("address", 1)
    await step("payment", 2)
    await step("address", 3)
    await step("payment", 4)
    await step("address", 5, "session-bbbb")
    await store.record(
      event({ type: "whatsapp", path: "/hn/checkout", detail: "contra-entrega" }),
      morning + 6
    )
    await store.record(
      event({ type: "payment_method", path: "/hn/checkout", detail: "transferencia_bac" }),
      morning + 7
    )

    const { checkout_steps, payment_choices, totals, devices } = await report(store, morning + 10)
    expect(checkout_steps).toEqual([
      { key: "address", count: 2 },
      { key: "payment", count: 1 },
    ])
    expect(payment_choices).toEqual([
      { key: "contra_entrega", count: 1 },
      { key: "transferencia_bac", count: 1 },
    ])
    expect(totals.contacted_whatsapp).toBe(1)
    expect(devices).toEqual([{ key: "mobile", count: 2 }])
  })

  it("caps what a visitor can make up", async () => {
    const { store } = setup(morning)
    for (let i = 0; i < 205; i++) {
      await store.record(event({ type: "search", detail: `junk ${i}`, results: 1 }), morning + i)
    }
    const { searches } = await report(store, morning + 1_000)
    expect(searches[0]).toEqual({ key: OVERFLOW_FIELD, count: 5 })
  })
})

describe("copying days out of Redis and back", () => {
  const monday = "2026-12-21"
  const tuesday = "2026-12-22"

  const twoDays = async () => {
    const { store, at } = setup(local(monday, 9))
    for (const [day, visitor] of [
      [monday, "visitor-aaaa"],
      [monday, "visitor-bbbb"],
      [tuesday, "visitor-aaaa"],
    ]) {
      const now = local(day, 9)
      at(now)
      await store.record(
        event({ visitorId: visitor, sessionId: `${visitor}-${day}`, path: "/hn/store" }),
        now
      )
    }
    return { store, at }
  }

  it("knows which days it has", async () => {
    const { store } = await twoDays()
    expect(await store.daysKept(["2026-12-20", monday, tuesday])).toEqual([monday, tuesday])
    expect(await store.daysKept([])).toEqual([])
  })

  it("gives the same report from the copy as from the original", async () => {
    const { store } = await twoDays()
    const now = local("2026-12-23", 9)
    const range = resolveRange({ from: monday, to: tuesday }, now)
    const read = (from: typeof store) =>
      from.report(range.current, range.previous, range.granularity, now)

    const original = await read(store)
    expect(original.totals).toMatchObject({ sessions: 3, visitors: 2, pageviews: 3 })

    const copy = await store.readDays([monday, tuesday])
    // It goes through a jsonb column on the way.
    const saved = JSON.parse(JSON.stringify(copy))
    const { store: empty } = setup(now)
    await empty.restoreDays(saved)

    expect(await read(empty)).toEqual(original)
    expect(await empty.readDays([monday, tuesday])).toEqual(copy)
  })

  it("lists each day on its own, and says when there is nothing", async () => {
    const { store } = await twoDays()
    const days = await store.daily(["2026-12-20", monday, tuesday])
    expect(days[0]).toEqual({ day: "2026-12-20", totals: null })
    expect(days[1].totals).toMatchObject({ sessions: 2, visitors: 2 })
    expect(days[2].totals).toMatchObject({ sessions: 1, visitors: 1 })
  })
})
