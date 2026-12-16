import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"

import { ProductCardPhotos } from "../components/card-photos/product-box"
import "../theme/boot"

/** On a product: which photo is the woman's and how the store shows both. */
const ProductCardPhotosWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => (
  // Going from one product to another must not carry over what was not saved.
  <ProductCardPhotos key={product.id} product={product} />
)

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductCardPhotosWidget
