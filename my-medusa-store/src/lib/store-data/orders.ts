import type { Knex } from "knex"

import {
  COLLECTED,
  IS_SALE,
  ORDER_TOTAL,
  PAYMENTS_JOIN,
  SUMMARY_JOIN,
} from "../analytics/sales"
import { normalizePaymentMethod } from "../analytics/interactions"
import { dayKey } from "../analytics/time"
import { money, num } from "../compact"

/**
 * Orders one by one, for the downloads and the data API. The figures on the
 * dashboard are added up by Postgres instead (lib/analytics/sales.ts); these
 * read the same totals and the same payments, so they add up to them.
 */

export type OrderItem = {
  product_id: string | null
  variant_id: string | null
  product: string
  handle: string | null
  size: string | null
  sku: string | null
  collection: string | null
  quantity: number
  unit_price: number
  total: number
}

export type OrderRecord = {
  id: string
  number: number | null
  created_at: Date
  /** Store-local day it was placed on. */
  day: string
  status: string
  /** Canceled orders are listed, and are not a sale. */
  is_sale: boolean
  /** By the customer on the store, or by the owner on the panel. */
  placed_by: "store" | "panel"
  customer_name: string
  customer_phone: string
  city: string
  province: string
  payment_method: string | null
  payment_status: "paid" | "partial" | "pending" | "refunded"
  shipping_status: "pending" | "partial" | "shipped" | "delivered"
  units: number
  items_total: number
  shipping_total: number
  total: number
  collected: number
  outstanding: number
  currency: string
  /** Its carts on the storefront: what ties it to the visits behind it. */
  cart_ids: string[]
  items: OrderItem[]
}

const ORDERS_SQL = `
select
  o.id,
  o.display_id,
  o.created_at,
  o.status,
  o.currency_code,
  (${IS_SALE}) as is_sale,
  ${ORDER_TOTAL} as total,
  ${COLLECTED} as collected,
  coalesce(paid.refunded, 0) as refunded,
  paid.provider_id,
  addr.first_name,
  addr.last_name,
  addr.phone,
  addr.city,
  addr.province,
  (o.metadata -> 'manual_order') is not null as from_panel,
  o.metadata -> 'manual_order' ->> 'source_cart_id' as source_cart_id,
  (
    select oc.cart_id from order_cart oc
    where oc.order_id = o.id and oc.deleted_at is null
    limit 1
  ) as cart_id,
  (
    select coalesce(sum(sm.amount), 0)
    from order_shipping os
    join order_shipping_method sm on sm.id = os.shipping_method_id and sm.deleted_at is null
    where os.order_id = o.id and os.version = o.version
      and os.deleted_at is null and os.return_id is null
  ) as shipping_total,
  (
    select coalesce(json_agg(json_build_object(
      'product_id', li.product_id,
      'variant_id', li.variant_id,
      'product', coalesce(li.product_title, li.title),
      'handle', li.product_handle,
      'size', li.variant_title,
      'sku', li.variant_sku,
      'collection', li.product_collection,
      'quantity', oi.quantity,
      'shipped', oi.shipped_quantity,
      'delivered', oi.delivered_quantity,
      'unit_price', coalesce(oi.unit_price, li.unit_price)
    ) order by li.created_at, li.id), '[]'::json)
    from order_item oi
    join order_line_item li on li.id = oi.item_id and li.deleted_at is null
    where oi.order_id = o.id and oi.version = o.version
      and oi.deleted_at is null and oi.quantity > 0
  ) as items
from "order" o
${SUMMARY_JOIN}
${PAYMENTS_JOIN}
left join order_address addr on addr.id = o.shipping_address_id
where o.deleted_at is null
  and o.is_draft_order = false
  and o.status <> 'draft'
  and o.created_at >= ?
  and o.created_at < ?
order by o.created_at desc
`

type Row = Record<string, any>

const sum = (numbers: number[]): number => numbers.reduce((total, n) => total + n, 0)

const paymentStatus = (
  total: number,
  collected: number,
  refunded: number
): OrderRecord["payment_status"] =>
  collected <= 0
    ? refunded > 0
      ? "refunded"
      : "pending"
    : collected < total
    ? "partial"
    : "paid"

const shippingStatus = (items: Row[]): OrderRecord["shipping_status"] => {
  const units = sum(items.map((item) => num(item.quantity)))
  const shipped = sum(items.map((item) => num(item.shipped)))
  const delivered = sum(items.map((item) => num(item.delivered)))
  if (units > 0 && delivered >= units) {
    return "delivered"
  }
  return shipped <= 0 ? "pending" : shipped < units ? "partial" : "shipped"
}

const text = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : ""

export const toOrderRecord = (row: Row): OrderRecord => {
  const items: Row[] = row.items ?? []
  const total = money(row.total)
  const collected = money(row.collected)
  const created_at = new Date(row.created_at)

  return {
    id: row.id,
    number: row.display_id ?? null,
    created_at,
    day: dayKey(created_at.getTime()),
    status: row.status,
    is_sale: row.is_sale === true,
    placed_by: row.from_panel === true ? "panel" : "store",
    customer_name: text([row.first_name, row.last_name].filter(Boolean).join(" ")),
    customer_phone: text(row.phone),
    city: text(row.city),
    province: text(row.province),
    payment_method: normalizePaymentMethod(row.provider_id),
    payment_status: paymentStatus(total, collected, num(row.refunded)),
    shipping_status: shippingStatus(items),
    units: sum(items.map((item) => num(item.quantity))),
    items_total: money(
      sum(items.map((item) => num(item.quantity) * num(item.unit_price)))
    ),
    shipping_total: money(row.shipping_total),
    total,
    collected,
    outstanding: row.is_sale === true ? money(Math.max(0, total - collected)) : 0,
    currency: row.currency_code,
    cart_ids: [row.cart_id, row.source_cart_id].filter(
      (id): id is string => typeof id === "string"
    ),
    items: items.map((item) => ({
      product_id: item.product_id ?? null,
      variant_id: item.variant_id ?? null,
      product: item.product ?? "Producto",
      handle: item.handle ?? null,
      size: item.size ?? null,
      sku: item.sku ?? null,
      collection: item.collection ?? null,
      quantity: num(item.quantity),
      unit_price: money(item.unit_price),
      total: money(num(item.quantity) * num(item.unit_price)),
    })),
  }
}

/** The orders placed in a stretch of time, newest first. */
export const readOrders = async (
  pg: Knex,
  { start, end }: { start: number; end: number }
): Promise<OrderRecord[]> => {
  const { rows } = await pg.raw(ORDERS_SQL, [
    new Date(start).toISOString(),
    new Date(end).toISOString(),
  ])
  return (rows as Row[]).map(toOrderRecord)
}
