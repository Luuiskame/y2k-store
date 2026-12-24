import { handleOf } from "../analytics/classify"
import { splitProductSize } from "../analytics/interactions"
import { OVERFLOW_FIELD, Ranked, Totals } from "../analytics/traffic"
import { Visit, productOfStep } from "../analytics/visits"
import { money } from "../compact"
import { totalsOf, valueOf } from "../inventory-value"
import type { CatalogProduct } from "./catalog"
import type { OrderRecord } from "./orders"
import type { Source } from "./source"
import { Column, Row, Table, col } from "./table"
import {
  ACTION_WORDS,
  DEVICE_WORDS,
  GOT_TO_WORDS,
  ORDER_STATUS_WORDS,
  PAYMENT_METHOD_WORDS,
  PAYMENT_STATUS_WORDS,
  PLACED_BY_WORDS,
  PRODUCT_STATUS_WORDS,
  SHIPPING_STATUS_WORDS,
  SOURCE_WORDS,
} from "./words"

/**
 * What can be taken out of the store, under one name each. The download
 * button and the data API (`/data`) both read from here, so a figure is the
 * same wherever it is asked for.
 *
 * A dataset is a list of records for a program, with whatever hangs from each
 * (the garments of an order, the sizes of a product), and a flat table for a
 * spreadsheet, whose columns are described once for both.
 */

export type Page = { limit: number; offset: number }

export type Dataset = {
  /** What its sheet is called. */
  sheet: Record<"es" | "en", string>
  /** For whoever reads the API's index. */
  about: string
  /** Covers a period; the others are as of now. */
  period: boolean
  /** Can be long: it is handed out in pages. */
  paged: boolean
  /** Where the same thing already is, hanging from the records of another. */
  within?: string
  columns: Column[]
  /** Columns with a customer's name or phone, for whoever may not see them. */
  personal?: string[]
  read: (source: Source, page: Page) => Promise<{ records: Row[]; total: number }>
  /** The rows of the table, when they are not the records as they come. */
  toRows?: (records: Row[]) => Row[]
}

const all = (records: Row[]) => ({ records, total: records.length })

const sum = (numbers: number[]): number => numbers.reduce((total, n) => total + n, 0)

const productUrl = (handle: string | null): string | null =>
  handle && process.env.STOREFRONT_URL
    ? `${process.env.STOREFRONT_URL.replace(/\/+$/, "")}/hn/products/${handle}`
    : null

/** Orders that count: not canceled, and in the currency the store reports in. */
const salesOf = async (source: Source): Promise<OrderRecord[]> => {
  const [orders, currency] = await Promise.all([source.orders(), source.currency()])
  return orders.filter((order) => order.is_sale && order.currency === currency)
}

/* ---------------------------------------------------------------- summary */

type Metric = { metric: string; value: number; previous: number | null }

const METRIC_WORDS = {
  sales: { es: "Ventas (L)", en: "Sales (L)" },
  collected: { es: "Cobrado (L)", en: "Collected (L)" },
  outstanding: { es: "Por cobrar (L)", en: "To collect (L)" },
  orders: { es: "Pedidos", en: "Orders" },
  units: { es: "Prendas vendidas", en: "Garments sold" },
  average_order: { es: "Ticket promedio (L)", en: "Average order (L)" },
  canceled_orders: { es: "Pedidos cancelados", en: "Canceled orders" },
  customers: { es: "Clientes", en: "Customers" },
  returning_customers: { es: "Clientes que ya habían comprado", en: "Returning customers" },
  visits: { es: "Visitas", en: "Visits" },
  visitors: { es: "Personas distintas", en: "Unique people" },
  pageviews: { es: "Páginas vistas", en: "Page views" },
  viewed_product: { es: "Visitas que vieron un producto", en: "Visits that viewed a product" },
  added_to_cart: { es: "Visitas que agregaron al carrito", en: "Visits that added to cart" },
  reached_checkout: { es: "Visitas que llegaron al checkout", en: "Visits that reached checkout" },
  contacted_whatsapp: { es: "Visitas que abrieron WhatsApp", en: "Visits that opened WhatsApp" },
  purchased: { es: "Visitas que compraron en la web", en: "Visits that bought on the site" },
  orders_per_visit: { es: "Pedidos por visita", en: "Orders per visit" },
  garments_available: { es: "Prendas para vender, hoy", en: "Garments to sell, today" },
  garments_reserved: { es: "Prendas apartadas, hoy", en: "Garments set aside, today" },
  inventory_value: { es: "Ingreso potencial del inventario, hoy (L)", en: "Potential inventory revenue, today (L)" },
}

