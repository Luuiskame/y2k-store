import { resolveRange } from "../analytics/time"
import { OVERFLOW_FIELD } from "../analytics/traffic"
import type { CatalogProduct } from "../store-data/catalog"
import { DATASETS, DATASET_NAMES, Dataset, readDataset, tableOf } from "../store-data/datasets"
import { buildDownload } from "../store-data/files"
import type { OrderRecord } from "../store-data/orders"
import type { Source } from "../store-data/source"

const NOW = Date.parse("2026-12-20T18:00:00Z")

const variant = (id: string, title: string, available: number, price: number | null) => ({
  id,
  title,
  sku: null,
  barcode: null,
  options: { Talla: title },
  price,
  full_price: null,
  stocked: available,
  reserved: 0,
  available,
  allow_backorder: false,
})

const product = (overrides: Partial<CatalogProduct>): CatalogProduct =>
  ({
    id: "prod_1",
    title: "Hoodie Noche",
    handle: "hoodie-noche",
    status: "published",
    description: "",
    keywords: "hoodie noche",
    thumbnail: null,
    subtitle: null,
    material: null,
    weight: null,
    images: [],
    collection: "Invierno",
    collection_handle: "invierno",
    categories: ["Hoodies"],
    category_handles: ["hoodies"],
    tags: ["Original"],
    type: null,
    sold: 2,
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
    variants: [variant("variant_m", "M", 3, 800), variant("variant_l", "L", 0, 800)],
    ...overrides,
  }) as CatalogProduct

const order = (overrides: Partial<OrderRecord>): OrderRecord =>
  ({
    id: "order_1",
    number: 41,
    created_at: new Date("2026-12-19T03:00:00Z"),
    day: "2026-12-18",
    status: "pending",
    is_sale: true,
    placed_by: "store",
    customer_name: "Ana García",
    customer_phone: "9999-1234",
    city: "Tegucigalpa",
    province: "Francisco Morazán",
    payment_method: "transferencia_bac",
    payment_status: "paid",
    shipping_status: "pending",
    units: 2,
    items_total: 1600,
    shipping_total: 150,
    total: 1750,
    collected: 1750,
    outstanding: 0,
    currency: "hnl",
    cart_ids: ["cart_1"],
    items: [
      {
        product_id: "prod_1",
        variant_id: "variant_m",
        product: "Hoodie Noche",
        handle: "hoodie-noche",
        size: "M",
        sku: null,
        collection: "Invierno",
        quantity: 2,
        unit_price: 800,
        total: 1600,
      },
    ],
    ...overrides,
  }) as OrderRecord

const source = (overrides: Partial<Record<keyof Source, unknown>> = {}): Source =>
  ({
    range: resolveRange({ from: "2026-12-18", to: "2026-12-19" }, NOW),
    currency: async () => "hnl",
    orders: async () => [
      order({}),
      order({ id: "order_2", number: 42, is_sale: false, status: "canceled", total: 900 }),
      order({ id: "order_3", number: 43, day: "2026-12-19", placed_by: "panel", total: 500, units: 1, collected: 0 }),
    ],
    traces: async () =>
      new Map([
        [
          "order_1",
          {
            source: "instagram",
            medium: null,
            campaign: "Navidad",
            visits: 3,
            first_visit_at: new Date(NOW),
          },
        ],
      ]),
    catalog: async () => ({
      currency: "hnl",
      products: [
        product({}),
        product({
          id: "prod_2",
          title: "Cargo Gris",
          handle: "cargo-gris",
          status: "draft",
          collection: null,
          variants: [variant("variant_x", "M", 5, null)],
        } as Partial<CatalogProduct>),
      ],
    }),
    traffic: async () => ({
      sources: [
        { key: "instagram", count: 40 },
        { key: "directo", count: 10 },
      ],
      pages: [
        { key: "/products/cargo-gris", count: 9 },
        { key: "/products/hoodie-noche", count: 7 },
        { key: "/store", count: 30 },
      ],
      whatsapp_pages: [{ key: "/products/hoodie-noche", count: 1 }],
      cart_adds: [
        { key: "hoodie-noche|M", count: 4 },
        { key: "hoodie-noche|L", count: 1 },
      ],
      sold_out_sizes: [
        { key: "hoodie-noche|L", count: 6 },
        { key: "ya-no-existe|S", count: 2 },
        { key: OVERFLOW_FIELD, count: 3 },
      ],
      searches: [
        { key: "corset", count: 5 },
        { key: "hoodie", count: 3 },
      ],
      empty_searches: [{ key: "corset", count: 5 }],
    }),
    daily: async () => [
      { day: "2026-12-18", totals: { sessions: 20, visitors: 15, pageviews: 60 } },
      { day: "2026-12-19", totals: null },
    ],
    carts: async () => [
      {
        id: "cart_9",
        created_at: "2026-12-19T00:00:00.000Z",
        updated_at: "2026-12-19T01:00:00.000Z",
        customer_name: "Eva",
        customer_phone: "8888-0000",
        city: "",
        province: "",
        got_to: "address",
        units: 3,
        total: 2400,
        currency: "hnl",
        registered_order: null,
        items: [
          { product: "Hoodie Noche", handle: "hoodie-noche", size: "M", quantity: 2, unit_price: 800, total: 1600 },
          { product: "Gorra", handle: "gorra", size: null, quantity: 1, unit_price: 800, total: 800 },
        ],
      },
    ],
    ...overrides,
  }) as unknown as Source

