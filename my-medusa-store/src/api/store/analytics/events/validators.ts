import { z } from "@medusajs/framework/zod"

import { CLICK_IDS } from "../../../../lib/analytics/classify"
import { EVENT_TYPES } from "../../../../lib/analytics/traffic"

/** Random ids the storefront generates; nothing else is accepted in a key. */
const ID = /^[A-Za-z0-9_-]{8,64}$/

/**
 * One beacon, as the storefront's `/api/analytics` route forwards it. The
 * browser supplies the first two groups, what it is and what was done; the
 * route adds the rest from the request (user agent, Vercel's geolocation
 * headers, the cart's id and which cookies are present).
 *
 * Lengths are capped here and everything is normalized again before it is
 * stored: see `lib/analytics/classify.ts` and `interactions.ts`.
 */
export const AnalyticsEventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  vid: z.string().regex(ID),
  sid: z.string().regex(ID),
  path: z.string().max(512),
  ref: z.string().max(512).optional(),
  utm: z.string().max(64).optional(),
  clid: z.enum(CLICK_IDS).optional(),
  nv: z.boolean().optional(),
  medium: z.string().max(200).optional(),
  campaign: z.string().max(200).optional(),
  content: z.string().max(200).optional(),

  product: z.string().max(120).optional(),
  size: z.string().max(60).optional(),
  qty: z.number().optional(),
  detail: z.string().max(120).optional(),
  results: z.number().optional(),
  /** The size that was tapped is sold out. */
  out: z.boolean().optional(),
  order: z.string().max(64).optional(),

  ua: z.string().max(512).optional(),
  cc: z.string().max(8).optional(),
  city: z.string().max(120).optional(),
  cart: z.boolean().optional(),
  cart_id: z.string().max(64).optional(),
  auth: z.boolean().optional(),
})

export type AnalyticsEventBody = z.infer<typeof AnalyticsEventSchema>