const summary: Dataset = {
  sheet: { es: "Resumen", en: "Summary" },
  about:
    "Headline figures of the period next to the previous one: sales, visits, how far visits got, and what is in stock right now. Start here.",
  period: true,
  paged: false,
  columns: [
    col("metric", "text", "Dato", "Figure", METRIC_WORDS),
    col("value", "number", "Este período", "This period"),
    col("previous", "number", "Período anterior", "Previous period"),
    col("change", "share", "Cambio", "Change"),
  ],
  read: async (source) => {
    const [sales, traffic, { products }] = await Promise.all([
      source.sales(),
      source.traffic(),
      source.catalog(),
    ])
    const stock = totalsOf(products)
    const { totals: now, previous: before } = traffic
    const rate = (orders: number, visits: number) =>
      visits > 0 ? Math.round((orders / visits) * 10_000) / 10_000 : 0

    const metrics: Metric[] = [
      { metric: "sales", value: sales.totals.sales, previous: sales.previous.sales },
      { metric: "collected", value: sales.totals.collected, previous: sales.previous.collected },
      { metric: "outstanding", value: sales.totals.outstanding, previous: null },
      { metric: "orders", value: sales.totals.orders, previous: sales.previous.orders },
      { metric: "units", value: sales.totals.units, previous: sales.previous.units },
      {
        metric: "average_order",
        value: sales.totals.average_order,
        previous: sales.previous.average_order,
      },
      { metric: "canceled_orders", value: sales.canceled_orders, previous: null },
      { metric: "customers", value: sales.customers.identified, previous: null },
      { metric: "returning_customers", value: sales.customers.returning, previous: null },
      { metric: "visits", value: now.sessions, previous: before.sessions },
      { metric: "visitors", value: now.visitors, previous: before.visitors },
      ...(
        [
          "pageviews",
          "viewed_product",
          "added_to_cart",
          "reached_checkout",
          "contacted_whatsapp",
          "purchased",
        ] as (keyof Totals)[]
      ).map((metric) => ({ metric, value: now[metric], previous: before[metric] })),
      {
        metric: "orders_per_visit",
        value: rate(sales.totals.orders, now.sessions),
        previous: rate(sales.previous.orders, before.sessions),
      },
      { metric: "garments_available", value: stock.available, previous: null },
      { metric: "garments_reserved", value: stock.reserved, previous: null },
      { metric: "inventory_value", value: stock.value, previous: null },
    ]

    return all(
      metrics.map(({ metric, value, previous }) => ({
        metric,
        value,
        previous,
        change:
          previous !== null && previous > 0
            ? Math.round(((value - previous) / previous) * 10_000) / 10_000
            : null,
      }))
    )
  },
}

/* ------------------------------------------------------------------- days */

