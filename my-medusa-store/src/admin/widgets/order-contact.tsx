import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"

import { OrderContact } from "../components/orders/order-contact"
import { ShippingCard } from "../components/orders/shipping-card"
import "../theme/boot"

/**
 * First thing on an order: the customer, WhatsApp, and what is left to do;
 * under it, the address for the delivery company's form and the printed
 * guide. One widget for both, so they always come in this order (two widgets
 * in one zone come in whatever order Medusa finds them).
 */
const OrderContactWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => (
  <>
    <OrderContact order={order} />
    <ShippingCard order={order} />
  </>
)

export const config = defineWidgetConfig({
  zone: "order.details.before",
})

export default OrderContactWidget
