import { VisitTrace, traceOrder } from "../analytics/attribution"
import { toOrderRecord } from "../store-data/orders"

const at = (time: string) => new Date(`2026-12-20T${time}:00Z`)

const visit = (overrides: Partial<VisitTrace>): VisitTrace => ({
  visitor_id: "ana",
  source: "directo",
  medium: null,
  campaign: null,
  started_at: at("10:00"),
  cart_id: "cart_1",
  order_id: null,
  ...overrides,
})

const order = { id: "order_1", created_at: at("18:00"), cart_ids: ["cart_1"] }

describe("where an order came from", () => {
  it("credits the last visit that says where it came from", () => {
    expect(
      traceOrder(order, [
        visit({ started_at: at("15:00") }),
        visit({ source: "instagram", campaign: "Navidad", started_at: at("12:00") }),
        visit({ source: "google", started_at: at("09:00") }),
      ])
    ).toEqual({
      source: "instagram",
      medium: null,
      campaign: "Navidad",
      visits: 3,
      first_visit_at: at("09:00"),
    })
  })

  it("is direct only when no visit says anything else", () => {
    expect(traceOrder(order, [visit({})])).toMatchObject({ source: "directo", visits: 1 })
  })

  it("knows nothing of an order nobody visited the store for", () => {
    expect(traceOrder({ ...order, cart_ids: [] }, [visit({})])).toBeNull()
    expect(traceOrder(order, [visit({ cart_id: "cart_2" }), visit({ cart_id: null })])).toBeNull()
  })

  it("does not credit a visit made after buying", () => {
    expect(
      traceOrder(order, [visit({ source: "facebook", started_at: at("19:00") })])
    ).toBeNull()
  })

  it("follows the person back to visits that had no cart yet", () => {
    expect(
      traceOrder(order, [
        visit({ source: "instagram", cart_id: null, started_at: at("08:00") }),
        visit({ started_at: at("15:00") }),
      ])
    ).toMatchObject({ source: "instagram", visits: 2 })
  })

  it("does not mix in what somebody else did", () => {
    expect(
      traceOrder(order, [
        visit({ visitor_id: "eva", source: "tiktok", cart_id: "cart_9" }),
        visit({}),
      ])
    ).toMatchObject({ source: "directo", visits: 1 })
  })

  it("forgets a visit from more than a month before", () => {
    expect(
      traceOrder(order, [
        visit({ source: "facebook", started_at: new Date("2026-11-10T10:00:00Z") }),
        visit({}),
      ])
    ).toMatchObject({ source: "directo", visits: 1 })
  })

  it("finds the visit by the order too", () => {
    expect(
      traceOrder({ ...order, cart_ids: [] }, [
        visit({ source: "tiktok", cart_id: null, order_id: "order_1" }),
      ])
    ).toMatchObject({ source: "tiktok" })
  })
})

describe("an order as a record", () => {
  const row = {
    id: "order_1",
    display_id: 41,
    created_at: "2026-12-21T03:30:00.000Z",
    status: "pending",
    currency_code: "hnl",
    is_sale: true,
    total: "1450.00",
    collected: "0",
    refunded: "0",
    provider_id: "pp_contra-entrega_contra-entrega",
    first_name: " Ana ",
    last_name: "García",
    phone: "9999-1234",
    city: "Tegucigalpa",
    province: "Francisco Morazán",
    from_panel: true,
    source_cart_id: "cart_store",
    cart_id: "cart_copy",
    shipping_total: "150",
    items: [
      {
        product_id: "prod_1",
        variant_id: "variant_1",
        product: "Hoodie Noche",
        handle: "hoodie-noche",
        size: "M",
        sku: null,
        collection: null,
        quantity: 2,
        shipped: 0,
        delivered: 0,
        unit_price: 650,
      },
    ],
  }

  it("reads what the database gives", () => {
    expect(toOrderRecord(row)).toMatchObject({
      number: 41,
      // 9:30 pm of the day before, in the store's time zone.
      day: "2026-12-20",
      placed_by: "panel",
      customer_name: "Ana García",
      payment_method: "contra_entrega",
      payment_status: "pending",
      shipping_status: "pending",
      units: 2,
      items_total: 1300,
      shipping_total: 150,
      total: 1450,
      outstanding: 1450,
      cart_ids: ["cart_copy", "cart_store"],
      items: [{ product: "Hoodie Noche", quantity: 2, unit_price: 650, total: 1300 }],
    })
  })

  it("says how much was paid and sent", () => {
    const [item] = row.items
    const paid = (collected: string, refunded = "0") =>
      toOrderRecord({ ...row, collected, refunded }).payment_status
    expect([paid("1450"), paid("500"), paid("0", "1450")]).toEqual([
      "paid",
      "partial",
      "refunded",
    ])
    const sent = (shipped: number, delivered: number) =>
      toOrderRecord({ ...row, items: [{ ...item, shipped, delivered }] }).shipping_status
    expect([sent(1, 0), sent(2, 0), sent(2, 2)]).toEqual(["partial", "shipped", "delivered"])
  })

  it("owes nothing once canceled", () => {
    expect(
      toOrderRecord({ ...row, status: "canceled", is_sale: false })
    ).toMatchObject({ is_sale: false, outstanding: 0 })
  })
})