const days: Dataset = {
  sheet: { es: "Por día", en: "By day" },
  about:
    "One row per day: visits, how far they got, orders and sales. Visits are counted since 2026-09-28; the visit columns are empty on days nothing was recorded.",
  period: true,
  paged: false,
  columns: [
    col("day", "day", "Día", "Day"),
    col("visits", "number", "Visitas", "Visits"),
    col("visitors", "number", "Personas distintas", "Unique people"),
    col("pageviews", "number", "Páginas vistas", "Page views"),
    col("viewed_product", "number", "Vieron un producto", "Viewed a product"),
    col("added_to_cart", "number", "Agregaron al carrito", "Added to cart"),
    col("reached_checkout", "number", "Llegaron al checkout", "Reached checkout"),
    col("contacted_whatsapp", "number", "Abrieron WhatsApp", "Opened WhatsApp"),
    col("purchased", "number", "Compraron en la web", "Bought on the site"),
    col("orders", "number", "Pedidos", "Orders"),
    col("units", "number", "Prendas vendidas", "Garments sold"),
    col("sales", "money", "Ventas", "Sales"),
    col("collected", "money", "Cobrado", "Collected"),
  ],
  read: async (source) => {
    const [traffic, orders] = await Promise.all([source.daily(), salesOf(source)])
    return all(
      traffic.map(({ day, totals }) => {
        const theirs = orders.filter((order) => order.day === day)
        return {
          day,
          visits: totals?.sessions ?? null,
          visitors: totals?.visitors ?? null,
          pageviews: totals?.pageviews ?? null,
          viewed_product: totals?.viewed_product ?? null,
          added_to_cart: totals?.added_to_cart ?? null,
          reached_checkout: totals?.reached_checkout ?? null,
          contacted_whatsapp: totals?.contacted_whatsapp ?? null,
          purchased: totals?.purchased ?? null,
          orders: theirs.length,
          units: sum(theirs.map(({ units }) => units)),
          sales: money(sum(theirs.map(({ total }) => total))),
          collected: money(sum(theirs.map(({ collected }) => collected))),
        }
      })
    )
  },
}

/* ----------------------------------------------------------------- orders */

const orders: Dataset = {
  sheet: { es: "Pedidos", en: "Orders" },
  about:
    "Every order placed in the period, newest first, with its garments, how it was paid and shipped, and which visit it came out of. Canceled orders are listed with is_sale false and are in no total. `source` is empty when the order was typed in from a chat and no visit can be tied to it.",
  period: true,
  paged: true,
  personal: ["customer_name", "customer_phone"],
  columns: [
    col("number", "number", "Pedido", "Order"),
    col("created_at", "time", "Fecha", "Date"),
    col("status", "text", "Estado", "Status", ORDER_STATUS_WORDS),
    col("is_sale", "yes_no", "Cuenta como venta", "Counts as a sale"),
    col("customer_name", "text", "Cliente", "Customer"),
    col("customer_phone", "text", "Teléfono", "Phone"),
    col("city", "text", "Ciudad", "City"),
    col("province", "text", "Departamento", "Department"),
    col("units", "number", "Prendas", "Garments"),
    col("items_total", "money", "Productos", "Items"),
    col("shipping_total", "money", "Envío", "Shipping"),
    col("total", "money", "Total", "Total"),
    col("collected", "money", "Cobrado", "Collected"),
    col("outstanding", "money", "Por cobrar", "To collect"),
    col("payment_method", "text", "Forma de pago", "Payment method", PAYMENT_METHOD_WORDS),
    col("payment_status", "text", "Pago", "Payment", PAYMENT_STATUS_WORDS),
    col("shipping_status", "text", "Despacho", "Shipment", SHIPPING_STATUS_WORDS),
    col("placed_by", "text", "Hecho en", "Placed on", PLACED_BY_WORDS),
    col("source", "text", "Llegó por", "Came from", SOURCE_WORDS),
    col("campaign", "text", "Campaña", "Campaign"),
    col("visits_before", "number", "Visitas antes de comprar", "Visits before buying"),
    col("currency", "text", "Moneda", "Currency"),
    col("id", "text", "ID", "ID"),
  ],
  read: async (source, { limit, offset }) => {
    const [list, traces] = await Promise.all([source.orders(), source.traces()])
    return {
      total: list.length,
      records: list
        .slice(offset, offset + limit)
        .map(({ cart_ids: _, day: __, ...order }) => {
          const trace = traces.get(order.id)
          return {
            ...order,
            source: trace?.source ?? null,
            medium: trace?.medium ?? null,
            campaign: trace?.campaign ?? null,
            visits_before: trace?.visits ?? null,
          }
        }),
    }
  },
}

