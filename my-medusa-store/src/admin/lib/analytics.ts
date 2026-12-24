import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { sdk } from "./client"

/**
 * Data for the Estadísticas page. The shapes mirror what
 * `src/api/admin/analytics/*` return.
 */

/**
 * The periods on offer. What each is called and what it is compared with
 * are words: `t.analytics.presets[value]` (i18n/dict/analytics.ts).
 */
export const PRESETS = [
  { value: "today" },
  { value: "yesterday" },
  { value: "last_7_days" },
  { value: "last_30_days" },
  { value: "last_90_days" },
  { value: "this_month" },
  { value: "last_month" },
  { value: "this_year" },
] as const

export type Preset = (typeof PRESETS)[number]["value"]

export type Granularity = "hour" | "day" | "month"

export type RangeInfo = {
  from: string
  to: string
  previous_from: string
  previous_to: string
  granularity: Granularity
  days: number
}

type SeriesOf<K extends string> = { buckets: string[] } & Record<K, (number | null)[]>

export type ProductCard = { id: string; title: string; thumbnail: string | null }

/** The store's run of days with sales (src/lib/analytics/momentum.ts). */
export type Momentum = {
  /** Days in a row with a sale, ending today or, with none yet today, yesterday. */
  streak: number
  includes_today: boolean
  best: number
  active_days_30: number
  /** Today counted from the first sale ever; null before it. */
  day_number: number | null
}

export type SalesResponse = {
  range: RangeInfo
  currency: string
  totals: {
    orders: number
    sales: number
    collected: number
    outstanding: number
    units: number
    average_order: number
  }
  previous: {
    orders: number
    sales: number
    collected: number
    units: number
    average_order: number
  }
  series: { current: SeriesOf<"sales" | "orders">; previous: SeriesOf<"sales" | "orders"> }
  products: {
    product_id: string | null
    title: string
    handle: string | null
    thumbnail: string | null
    units: number
    sales: number
  }[]
  methods: { provider_id: string | null; orders: number; sales: number; collected: number }[]
  provinces: { province: string; orders: number; sales: number }[]
  customers: { identified: number; returning: number; new: number }
  canceled_orders: number
  pending: {
    proofs_to_review: number
    awaiting_payment: number
    awaiting_amount: number
    to_fulfill: number
  }
  /** Missing only while an older server is still answering. */
  momentum?: Momentum
}

export type TrafficTotals = {
  sessions: number
  pageviews: number
  product_views: number
  viewed_product: number
  added_to_cart: number
  reached_checkout: number
  contacted_whatsapp: number
  whatsapp_clicks: number
  purchased: number
}

export type Ranked = { key: string; count: number }

export type RankedPage = Ranked & { product: ProductCard | null }

/** A size of a product people tapped while there was none left of it. */
export type MissedSize = {
  handle: string
  size: string
  count: number
  product: ProductCard | null
}

export type TrafficResponse = {
  backend: "redis" | "memory"
  range: RangeInfo
  totals: TrafficTotals & { visitors: number; new_visitors: number; returning_visitors: number }
  previous: TrafficTotals & { visitors: number }
  series: {
    current: SeriesOf<"sessions" | "pageviews">
    previous: SeriesOf<"sessions" | "pageviews">
  }
  devices: Ranked[]
  sources: Ranked[]
  countries: Ranked[]
  cities: Ranked[]
  top_pages: RankedPage[]
  landing_pages: RankedPage[]
  whatsapp_pages: RankedPage[]
  products: {
    handle: string
    views: number
    whatsapp_clicks: number
    product: ProductCard | null
  }[]
  /** From here on, missing only while an older server is still answering. */
  searches?: Ranked[]
  empty_searches?: Ranked[]
  sold_out_sizes?: MissedSize[]
  checkout_steps?: Ranked[]
  payment_choices?: Ranked[]
}