const ask = (name: (typeof DATASET_NAMES)[number], customers = true, from = source()) =>
  readDataset(from, name, { limit: 1000, offset: 0, customers })

describe("the datasets", () => {
  it("count a day's orders without the canceled ones, and leave an unrecorded day empty", async () => {
    const { records } = await ask("days")
    expect(records).toEqual([
      expect.objectContaining({ day: "2026-12-18", visits: 20, orders: 1, sales: 1750, units: 2 }),
      expect.objectContaining({ day: "2026-12-19", visits: null, orders: 1, sales: 500, collected: 0 }),
    ])
  })

  it("say what brought each order, and nothing about the ones that came from a chat", async () => {
    const { records, total } = await ask("orders")
    expect(total).toBe(3)
    expect(records[0]).toMatchObject({ source: "instagram", campaign: "Navidad", visits_before: 3 })
    expect(records[2]).toMatchObject({ source: null, placed_by: "panel" })
    expect(records[0]).not.toHaveProperty("cart_ids")
  })

  it("hand out orders in pages", async () => {
    const page = await readDataset(source(), "orders", { limit: 1, offset: 1, customers: true })
    expect(page.total).toBe(3)
    expect(page.records.map(({ number }) => number)).toEqual([42])
  })

  it("add up sales by source, with the untraced ones apart", async () => {
    const { records } = await ask("sources")
    expect(records).toEqual([
      { source: "instagram", visits: 40, orders: 1, units: 2, sales: 1750, orders_per_visit: 0.025 },
      { source: "sin_rastro", visits: null, orders: 1, units: 1, sales: 500, orders_per_visit: null },
      { source: "directo", visits: 10, orders: 0, units: 0, sales: 0, orders_per_visit: 0 },
    ])
  })

  it("put each product's attention next to its sales and its stock", async () => {
    const { records } = await ask("products")
    expect(records[0]).toMatchObject({
      product: "Hoodie Noche",
      views: 7,
      cart_adds: 5,
      whatsapp_clicks: 1,
      sold_out_taps: 6,
      orders: 2,
      units_sold: 4,
      available: 3,
      value: 2400,
    })
    expect(records[1]).toMatchObject({ product: "Cargo Gris", views: 9, units_sold: 0, value: 0 })
  })

  it("name the sold-out sizes people wanted, with what there is now", async () => {
    const { records } = await ask("sold_out_sizes")
    expect(records).toEqual([
      { product: "Hoodie Noche", size: "L", taps: 6, available: 0, handle: "hoodie-noche" },
      { product: "ya-no-existe", size: "S", taps: 2, available: null, handle: "ya-no-existe" },
    ])
  })

  it("tell the searches that found nothing", async () => {
    expect((await ask("searches")).records).toEqual([
      { search: "corset", times: 5, without_results: 5 },
      { search: "hoodie", times: 3, without_results: 0 },
    ])
  })

  it("give the inventory by product to a program and by size to a table", async () => {
    const answer = await ask("inventory")
    expect(answer.records[0]).toMatchObject({
      title: "Hoodie Noche",
      collection: "Invierno",
      categories: ["Hoodies"],
      tags: ["Original"],
      available: 3,
      value: 2400,
      sold_last_90_days: 2,
      variants: [
        { title: "M", price: 800, available: 3, value: 2400 },
        { title: "L", available: 0, value: 0 },
      ],
    })
    const { rows } = tableOf("inventory", answer)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({
      product: "Hoodie Noche",
      size: "M",
      price: 800,
      stocked: 3,
      value: 2400,
      product_id: "prod_1",
      variant_id: "variant_m",
    })
    // One with no price is worth nothing, not NaN.
    expect(rows[2]).toMatchObject({ product: "Cargo Gris", available: 5, price: null, value: 0 })
  })

  it("write what a cart has in one cell", async () => {
    const answer = await ask("open_carts")
    expect(tableOf("open_carts", answer).rows[0].products).toBe("2 × Hoodie Noche (M); 1 × Gorra")
  })

  it("keep names and phones from whoever may not see them", async () => {
    for (const name of ["orders", "open_carts"] as const) {
      const { records, columns } = await ask(name, false)
      expect(JSON.stringify(records)).not.toMatch(/Ana García|9999-1234|Eva|8888-0000/)
      expect(columns.map(({ key }) => key)).not.toContain("customer_name")
      expect(columns.map(({ key }) => key)).not.toContain("customer_phone")
    }
  })

  it("mark as personal every column a customer could be found by", () => {
    const personal = /(^|_)(customer|phone|email|address)(_|$)|first_name|last_name/
    for (const name of DATASET_NAMES) {
      const { columns, personal: hidden = [] }: Dataset = DATASETS[name]
      const exposed = columns
        .map(({ key }) => key)
        .filter((key) => personal.test(key) && !hidden.includes(key))
      expect([name, exposed]).toEqual([name, []])
    }
  })
})