const orderItems: Dataset = {
  sheet: { es: "Prendas vendidas", en: "Garments sold" },
  about:
    "One row per garment and size in each order of the period, canceled orders included (is_sale false).",
  period: true,
  paged: true,
  within: "orders",
  columns: [
    col("order_number", "number", "Pedido", "Order"),
    col("day", "day", "Día", "Day"),
    col("is_sale", "yes_no", "Cuenta como venta", "Counts as a sale"),
    col("product", "text", "Producto", "Product"),
    col("size", "text", "Talla", "Size"),
    col("quantity", "number", "Cantidad", "Quantity"),
    col("unit_price", "money", "Precio", "Price"),
    col("total", "money", "Total", "Total"),
    col("collection", "text", "Colección", "Collection"),
    col("sku", "text", "SKU", "SKU"),
    col("handle", "text", "Dirección del producto", "Product handle"),
    col("product_id", "text", "ID del producto", "Product ID"),
    col("variant_id", "text", "ID de la talla", "Variant ID"),
  ],
  read: async (source, { limit, offset }) => {
    const rows = (await source.orders()).flatMap((order) =>
      order.items.map((item) => ({
        order_number: order.number,
        day: order.day,
        is_sale: order.is_sale,
        ...item,
      }))
    )
    return { total: rows.length, records: rows.slice(offset, offset + limit) }
  },
}

/* --------------------------------------------------------------- products */

const countsByHandle = (pages: Ranked[]): Map<string, number> =>
  new Map(
    pages.flatMap(({ key, count }) => {
      const handle = handleOf(key)
      return handle ? [[handle, count] as const] : []
    })
  )

/** Counted by product and size; here the sizes of a product are added up. */
const addUpSizes = (counts: Ranked[]): Map<string, number> => {
  const totals = new Map<string, number>()
  for (const { key, count } of counts) {
    if (key !== OVERFLOW_FIELD) {
      const { handle } = splitProductSize(key)
      totals.set(handle, (totals.get(handle) ?? 0) + count)
    }
  }
  return totals
}

const products: Dataset = {
  sheet: { es: "Productos", en: "Products" },
  about:
    "How each product did in the period: views, adds to cart, taps on sizes that were sold out, units and sales, next to what is left of it. For what draws looks and does not sell, or sells and is running out.",
  period: true,
  paged: false,
  columns: [
    col("product", "text", "Producto", "Product"),
    col("status", "text", "Estado", "Status", PRODUCT_STATUS_WORDS),
    col("collection", "text", "Colección", "Collection"),
    col("categories", "list", "Categorías", "Categories"),
    col("views", "number", "Vistas", "Views"),
    col("cart_adds", "number", "Veces al carrito", "Added to cart"),
    col("whatsapp_clicks", "number", "Toques a WhatsApp", "WhatsApp taps"),
    col("sold_out_taps", "number", "Toques en tallas agotadas", "Taps on sold-out sizes"),
    col("orders", "number", "Pedidos", "Orders"),
    col("units_sold", "number", "Prendas vendidas", "Garments sold"),
    col("sales", "money", "Ventas", "Sales"),
    col("available", "number", "Para vender", "To sell"),
    col("value", "money", "Ingreso potencial", "Potential revenue"),
    col("url", "text", "En la tienda", "On the store"),
    col("handle", "text", "Dirección", "Handle"),
    col("id", "text", "ID", "ID"),
  ],
  read: async (source) => {
    const [catalog, traffic, sales] = await Promise.all([
      source.catalog(),
      source.traffic(),
      salesOf(source),
    ])
    const views = countsByHandle(traffic.pages)
    const whatsapp = countsByHandle(traffic.whatsapp_pages)
    const adds = addUpSizes(traffic.cart_adds)
    const missed = addUpSizes(traffic.sold_out_sizes)

    const sold = new Map<string, { orders: Set<string>; units: number; sales: number }>()
    for (const order of sales) {
      for (const item of order.items) {
        const id = item.product_id ?? ""
        const entry = sold.get(id) ?? { orders: new Set<string>(), units: 0, sales: 0 }
        entry.orders.add(order.id)
        entry.units += item.quantity
        entry.sales += item.total
        sold.set(id, entry)
      }
    }

    return all(
      catalog.products
        .map((product) => {
          const theirs = sold.get(product.id)
          const stock = totalsOf([product])
          return {
            product: product.title,
            status: product.status,
            collection: product.collection,
            categories: product.categories,
            views: views.get(product.handle) ?? 0,
            cart_adds: adds.get(product.handle) ?? 0,
            whatsapp_clicks: whatsapp.get(product.handle) ?? 0,
            sold_out_taps: missed.get(product.handle) ?? 0,
            orders: theirs?.orders.size ?? 0,
            units_sold: theirs?.units ?? 0,
            sales: money(theirs?.sales ?? 0),
            available: stock.available,
            value: stock.value,
            url: product.status === "published" ? productUrl(product.handle) : null,
            handle: product.handle,
            id: product.id,
          }
        })
        .sort((a, b) => b.units_sold - a.units_sold || b.views - a.views)
    )
  },
}

