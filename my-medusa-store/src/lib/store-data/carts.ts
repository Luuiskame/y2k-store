import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import {
  CART_TOTALS_FIELDS,
  phoneDigits,
  readSourceCartPlacedMark,
} from "../manual-orders"
import { iso, money, num } from "../compact"

/**
 * Carts with something in them that never became an order: sales that almost
 * were. A cart nobody left a phone in still says what they wanted.
 */

export const OPEN_CART_DAYS = 30

const MAX_CARTS = 200

export type OpenCart = {
  id: string
  created_at: string
  updated_at: string
  customer_name: string
  customer_phone: string
  city: string
  province: string
  /** How far they got: an address, a way of shipping it, or just the bag. */
  got_to: "cart" | "address" | "shipping"
  units: number
  total: number
  currency: string
  /** The number of the order registered from it on the panel, if any. */
  registered_order: number | null
  items: {
    product: string
    handle: string | null
    size: string | null
    quantity: number
    unit_price: number
    total: number
  }[]
}

/** Which ones to read: the graph cannot be asked for "with something in it". */
const OPEN_CARTS_SQL = `
select c.id
from cart c
where c.completed_at is null
  and c.deleted_at is null
  and c.updated_at >= ?
  and c.metadata -> 'manual_order' is null
  and exists (
    select 1 from cart_line_item li
    where li.cart_id = c.id and li.deleted_at is null
  )
order by c.updated_at desc
limit ${MAX_CARTS}
`

export const toOpenCart = (cart: any): OpenCart => {
  const address = cart.shipping_address ?? {}
  const items: any[] = cart.items ?? []
  return {
    id: cart.id,
    created_at: iso(cart.created_at),
    updated_at: iso(cart.updated_at),
    customer_name: [address.first_name, address.last_name].filter(Boolean).join(" ").trim(),
    customer_phone: address.phone ?? "",
    city: address.city ?? "",
    province: address.province ?? "",
    got_to:
      (cart.shipping_methods ?? []).length > 0
        ? "shipping"
        : phoneDigits(address.phone)
        ? "address"
        : "cart",
    units: items.reduce((total, item) => total + num(item.quantity), 0),
    total: money(cart.total),
    currency: cart.currency_code,
    registered_order: readSourceCartPlacedMark(cart.metadata)?.display_id ?? null,
    items: items.map((item) => ({
      product: item.product_title ?? item.title ?? "Producto",
      handle: item.product_handle ?? null,
      size: item.variant_title ?? null,
      quantity: num(item.quantity),
      unit_price: money(item.unit_price),
      total: money(item.total),
    })),
  }
}

/** The ones touched in the last `OPEN_CART_DAYS`, latest first. */
export const readOpenCarts = async (
  container: MedusaContainer,
  now: number = Date.now()
): Promise<OpenCart[]> => {
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const since = new Date(now - OPEN_CART_DAYS * 24 * 60 * 60 * 1000)
  const { rows } = await pg.raw(OPEN_CARTS_SQL, [since.toISOString()])
  if (rows.length === 0) {
    return []
  }
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "created_at",
      "updated_at",
      "currency_code",
      "metadata",
      ...CART_TOTALS_FIELDS,
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.phone",
      "shipping_address.city",
      "shipping_address.province",
    ],
    filters: { id: rows.map((row: { id: string }) => row.id) },
    pagination: { take: MAX_CARTS, skip: 0, order: { updated_at: "DESC" } },
  })
  return (data as any[]).map(toOpenCart)
}