describe("what each visit did, as a table", () => {
  it("has the time of each step, and the product of the ones that only kept a page", async () => {
    const visit = {
      id: "visit_1",
      started_at: new Date(NOW),
      source: "instagram",
      device: "mobile",
      actions: [
        { at: 0, action: "view", page: "/" },
        { at: 20, action: "view", page: "/products/hoodie-noche" },
        { at: 65, action: "add_to_cart", page: "/store", product: "gorra", quantity: 1 },
      ],
    }
    const { records, total } = await ask(
      "actions",
      true,
      source({ visits: async () => ({ visits: [visit], total: 1 }) })
    )
    expect(total).toBe(1)
    expect(records).toEqual([
      expect.objectContaining({ action: "view", product: null, visit_id: "visit_1" }),
      expect.objectContaining({
        action: "view",
        product: "hoodie-noche",
        at: new Date(NOW + 20_000),
        source: "instagram",
      }),
      expect.objectContaining({ action: "add_to_cart", product: "gorra", quantity: 1 }),
    ])
  })
})

describe("a download", () => {
  const complete = () =>
    source({
      sales: async () => ({
        totals: { sales: 2250, collected: 1750, outstanding: 500, orders: 2, units: 3, average_order: 1125 },
        previous: { sales: 1000, collected: 1000, orders: 1, units: 1, average_order: 1000 },
        canceled_orders: 1,
        customers: { identified: 1, returning: 0 },
      }),
      visits: async () => ({ visits: [], total: 8000 }),
      stock: async () => [],
      traffic: async () => ({
        ...((await source().traffic()) as object),
        totals: { sessions: 50, visitors: 40 },
        previous: { sessions: 25, visitors: 20 },
      }),
    })

  it("of everything as JSON leaves out what is inside something else, and says what was cut", async () => {
    const { filename, type, body } = await buildDownload(complete(), {
      only: null,
      format: "json",
      lang: "es",
      customers: false,
      now: NOW,
    })
    expect(filename).toBe("y2k-datos-2026-12-18-a-2026-12-19.json")
    expect(type).toContain("application/json")
    const data = JSON.parse(String(body))
    expect(data).not.toHaveProperty("order_items")
    expect(data).not.toHaveProperty("actions")
    expect(data.orders).toHaveLength(3)
    expect(data.cut_short).toEqual({ visits: { newest: 5000, total: 8000 } })
    expect(String(body)).not.toContain("Ana García")
  })

  it("of the inventory is named after its own day", async () => {
    const { filename, body } = await buildDownload(complete(), {
      only: "inventory",
      format: "csv",
      lang: "es",
      customers: true,
      now: NOW,
    })
    expect(filename).toBe("y2k-inventario-2026-12-20.csv")
    const [header, first] = String(body).split("\r\n")
    expect(header.startsWith("\uFEFFProducto,Talla,Estado,Colección")).toBe(true)
    expect(first).toContain("Hoodie Noche,M,Publicado,Invierno,Hoodies,Original")
  })

  it("as a workbook opens with what is in it", async () => {
    const { filename, body } = await buildDownload(complete(), {
      only: null,
      format: "xlsx",
      lang: "en",
      customers: true,
      now: NOW,
    })
    expect(filename).toBe("y2k-data-2026-12-18-to-2026-12-19.xlsx")
    expect((body as Buffer).subarray(0, 2).toString()).toBe("PK")
  })
})