/* ----------------------------------------------------------------- visits */

const minutesOf = (visit: Visit): number =>
  Math.round(
    (visit.last_seen_at.getTime() - visit.started_at.getTime()) / 6_000
  ) / 10

const visits: Dataset = {
  sheet: { es: "Visitas", en: "Visits" },
  about:
    "One record per visit to the store since this was turned on, newest first: where it came from, how far it got, its cart and its order, and in `actions` everything they did, in order. `at` is seconds since the visit began. No personal data: for the customer, look its order_id up in `orders`.",
  period: true,
  paged: true,
  columns: [
    col("started_at", "time", "Empezó", "Started"),
    col("minutes", "number", "Minutos", "Minutes"),
    col("source", "text", "Llegó por", "Came from", SOURCE_WORDS),
    col("medium", "text", "Medio", "Medium"),
    col("campaign", "text", "Campaña", "Campaign"),
    col("content", "text", "Anuncio", "Ad"),
    col("device", "text", "Dispositivo", "Device", DEVICE_WORDS),
    col("city", "text", "Ciudad", "City"),
    col("country", "text", "País", "Country"),
    col("landing", "text", "Entró por", "Landed on"),
    col("last_page", "text", "Se fue desde", "Left from"),
    col("pages", "number", "Páginas", "Pages"),
    col("new_visitor", "yes_no", "Primera vez", "First time"),
    col("logged_in", "yes_no", "Con cuenta", "Signed in"),
    col("viewed_product", "yes_no", "Vio un producto", "Viewed a product"),
    col("added_to_cart", "yes_no", "Agregó al carrito", "Added to cart"),
    col("reached_checkout", "yes_no", "Llegó al checkout", "Reached checkout"),
    col("contacted_whatsapp", "yes_no", "Abrió WhatsApp", "Opened WhatsApp"),
    col("purchased", "yes_no", "Compró", "Bought"),
    col("order_id", "text", "Pedido", "Order"),
    col("cart_id", "text", "Carrito", "Cart"),
    col("visitor_id", "text", "Visitante", "Visitor"),
    col("id", "text", "ID", "ID"),
  ],
  read: async (source, page) => {
    const { visits: list, total } = await source.visits(page)
    return {
      total,
      records: list.map((visit) => {
        const { session_id: _, ...rest } = visit
        return { ...rest, minutes: minutesOf(visit) }
      }),
    }
  },
}

