import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  toHandle,
} from "@medusajs/framework/utils"
import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"

import { readHomeRegion } from "../../lib/home-region"
import {
  ChangePlan,
  EditableProduct,
  NewProduct,
  ProductChanges,
  SizeUnits,
  buildNewProduct,
  openingLevels,
  pickLocation,
  pickShippingProfile,
  planChanges,
} from "../../lib/product-editor"

const missing = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message)

/** Enough stock levels to tell which of several warehouses is the one in use. */
const LEVELS_TO_LOOK_AT = 500

/** Where the store sells from: its region's money, its channel, its warehouse. */
const readStore = async (container: MedusaContainer) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [home, { data: stores }] = await Promise.all([
    readHomeRegion(container),
    query.graph({ entity: "store", fields: ["id", "default_sales_channel_id"] }),
  ])
  if (!home) {
    throw missing("La tienda no tiene una región donde vender. Revisalo en Ajustes, Regiones.")
  }

  const sales_channel_id = (stores[0] as any)?.default_sales_channel_id as
    | string
    | undefined
  if (!sales_channel_id) {
    throw missing("La tienda no tiene un canal de venta principal. Revisalo en Ajustes, Tienda.")
  }

  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "stock_locations.id"],
    filters: { id: sales_channel_id },
  })
  const locations: string[] = ((channels[0] as any)?.stock_locations ?? [])
    .map((location: any) => location?.id)
    .filter(Boolean)

  const { data: levels } =
    locations.length > 1
      ? await query.graph({
          entity: "inventory_level",
          fields: ["id", "location_id"],
          filters: { location_id: locations } as any,
          pagination: { take: LEVELS_TO_LOOK_AT, skip: 0 },
        })
      : { data: [] }

  return { home, sales_channel_id, location_id: pickLocation(locations, levels as any[]) }
}

/**
 * Completes what the form doesn't ask for (sales channel, shipping profile,
 * currency, warehouse) and refuses a name another product has, which Medusa
 * would reject further on by its address in the store.
 */
export const prepareNewProductStep = createStep(
  "prepare-new-product",
  async (input: NewProduct, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const handle = toHandle(input.title)
    if (!handle) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "El nombre necesita al menos una letra o un número."
      )
    }

    const [store, { data: sameName }, { data: options }, { data: profiles }] =
      await Promise.all([
        readStore(container),
        query.graph({ entity: "product", fields: ["id"], filters: { handle } }),
        query.graph({
          entity: "shipping_option",
          fields: ["id", "shipping_profile_id"],
        }),
        query.graph({ entity: "shipping_profile", fields: ["id", "type"] }),
      ])

    if (sameName.length) {
      throw missing(
        "Ya hay un producto con ese nombre. Agregale algo que lo distinga, como el color."
      )
    }
    if (!store.location_id) {
      throw missing(
        "La tienda no tiene una bodega asignada a su canal de venta. Revisalo en Ajustes, Ubicaciones."
      )
    }
    const shipping_profile_id = pickShippingProfile(options as any[], profiles as any[])
    if (!shipping_profile_id) {
      throw missing("La tienda no tiene un perfil de envío. Revisalo en Ajustes, Ubicaciones.")
    }

    return new StepResponse({
      location_id: store.location_id,
      product: buildNewProduct(input, {
        sales_channel_id: store.sales_channel_id,
        shipping_profile_id,
        location_id: store.location_id,
        currency_code: store.home.currency_code,
      }),
    })
  }
)

type OpeningLevelsInput = {
  variant_ids: string[]
  sizes: SizeUnits[]
  location_id: string
}

/** Finds the stock record Medusa made for each new size, to say how many there are. */
export const openingLevelsStep = createStep(
  "opening-levels-of-new-sizes",
  async (input: OpeningLevelsInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "title", "inventory_items.inventory_item_id"],
      filters: { id: input.variant_ids },
    })

    return new StepResponse(
      openingLevels(variants as any[], input.sizes, input.location_id)
    )
  }
)

type OptionBefore = { option_id: string; values: string[] }

/**
 * Does nothing unless a later step fails: then it takes the new sizes off the
 * product's option. Medusa's own way back (`updateProductOptionsStep` in
 * 2.13.1) never read which values there were, so it leaves them, and the
 * store would show a size nobody can buy. Goes right before that update.
 */
export const keepOptionValuesStep = createStep(
  "keep-option-values",
  async (before: OptionBefore) => new StepResponse(before.option_id, before),
  async (before, { container }) => {
    if (before) {
      await container
        .resolve(Modules.PRODUCT)
        .updateProductOptions(before.option_id, { values: before.values })
    }
  }
)

export type ChangeProductInput = ProductChanges & { product_id: string }

/** Reads the product as it is now and works out what the changes write. */
export const planProductChangesStep = createStep(
  "plan-product-changes",
  async ({ product_id, ...changes }: ChangeProductInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    const [{ home, location_id }, { data: products }] = await Promise.all([
      readStore(container),
      query.graph({
        entity: "product",
        fields: [
          "id",
          "options.id",
          "options.title",
          "options.values.value",
          "variants.id",
          "variants.title",
          "variants.variant_rank",
          "variants.manage_inventory",
          "variants.inventory_items.inventory_item_id",
          "variants.inventory_items.required_quantity",
          "variants.inventory_items.inventory.location_levels.location_id",
          "variants.inventory_items.inventory.location_levels.stocked_quantity",
          "variants.inventory_items.inventory.location_levels.reserved_quantity",
          "variants.price_set.id",
          "variants.price_set.prices.*",
          "variants.price_set.prices.price_rules.*",
        ],
        filters: { id: product_id },
      }),
    ])

    const product = products[0] as unknown as EditableProduct | undefined
    if (!product) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ese producto ya no existe.")
    }

    return new StepResponse<ChangePlan>(
      planChanges(product, changes, { home, location_id })
    )
  }
)
