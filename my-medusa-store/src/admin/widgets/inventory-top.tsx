import { defineWidgetConfig } from "@medusajs/admin-sdk"

import { MobileInventory } from "../components/mobile/inventory-list"
import { InventoryValueLink } from "../components/store-data/inventory-link"
import { useIsPhone } from "../lib/use-media"
import "../theme/boot"

/**
 * On a phone, stock by product and size with a minus and a plus; Medusa's
 * table below is hidden. On a computer the table is fine, and all there is
 * over it is the way into what the inventory is worth.
 */
const InventoryTopWidget = () =>
  useIsPhone() ? <MobileInventory /> : <InventoryValueLink />

export const config = defineWidgetConfig({
  zone: "inventory_item.list.before",
})

export default InventoryTopWidget