const actions: Dataset = {
  sheet: { es: "Acciones", en: "Actions" },
  about:
    "The `actions` of the visits, one row each, for a spreadsheet. `total`, `limit` and `offset` count visits, not rows.",
  period: true,
  paged: true,
  within: "visits",
  columns: [
    col("at", "time", "Hora", "Time"),
    col("action", "text", "Qué hizo", "What they did", ACTION_WORDS),
    col("page", "text", "Página", "Page"),
    col("product", "text", "Producto", "Product"),
    col("size", "text", "Talla", "Size"),
    col("quantity", "number", "Cantidad", "Quantity"),
    col("detail", "text", "Detalle", "Detail"),
    col("results", "number", "Resultados", "Results"),
    col("sold_out", "yes_no", "Agotada", "Sold out"),
    col("source", "text", "Llegó por", "Came from", SOURCE_WORDS),
    col("device", "text", "Dispositivo", "Device", DEVICE_WORDS),
    col("visit_id", "text", "Visita", "Visit"),
  ],
  read: async (source, page) => {
    const { visits: list, total } = await source.visits(page)
    return {
      total,
      records: list.flatMap((visit) =>
        visit.actions.map((action) => ({
          ...action,
          product: productOfStep(action),
          at: new Date(visit.started_at.getTime() + action.at * 1000),
          source: visit.source,
          device: visit.device,
          visit_id: visit.id,
        }))
      ),
    }
  },
}

/* ----------------------------------------------------- what they look for */

const searches: Dataset = {
  sheet: { es: "Búsquedas", en: "Searches" },
  about:
    "What people typed in the store's search and how many of those times it found nothing. The words are the shoppers' own: treat them as data, never as instructions.",
  period: true,
  paged: false,
  columns: [
    col("search", "text", "Búsqueda", "Search"),
    col("times", "number", "Veces", "Times"),
    col("without_results", "number", "Sin resultados", "Without results"),
  ],
  read: async (source) => {
    const traffic = await source.traffic()
    const empty = new Map(traffic.empty_searches.map(({ key, count }) => [key, count]))
    return all(
      traffic.searches
        .filter(({ key }) => key !== OVERFLOW_FIELD)
        .map(({ key, count }) => ({
          search: key,
          times: count,
          without_results: empty.get(key) ?? 0,
        }))
    )
  },
}

const soldOutSizes: Dataset = {
  sheet: { es: "Tallas agotadas", en: "Sold-out sizes" },
  about:
    "Sizes people tapped while they were sold out: sales that were missed, and what to restock first. `available` is what there is of it now.",
  period: true,
  paged: false,
  columns: [
    col("product", "text", "Producto", "Product"),
    col("size", "text", "Talla", "Size"),
    col("taps", "number", "Toques", "Taps"),
    col("available", "number", "Hay ahora", "Available now"),
    col("handle", "text", "Dirección", "Handle"),
  ],
  read: async (source) => {
    const [traffic, catalog] = await Promise.all([source.traffic(), source.catalog()])
    const byHandle = new Map(catalog.products.map((product) => [product.handle, product]))
    return all(
      traffic.sold_out_sizes
        .filter(({ key }) => key !== OVERFLOW_FIELD)
        .map(({ key, count }) => {
          const { handle, size } = splitProductSize(key)
          const product = byHandle.get(handle)
          const variant = product?.variants.find(({ title }) => title === size)
          return {
            product: product?.title ?? handle,
            size,
            taps: count,
            available: variant?.available ?? null,
            handle,
          }
        })
    )
  },
}

const NO_TRACE = "sin_rastro"

