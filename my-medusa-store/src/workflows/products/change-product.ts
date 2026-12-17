import {
  WorkflowResponse,
  createWorkflow,
  transform,
  when,
} from "@medusajs/framework/workflows-sdk"
import {
  createInventoryLevelsWorkflow,
  createProductVariantsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductOptionsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"

import {
  ChangeProductInput,
  keepOptionValuesStep,
  openingLevelsStep,
  planProductChangesStep,
} from "./steps"

/**
 * The units, new sizes and price of a product, saved together from a phone.
 *
 * Prices go last on purpose. When a step fails Medusa undoes the ones before
 * it, and what it does to undo a price update (`updatePriceSetsStep` in
 * 2.13.1) is save the price sets it read without their prices, which deletes
 * them all. With nothing after it, it never has to be undone.
 */
export const changeProductWorkflow = createWorkflow(
  "change-product",
  function (input: ChangeProductInput) {
    const plan = planProductChangesStep(input)

    when({ plan }, ({ plan }) => plan.levels.update.length > 0).then(function () {
      const updates = transform({ plan }, ({ plan }) => ({
        updates: plan.levels.update,
      }))
      updateInventoryLevelsWorkflow.runAsStep({ input: updates })
    })

    when({ plan }, ({ plan }) => plan.levels.create.length > 0).then(function () {
      const creates = transform({ plan }, ({ plan }) => ({
        inventory_levels: plan.levels.create,
      }))
      createInventoryLevelsWorkflow.runAsStep({ input: creates })
    })

    when({ plan }, ({ plan }) => !!plan.new_sizes).then(function () {
      const before = transform({ plan }, ({ plan }) => ({
        option_id: plan.new_sizes!.option_id,
        values: plan.new_sizes!.values_before,
      }))
      keepOptionValuesStep(before)

      const optionInput = transform({ plan }, ({ plan }) => ({
        selector: { id: plan.new_sizes!.option_id },
        update: { values: plan.new_sizes!.option_values },
      }))
      updateProductOptionsWorkflow.runAsStep({ input: optionInput })

      const variantsInput = transform({ plan }, ({ plan }) => ({
        product_variants: plan.new_sizes!.variants,
      }))
      const variants = createProductVariantsWorkflow.runAsStep({
        input: variantsInput as any,
      })

      const openingInput = transform({ plan, variants }, ({ plan, variants }) => ({
        variant_ids: variants.map((variant) => variant.id),
        sizes: plan.new_sizes!.sizes,
        location_id: plan.new_sizes!.location_id,
      }))
      const levels = openingLevelsStep(openingInput)

      const levelsInput = transform({ levels }, ({ levels }) => ({
        inventory_levels: levels,
      }))
      createInventoryLevelsWorkflow
        .runAsStep({ input: levelsInput })
        .config({ name: "create-levels-of-new-sizes" })
    })

    when({ plan }, ({ plan }) => plan.prices.length > 0).then(function () {
      const pricesInput = transform({ plan }, ({ plan }) => ({
        product_variants: plan.prices,
      }))
      updateProductVariantsWorkflow.runAsStep({ input: pricesInput as any })
    })

    return new WorkflowResponse(
      transform({ input }, ({ input }) => ({ id: input.product_id }))
    )
  }
)
