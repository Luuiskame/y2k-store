import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  InventoryEvents,
  ProductVariantWorkflowEvents,
  ProductWorkflowEvents,
} from "@medusajs/framework/utils"

import { scheduleStorefrontRefresh } from "../lib/storefront-refresh"

/**
 * Keeps what the storefront says in step with what happens here: the sizes
 * left on a card, its photos, its price. Any of these events means the
 * storefront's copy of the catalog is old; which one it was makes no
 * difference, since the copy is dropped whole (lib/storefront-refresh.ts).
 */
export default async function storefrontRefreshHandler({
  container,
}: SubscriberArgs<unknown>) {
  scheduleStorefrontRefresh(container.resolve(ContainerRegistrationKeys.LOGGER))
}

export const config: SubscriberConfig = {
  event: [
    // Stock. A sale reserves units and a cancellation gives them back, and
    // both land here too, not only the counts typed in the admin.
    InventoryEvents.INVENTORY_LEVEL_CREATED,
    InventoryEvents.INVENTORY_LEVEL_UPDATED,
    InventoryEvents.INVENTORY_LEVEL_DELETED,
    ProductWorkflowEvents.CREATED,
    ProductWorkflowEvents.UPDATED,
    ProductWorkflowEvents.DELETED,
    // A size added or removed, or its price.
    ProductVariantWorkflowEvents.CREATED,
    ProductVariantWorkflowEvents.UPDATED,
    ProductVariantWorkflowEvents.DELETED,
    // The card style of the whole store is kept on the store (lib/card-photos.ts).
    "store.store.updated",
  ],
}