export type SourceSales = {
  source: string
  /** Null for the orders no visit can be tied to. */
  visits: number | null
  orders: number
  units: number
  sales: number
  orders_per_visit: number | null
}

export type OpenCart = {
  id: string
  updated_at: string
  customer_name: string
  customer_phone: string
  city: string
  province: string
  got_to: "cart" | "address" | "shipping"
  units: number
  total: number
  currency: string
  items: { product: string; size: string | null; quantity: number }[]
}

export type JourneyAction = {
  /** Seconds since the visit began. */
  at: number
  action: string
  page?: string
  product?: string
  product_title: string | null
  size?: string
  quantity?: number
  detail?: string
  results?: number
  sold_out?: true
}

/** One visit and what was done in it, step by step. */
export type Journey = {
  id: string
  started_at: string
  last_seen_at: string
  source: string
  campaign: string | null
  device: string
  country: string | null
  city: string | null
  pages: number
  new_visitor: boolean
  added_to_cart: boolean
  reached_checkout: boolean
  contacted_whatsapp: boolean
  purchased: boolean
  order_id: string | null
  actions: JourneyAction[]
}

/** Each part is null when it could not be read; the others still are. */
export type InsightsResponse = {
  range: RangeInfo
  currency: string
  sources: SourceSales[] | null
  carts: {
    /** How far back they go, whatever the period. */
    days: number
    count: number
    units: number
    total: number
    with_phone: number
    latest: OpenCart[]
  } | null
  journeys: Journey[] | null
}

export type LiveVisitor = {
  id: string
  path: string
  page_type: string
  handle: string | null
  device: string
  country: string | null
  city: string | null
  source: string
  landing: string | null
  started_at: number
  last_seen_at: number
  pages: number
  has_cart: boolean
  logged_in: boolean
  added_to_cart: boolean
  reached_checkout: boolean
  contacted_whatsapp: boolean
  purchased: boolean
  product: ProductCard | null
}

export type LiveResponse = {
  backend: "redis" | "memory"
  window_seconds: number
  recent_window_minutes: number
  active: number
  recent: number
  today: TrafficTotals
  visitors: LiveVisitor[]
  generated_at: number
  storefront_url: string | null
}

/** The live view is a few Redis reads; every 5 s costs nothing. */
const LIVE_REFRESH_MS = 5_000

/**
 * Sales run a Postgres query; orders arrive a few times a day, so every two
 * minutes is plenty. React Query pauses both while the tab is hidden.
 */
const REPORT_REFRESH_MS = 120_000

export const useLive = () =>
  useQuery({
    queryKey: ["y2k-analytics", "live"],
    queryFn: () => sdk.client.fetch<LiveResponse>("/admin/analytics/live"),
    refetchInterval: LIVE_REFRESH_MS,
  })

export const useSales = (preset: Preset) =>
  useQuery({
    queryKey: ["y2k-analytics", "sales", preset],
    queryFn: () =>
      sdk.client.fetch<SalesResponse>("/admin/analytics/sales", {
        query: { preset },
      }),
    refetchInterval: REPORT_REFRESH_MS,
    // A new range keeps the old numbers on screen, dimmed, until it arrives.
    placeholderData: keepPreviousData,
  })

export const useInsights = (preset: Preset) =>
  useQuery({
    queryKey: ["y2k-analytics", "insights", preset],
    queryFn: () =>
      sdk.client.fetch<InsightsResponse>("/admin/analytics/insights", {
        query: { preset },
      }),
    refetchInterval: REPORT_REFRESH_MS,
    placeholderData: keepPreviousData,
  })

export const useTraffic = (preset: Preset) =>
  useQuery({
    queryKey: ["y2k-analytics", "traffic", preset],
    queryFn: () =>
      sdk.client.fetch<TrafficResponse>("/admin/analytics/traffic", {
        query: { preset },
      }),
    refetchInterval: REPORT_REFRESH_MS,
    placeholderData: keepPreviousData,
  })