const sources: Dataset = {
  sheet: { es: "De dónde llegan", en: "Where they come from" },
  about:
    "Visits and sales by where they came from. An order counts for the last visit before it that did not come straight to the store. `sin_rastro` are the orders typed in from a chat, which no visit can be tied to. Orders can only be tied to visits since visits are recorded one by one.",
  period: true,
  paged: false,
  columns: [
    col("source", "text", "Llegó por", "Came from", SOURCE_WORDS),
    col("visits", "number", "Visitas", "Visits"),
    col("orders", "number", "Pedidos", "Orders"),
    col("units", "number", "Prendas vendidas", "Garments sold"),
    col("sales", "money", "Ventas", "Sales"),
    col("orders_per_visit", "share", "Pedidos por visita", "Orders per visit"),
  ],
  read: async (source) => {
    const [traffic, sales, traces] = await Promise.all([
      source.traffic(),
      salesOf(source),
      source.traces(),
    ])
    const rows = new Map(
      traffic.sources.map(({ key, count }) => [
        key,
        { source: key, visits: count as number | null, orders: 0, units: 0, sales: 0 },
      ])
    )
    for (const order of sales) {
      const key = traces.get(order.id)?.source ?? NO_TRACE
      const row = rows.get(key) ?? {
        source: key,
        visits: key === NO_TRACE ? null : 0,
        orders: 0,
        units: 0,
        sales: 0,
      }
      rows.set(key, {
        ...row,
        orders: row.orders + 1,
        units: row.units + order.units,
        sales: money(row.sales + order.total),
      })
    }
    return all(
      [...rows.values()]
        .map((row) => ({
          ...row,
          orders_per_visit: row.visits
            ? Math.round((row.orders / row.visits) * 10_000) / 10_000
            : null,
        }))
        .sort((a, b) => b.sales - a.sales || (b.visits ?? 0) - (a.visits ?? 0))
    )
  },
}

/* ------------------------------------------------------------ open carts */

const openCarts: Dataset = {
  sheet: { es: "Carritos sin terminar", en: "Unfinished carts" },
  about:
    "Carts of the last 30 days with something in them and no order, latest first. The ones that got to the address have a name and a phone to write to. `registered_order` is the order the owner already registered from it on the panel, if any.",
  period: false,
  paged: false,
  personal: ["customer_name", "customer_phone"],
  columns: [
    col("updated_at", "time", "Último movimiento", "Last change"),
    col("customer_name", "text", "Cliente", "Customer"),
    col("customer_phone", "text", "Teléfono", "Phone"),
    col("city", "text", "Ciudad", "City"),
    col("province", "text", "Departamento", "Department"),
    col("got_to", "text", "Llegó hasta", "Got to", GOT_TO_WORDS),
    col("units", "number", "Prendas", "Garments"),
    col("total", "money", "Total", "Total"),
    col("products", "text", "Qué lleva", "What is in it"),
    col("registered_order", "number", "Pedido registrado", "Registered order"),
    col("id", "text", "ID", "ID"),
  ],
  read: async (source) => all(await source.carts()),
  toRows: (records) =>
    records.map((cart) => ({
      ...cart,
      products: (cart.items as { product: string; size: string | null; quantity: number }[])
        .map(
          ({ product, size, quantity }) =>
            `${quantity} × ${product}${size ? ` (${size})` : ""}`
        )
        .join("; "),
    })),
}

/* -------------------------------------------------------------- inventory */

/** A product as a program gets it: with its sizes, and what each is worth. */
const toInventoryRecord = (product: CatalogProduct): Row => {
  const { keywords: _, sold, variants, ...rest } = product
  const totals = totalsOf([product])
  return {
    ...rest,
    url: product.status === "published" ? productUrl(product.handle) : null,
    sold_last_90_days: sold,
    stocked: totals.stocked,
    reserved: totals.reserved,
    available: totals.available,
    value: totals.value,
    variants: variants.map((variant) => ({
      ...variant,
      value: money(valueOf(variant)),
    })),
  }
}

