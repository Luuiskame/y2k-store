import { model } from "@medusajs/framework/utils"

/**
 * One visit to the storefront (`Visit` in lib/analytics/visits.ts).
 *
 * No name, phone, email or address: whoever bought is found through the cart
 * or the order, which is where that belongs.
 */
const StatsVisit = model
  .define("stats_visit", {
    id: model.id({ prefix: "visit" }).primaryKey(),
    session_id: model.text(),
    visitor_id: model.text(),
    /** Store-local day it began on, `YYYY-MM-DD`. */
    day: model.text(),
    started_at: model.dateTime(),
    last_seen_at: model.dateTime(),
    source: model.text(),
    medium: model.text().nullable(),
    campaign: model.text().nullable(),
    content: model.text().nullable(),
    device: model.text(),
    country: model.text().nullable(),
    city: model.text().nullable(),
    landing: model.text(),
    last_page: model.text(),
    pages: model.number(),
    new_visitor: model.boolean(),
    logged_in: model.boolean(),
    viewed_product: model.boolean(),
    added_to_cart: model.boolean(),
    reached_checkout: model.boolean(),
    contacted_whatsapp: model.boolean(),
    purchased: model.boolean(),
    cart_id: model.text().nullable(),
    order_id: model.text().nullable(),
    actions: model.json(),
  })
  .indexes([
    { on: ["day"] },
    { on: ["visitor_id"] },
    { on: ["cart_id"], where: "cart_id is not null" },
    { on: ["order_id"], where: "order_id is not null" },
  ])

export default StatsVisit
