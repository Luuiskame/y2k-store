import {
  WorkflowResponse,
  createWorkflow,
  transform,
} from "@medusajs/framework/workflows-sdk"
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"

import type { NewProduct } from "../../lib/product-editor"
import { openingLevelsStep, prepareNewProductStep } from "./steps"

/**
 * A new garment with how many there are of each size. Medusa's own form
 * creates the product and leaves its units for another screen, so one made
 * there is sold out until somebody fills that in. If the units cannot be
 * written the product is taken back too.
 */
export const createProductWithStockWorkflow = createWorkflow(
  "create-product-with-stock",
  function (input: NewProduct) {
    const prepared = prepareNewProductStep(input)

    const productsInput = transform({ prepared }, ({ prepared }) => ({
      products: [prepared.product],
    }))
    const products = createProductsWorkflow.runAsStep({ input: productsInput as any })

    const openingInput = transform(
      { input, prepared, products },
      ({ input, prepared, products }) => ({
        variant_ids: products[0].variants.map((variant) => variant.id),
        sizes: input.sizes,
        location_id: prepared.location_id,
      })
    )
    const levels = openingLevelsStep(openingInput)

    const levelsInput = transform({ levels }, ({ levels }) => ({
      inventory_levels: levels,
    }))
    createInventoryLevelsWorkflow.runAsStep({ input: levelsInput })

    const result = transform({ products }, ({ products }) => ({
      id: products[0].id,
      title: products[0].title,
    }))

    return new WorkflowResponse(result)
  }
)
