import { toWhatsappNumber } from "./whatsapp"

/**
 * What an order says about its shipment, split the way the delivery
 * company's form asks for it, and the printed guide reads it. Pure (no DOM),
 * unit-tested in lib/__tests__/shipping.unit.spec.ts.
 *
 * The storefront's checkout was built after that form, so its fields map one
 * to one (my-medusa-store-storefront/.../shipping-address/index.tsx):
 *
 *   city      → "Poblado" or "Poblado, Municipio"  → «Poblado o municipio»
 *   province  → Departamento
 *   address_1 → «Dirección exacta»
 *   address_2 → «Referencia 1»
 *   company   → «Referencia 2»
 *
 * "Nuevo pedido" in the admin writes the same fields the same way.
 */

type Address = {
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  address_1?: string | null
  address_2?: string | null
  company?: string | null
  city?: string | null
  province?: string | null
  country_code?: string | null
}

type Payment = {
  id: string
  provider_id?: string | null
  amount?: number | null
  captured_at?: string | Date | null
  canceled_at?: string | Date | null
}

/** The part of an admin order this needs; `AdminOrder` fits it. */
export type ShippingOrder = {
  display_id?: number | null
  created_at?: string | Date | null
  status?: string | null
  total?: number | null
  metadata?: Record<string, unknown> | null
  shipping_address?: Address | null
  billing_address?: { phone?: string | null } | null
  customer?: { phone?: string | null } | null
  items?: { quantity?: number | null }[] | null
  payment_collections?: { payments?: unknown[] | null }[] | null
}

/** The payment that counts: the first one not canceled, else the first. */
export const standingPayment = (order: ShippingOrder): Payment | undefined => {
  const payments = (order.payment_collections ?? []).flatMap(
    (collection) => (collection.payments ?? []) as Payment[]
  )
  return payments.find((payment) => !payment.canceled_at) ?? payments[0]
}

export type PaymentMethod = "cod" | "transfer" | "other"

export type ShippingInfo = {
  /** "1234", without the "#"; null for an order with no number yet. */
  orderNumber: string | null
  createdAt: string | null
  name: string
  /** null when the order has no phone at all. */
  phone: { copy: string; shown: string } | null
  /** What goes in «Poblado o municipio»: the town alone. */
  place: string
  /** The rest of where it is: "La Masica, Atlántida". */
  placeDetail: string
  address: string
  reference1: string
  reference2: string
  /** Units in the order. */
  pieces: number
  /** Cash the courier collects at the door; null when there is none. */
  collect: number | null
  paid: boolean
  method: PaymentMethod | null
}

const clean = (value: string | null | undefined): string =>
  (value ?? "").replace(/\s+/g, " ").trim()

/**
 * "San Juan Pueblo, La Masica" + "Atlántida" → the town to type in the
 * form, and what tells it apart from a namesake in another department. The
 * form searches as one types, so the town goes alone: with the municipality
 * after a comma it may find nothing.
 */
export const placeParts = (
  city: string | null | undefined,
  province: string | null | undefined
): { place: string; detail: string } => {
  const [first = "", ...rest] = clean(city).split(/\s*,\s*/)
  const department = clean(province)
  const detail = rest.filter(Boolean)
  if (department && !detail.includes(department)) {
    detail.push(department)
  }
  return { place: first, detail: detail.join(", ") }
}

/**
 * The phone as the form wants it and as people read it. A Honduran number
 * goes as its eight digits ("98765432"): with "+504" or a dash in it, a box
 * that takes eight characters cuts it short. Anything else keeps its country.
 */
export const localPhone = (
  raw: string | null | undefined,
  countryCode?: string | null
): { copy: string; shown: string } | null => {
  const typed = clean(raw)
  if (!typed) {
    return null
  }
  const number = toWhatsappNumber(typed, countryCode)
  if (!number) {
    return { copy: typed, shown: typed }
  }
  if (number.digits.startsWith("504") && number.digits.length === 11) {
    const national = number.digits.slice(3)
    return { copy: national, shown: `${national.slice(0, 4)}-${national.slice(4)}` }
  }
  return { copy: `+${number.digits}`, shown: number.display }
}

/** An amount for a form's number box: "1974", or "1974.50" with cents. */
export const formAmount = (amount: number): string => {
  const fixed = (Math.round(amount * 100) / 100).toFixed(2)
  return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed
}

