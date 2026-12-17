import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"

import { ProductStock } from "../components/products/product-stock"
import { useIsPhone } from "../lib/use-media"
import "../theme/boot"

/**
 * On a phone, the price and the units of a product at the top of its page.
 * On a computer, nothing: Medusa's tables are fine there.
 */
const ProductStockWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) =>
  // Going from one product to another must not carry over what was not saved.
  useIsPhone() ? <ProductStock key={product.id} product={product} /> : null

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ProductStockWidget