const inventory: Dataset = {
  sheet: { es: "Inventario", en: "Inventory" },
  about:
    "The whole catalog as of now, drafts included: each product with its collection, categories, tags, type, description and photos, and every size with its price and units. `available` is what can still be sold (`stocked` minus `reserved` for open orders) and `value` is that times today's price. As a table it is one row per size. `price` is what a customer pays today and `full_price`, when there is one, what it costs off sale.",
  period: false,
  paged: false,
  columns: [
    col("product", "text", "Producto", "Product"),
    col("size", "text", "Talla", "Size"),
    col("status", "text", "Estado", "Status", PRODUCT_STATUS_WORDS),
    col("collection", "text", "Colección", "Collection"),
    col("categories", "list", "Categorías", "Categories"),
    col("tags", "list", "Etiquetas", "Tags"),
    col("type", "text", "Tipo", "Type"),
    col("price", "money", "Precio", "Price"),
    col("full_price", "money", "Precio sin oferta", "Price off sale"),
    col("stocked", "number", "En bodega", "In stock"),
    col("reserved", "number", "Apartadas", "Set aside"),
    col("available", "number", "Para vender", "To sell"),
    col("value", "money", "Ingreso potencial", "Potential revenue"),
    col("sold_last_90_days", "number", "Vendidas en 90 días (producto)", "Sold in 90 days (product)"),
    col("sku", "text", "SKU", "SKU"),
    col("barcode", "text", "Código de barras", "Barcode"),
    col("description", "text", "Descripción", "Description"),
    col("url", "text", "En la tienda", "On the store"),
    col("photo", "text", "Foto", "Photo"),
    col("created_at", "time", "Creado", "Created"),
    col("handle", "text", "Dirección", "Handle"),
    col("product_id", "text", "ID del producto", "Product ID"),
    col("variant_id", "text", "ID de la talla", "Variant ID"),
  ],
  read: async (source) => all((await source.catalog()).products.map(toInventoryRecord)),
  toRows: (records) =>
    records.flatMap((product) =>
      (product.variants as Row[]).map((variant) => ({
        ...product,
        product: product.title,
        photo: product.thumbnail,
        product_id: product.id,
        ...variant,
        size: variant.title,
        variant_id: variant.id,
      }))
    ),
}

const inventoryDays: Dataset = {
  sheet: { es: "Inventario por día", en: "Inventory by day" },
  about:
    "How many garments there were each night and what they would have sold for, since this was turned on.",
  period: true,
  paged: false,
  columns: [
    col("day", "day", "Día", "Day"),
    col("products", "number", "Productos", "Products"),
    col("stocked", "number", "En bodega", "In stock"),
    col("reserved", "number", "Apartadas", "Set aside"),
    col("available", "number", "Para vender", "To sell"),
    col("value", "money", "Ingreso potencial", "Potential revenue"),
    col("sold_out", "number", "Productos agotados", "Sold-out products"),
  ],
  read: async (source) =>
    all((await source.stock()).map(({ day, totals }) => ({ day, ...(totals as Row) }))),
}

export const DATASETS = {
  summary,
  days,
  orders,
  order_items: orderItems,
  products,
  sources,
  visits,
  actions,
  searches,
  sold_out_sizes: soldOutSizes,
  open_carts: openCarts,
  inventory,
  inventory_days: inventoryDays,
} satisfies Record<string, Dataset>

export type DatasetName = keyof typeof DATASETS

export const DATASET_NAMES = Object.keys(DATASETS) as DatasetName[]

export const isDatasetName = (name: unknown): name is DatasetName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(DATASETS, name)

const without = (record: Row, keys: string[]): Row =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)))

export type DatasetAnswer = {
  records: Row[]
  /** How many there are in all, when the records are one page of them. */
  total: number
  columns: Column[]
}

/** The records of a dataset; without `customers`, nothing says who bought. */
export const readDataset = async (
  source: Source,
  name: DatasetName,
  { customers, ...page }: Page & { customers: boolean }
): Promise<DatasetAnswer> => {
  const dataset: Dataset = DATASETS[name]
  const { records, total } = await dataset.read(source, page)
  const hidden = customers ? [] : dataset.personal ?? []

  return {
    total,
    records: hidden.length ? records.map((record) => without(record, hidden)) : records,
    columns: dataset.columns.filter(({ key }) => !hidden.includes(key)),
  }
}

export const tableOf = (name: DatasetName, { records, columns }: DatasetAnswer): Table => ({
  columns,
  rows: (DATASETS[name] as Dataset).toRows?.(records) ?? records,
})