/** "Ropa (3 piezas)": what the package holds, for the courier. Spanish. */
export const contentText = (pieces: number): string =>
  pieces === 1 ? "Ropa (1 pieza)" : `Ropa (${pieces} piezas)`

type ContraEntrega = { collect_total?: unknown }

/** Everything the card and the guide show; null with no address to ship to. */
export const shippingInfo = (order: ShippingOrder): ShippingInfo | null => {
  const address = order.shipping_address
  if (!address) {
    return null
  }

  const payment = standingPayment(order)
  const provider = payment?.provider_id ?? ""
  const method: PaymentMethod | null = !payment
    ? null
    : provider.startsWith("pp_contra-entrega")
    ? "cod"
    : provider.startsWith("pp_transferencia-bac")
    ? "transfer"
    : "other"
  const paid = !!payment?.captured_at

  let collect: number | null = null
  if (method === "cod" && !paid) {
    const stored = (order.metadata?.contra_entrega as ContraEntrega | undefined)
      ?.collect_total
    collect =
      typeof stored === "number"
        ? stored
        : Number(payment?.amount ?? order.total ?? 0) || 0
  }

  const { place, detail } = placeParts(address.city, address.province)
  const typedPhone =
    address.phone || order.billing_address?.phone || order.customer?.phone || ""

  return {
    orderNumber: order.display_id ? String(order.display_id) : null,
    createdAt: order.created_at ? new Date(order.created_at).toISOString() : null,
    name: clean([address.first_name, address.last_name].filter(Boolean).join(" ")),
    phone: localPhone(typedPhone, address.country_code),
    place,
    placeDetail: detail,
    address: clean(address.address_1),
    reference1: clean(address.address_2),
    reference2: clean(address.company),
    pieces: (order.items ?? []).reduce(
      (count, item) => count + (Number(item.quantity) || 0),
      0
    ),
    collect,
    paid,
    method,
  }
}

export type CourierFieldId =
  | "place"
  | "address"
  | "reference1"
  | "reference2"
  | "name"
  | "phone"

export type CourierField = {
  id: CourierFieldId
  /** Its place in the delivery company's form, 1 to 6: also its key. */
  key: number
  group: "location" | "contact"
  /** What the clipboard gets; empty when there is nothing to copy. */
  copy: string
  /** What the card shows. */
  shown: string
  /** A second line under it, to read and not to copy. */
  detail?: string
}

/** The six boxes of the form, in its order. */
export const courierFields = (info: ShippingInfo): CourierField[] => [
  {
    id: "place",
    key: 1,
    group: "location",
    copy: info.place,
    shown: info.place,
    detail: info.placeDetail || undefined,
  },
  { id: "address", key: 2, group: "location", copy: info.address, shown: info.address },
  {
    id: "reference1",
    key: 3,
    group: "location",
    copy: info.reference1,
    shown: info.reference1,
  },
  {
    id: "reference2",
    key: 4,
    group: "location",
    copy: info.reference2,
    shown: info.reference2,
  },
  { id: "name", key: 5, group: "contact", copy: info.name, shown: info.name },
  {
    id: "phone",
    key: 6,
    group: "contact",
    copy: info.phone?.copy ?? "",
    shown: info.phone?.shown ?? "",
  },
]

/**
 * Everything in one message, to paste in a chat with whoever delivers it.
 * In Spanish whatever the panel's language, like the WhatsApp messages:
 * it is written for the delivery company. `money` formats an amount.
 */
export const courierText = (
  info: ShippingInfo,
  money: (amount: number) => string,
  storeName: string
): string => {
  const where = info.placeDetail ? `${info.place} (${info.placeDetail})` : info.place
  return [
    info.orderNumber ? `Pedido #${info.orderNumber} · ${storeName}` : storeName,
    where && `Poblado o municipio: ${where}`,
    info.address && `Dirección exacta: ${info.address}`,
    info.reference1 && `Referencia 1: ${info.reference1}`,
    info.reference2 && `Referencia 2: ${info.reference2}`,
    info.name && `Nombre completo: ${info.name}`,
    info.phone && `Teléfono: ${info.phone.shown}`,
    info.collect !== null
      ? `Cobrar al entregar: ${money(info.collect)}`
      : info.paid
      ? "No cobrar: ya está pagado"
      : "No cobrar",
    info.pieces > 0 && `Contenido: ${contentText(info.pieces)}`,
  ]
    .filter(Boolean)
    .join("\n")
}
