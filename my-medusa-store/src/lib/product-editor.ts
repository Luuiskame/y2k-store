import { MedusaError } from "@medusajs/framework/utils"

import { compareVariants } from "./manual-orders"
import { cleanSize, compareSizes, sizeKey } from "./sizes"

/**
 * Adding a product with its units, and changing the units, sizes and price of
 * one, from the admin's phone screens ("Nuevo producto", Inventario and the
 * box on a product's page).
 *
 * Medusa can do all of it, a table at a time: the product in a four-step
 * dialog, its units afterwards in a spreadsheet, a new size in a third place.
 * These screens send the whole thing in one request, and it is saved whole or
 * not at all (src/workflows/products). Here is what decides what is written.
 *
 * Pure: the workflow steps do the reading.
 */

/**
 * What the only option of a garment is called, as in the rest of the catalog.
 * The storefront takes other spellings too (its lib/util/product-availability.ts).
 */
export const SIZE_OPTION = "Medidas"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

const num = (value: unknown): number => {
  if (value && typeof value === "object" && "value" in (value as object)) {
    return Number((value as { value: unknown }).value) || 0
  }
  return Number(value) || 0
}

export type SizeUnits = { size: string; units: number }

/* ----------------------------------------------------------- where it goes */

type ShippingOption = { shipping_profile_id?: string | null }
type ShippingProfile = { id: string; type?: string | null }

/**
 * The shipping profile a new product gets. A cart can only be paid for when
 * its shipping method is of the profile of every product in it, so it has to
 * be one the store ships with: the one most of its shipping options use.
 */
export const pickShippingProfile = (
  options: ShippingOption[],
  profiles: ShippingProfile[]
): string | null => {
  const uses = (id: string) =>
    options.filter((option) => option.shipping_profile_id === id).length
  const isDefault = (profile: ShippingProfile) => (profile.type === "default" ? 1 : 0)

  const [first] = [...profiles].sort(
    (a, b) => uses(b.id) - uses(a.id) || isDefault(b) - isDefault(a)
  )
  return first?.id ?? null
}

/**
 * The warehouse units go to: of the ones the store sells from, the one that
 * already holds the most sizes.
 */
export const pickLocation = (
  locationIds: string[],
  levels: { location_id?: string | null }[]
): string | null => {
  const held = (id: string) => levels.filter((level) => level.location_id === id).length
  const [first] = [...locationIds].sort((a, b) => held(b) - held(a))
  return first ?? null
}

/* ------------------------------------------------------------- new product */

export type NewProduct = {
  title: string
  description?: string | null
  price: number
  sizes: SizeUnits[]
  /** Addresses of photos already uploaded; the first is the cover. */
  photos: string[]
  collection_id?: string | null
  category_ids?: string[]
  tag_ids?: string[]
  status: "published" | "draft"
}

export type StoreDefaults = {
  sales_channel_id: string
  shipping_profile_id: string
  location_id: string
  currency_code: string
}

/** The product in the shape Medusa's own create workflow takes. */
export const buildNewProduct = (input: NewProduct, store: StoreDefaults) => {
  const sizes = input.sizes.map(({ size }) => cleanSize(size))

  return {
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    status: input.status,
    thumbnail: input.photos[0],
    images: input.photos.map((url) => ({ url })),
    collection_id: input.collection_id || undefined,
    category_ids: input.category_ids ?? [],
    tags: (input.tag_ids ?? []).map((id) => ({ id })),
    sales_channels: [{ id: store.sales_channel_id }],
    shipping_profile_id: store.shipping_profile_id,
    options: [{ title: SIZE_OPTION, values: sizes }],
    variants: sizes.map((size, index) => ({
      title: size,
      options: { [SIZE_OPTION]: size },
      manage_inventory: true,
      allow_backorder: false,
      variant_rank: index,
      prices: [{ amount: input.price, currency_code: store.currency_code }],
    })),
  }
}

type CreatedVariant = {
  title?: string | null
  inventory_items?: { inventory_item_id?: string | null }[] | null
}

/** The first stock level of sizes that were just created. */
export const openingLevels = (
  variants: CreatedVariant[],
  sizes: SizeUnits[],
  locationId: string
) =>
  variants.map((variant) => {
    const size = sizes.find(
      (entry) => sizeKey(entry.size) === sizeKey(variant.title ?? "")
    )
    const item = variant.inventory_items?.[0]?.inventory_item_id
    if (!size || !item) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `No stock record for the size "${variant.title}"`
      )
    }
    return {
      inventory_item_id: item,
      location_id: locationId,
      stocked_quantity: size.units,
    }
  })

/* ----------------------------------------------------------- what it costs */

export type PriceRow = {
  id?: string
  amount?: unknown
  currency_code?: string | null
  price_list_id?: string | null
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: { attribute?: string | null; value?: string | null }[] | null
}

export type Home = { region_id: string; currency_code: string }

/**
 * A variant's own prices: what its price set holds minus what belongs to a
 * sale or any other price list, which is stored next to them.
 */
const ownPrices = (rows: PriceRow[]): PriceRow[] =>
  rows.filter((row) => !row.price_list_id)

/**
 * The row that decides what a customer of the store pays when there is no
 * sale: the one made for its region if there is one, or else the plain one in
 * its currency. Prices by quantity, or for a group of customers, are neither.
 */
const homeRow = (rows: PriceRow[], home: Home): PriceRow | undefined => {
  const plain = ownPrices(rows).filter(
    (row) =>
      row.currency_code === home.currency_code &&
      row.min_quantity == null &&
      row.max_quantity == null
  )
  const forRegion = plain.find(
    ({ price_rules: rules }) =>
      rules?.length === 1 &&
      rules[0].attribute === "region_id" &&
      rules[0].value === home.region_id
  )
  return forRegion ?? plain.find((row) => !row.price_rules?.length)
}

/** What a size costs in the store without any sale; null with no price. */
export const homePrice = (rows: PriceRow[], home: Home): number | null => {
  const row = homeRow(rows, home)
  return row ? Math.round(num(row.amount) * 100) / 100 : null
}

const asInput = (row: PriceRow, amount: unknown = row.amount) => ({
  amount: num(amount),
  currency_code: row.currency_code as string,
  min_quantity: row.min_quantity == null ? null : num(row.min_quantity),
  max_quantity: row.max_quantity == null ? null : num(row.max_quantity),
  ...(row.price_rules?.length
    ? {
        rules: Object.fromEntries(
          row.price_rules.map((rule) => [rule.attribute, rule.value])
        ) as Record<string, string>,
      }
    : {}),
})

export type PriceInput = ReturnType<typeof asInput> & { id?: string }

/**
 * A variant's prices with the one customers pay changed. All of them have to
 * be sent: Medusa deletes the ones an update leaves out.
 */
export const withHomePrice = (
  rows: PriceRow[],
  amount: number,
  home: Home
): PriceInput[] => {
  const changed = homeRow(rows, home)
  const kept = ownPrices(rows).map((row) => ({
    id: row.id,
    ...asInput(row, row === changed ? amount : undefined),
  }))
  return changed
    ? kept
    : [...kept, asInput({ currency_code: home.currency_code, amount })]
}

/** The prices a new size starts with: the same as another size's. */
export const copiedPrices = (
  rows: PriceRow[],
  home: Home,
  amount?: number
): PriceInput[] =>
  (amount === undefined
    ? ownPrices(rows).map((row) => asInput(row))
    : withHomePrice(rows, amount, home)
  ).map(({ id: _, ...price }: PriceInput) => price)

/* ------------------------------------------------- changing what there is */

/** Units of a size, and what the screen showed before they were changed. */
export type StockChange = { variant_id: string; units: number; was: number }

export type ProductChanges = {
  stock?: StockChange[]
  new_sizes?: SizeUnits[]
  price?: number
}

type Level = {
  location_id?: string | null
  stocked_quantity?: unknown
  reserved_quantity?: unknown
}

type EditableVariant = {
  id: string
  title?: string | null
  variant_rank?: number | null
  manage_inventory?: boolean | null
  inventory_items?:
    | {
        inventory_item_id?: string | null
        required_quantity?: unknown
        inventory?: { id?: string; location_levels?: Level[] | null } | null
      }[]
    | null
  price_set?: { id?: string; prices?: PriceRow[] | null } | null
}

export type EditableProduct = {
  id: string
  options?:
    | { id: string; title: string; values?: { value: string }[] | null }[]
    | null
  variants?: EditableVariant[] | null
}

export type VariantStock = {
  inventory_item_id: string
  /** Null while no warehouse has been told how many there are. */
  location_id: string | null
  stocked: number
  reserved: number
}

/**
 * Where a variant's units are, when a minus and a plus can change them: one
 * record, in one warehouse or in none yet, which is how Medusa leaves a size
 * nobody has counted. Null when it takes more than a number to say it: a kit,
 * or units spread over several warehouses.
 */
export const singleStock = (
  variant: Pick<EditableVariant, "inventory_items">
): VariantStock | null => {
  const links = variant.inventory_items ?? []
  if (links.length !== 1 || num(links[0]?.required_quantity || 1) !== 1) {
    return null
  }
  const itemId = links[0]?.inventory_item_id ?? links[0]?.inventory?.id
  const levels = links[0]?.inventory?.location_levels ?? []
  if (!itemId || levels.length > 1) {
    return null
  }
  return {
    inventory_item_id: itemId,
    location_id: levels[0]?.location_id ?? null,
    stocked: num(levels[0]?.stocked_quantity),
    reserved: num(levels[0]?.reserved_quantity),
  }
}

/** The option sizes live in; null when a product varies by more than that. */
export const sizeOptionOf = (product: EditableProduct) =>
  product.options?.length === 1 ? product.options[0] : null

/**
 * Where a new size goes among the others. Sizes are read by the rank set in
 * the admin and, at the same rank, from small to large; sharing the rank of
 * the size right before it puts it in its place without moving the rest.
 */
export const rankFor = (size: string, variants: EditableVariant[]): number => {
  const ranks = variants.map((variant) => variant.variant_rank ?? 0)
  const before = variants
    .filter((variant) => compareSizes(variant.title ?? "", size) < 0)
    .map((variant) => variant.variant_rank ?? 0)

  return before.length ? Math.max(...before) : Math.min(0, ...ranks)
}

/**
 * Everything a save of the phone's product box writes. Throws, in the words
 * shown to the owner, when the changes no longer fit the product: it was
 * edited somewhere else, or an order left in the meantime.
 */
export const planChanges = (
  product: EditableProduct,
  changes: ProductChanges,
  { home, location_id }: { home: Home; location_id: string | null }
) => {
  const variants = product.variants ?? []
  const toCreate: { inventory_item_id: string; location_id: string; stocked_quantity: number }[] = []
  const toUpdate: typeof toCreate = []

  // New units go where the product's other sizes are.
  const ownLevels = variants.flatMap(
    (variant) => variant.inventory_items?.[0]?.inventory?.location_levels ?? []
  )
  const ownLocations = [
    ...new Set(ownLevels.map((level) => level.location_id).filter((id): id is string => !!id)),
  ]
  const home_location = pickLocation(ownLocations, ownLevels) ?? location_id

  const warehouse = (): string => {
    if (!home_location) {
      throw invalid(
        "La tienda no tiene una bodega asignada a su canal de venta. Revisalo en Ajustes, Ubicaciones."
      )
    }
    return home_location
  }

  for (const change of changes.stock ?? []) {
    const variant = variants.find(({ id }) => id === change.variant_id)
    if (!variant) {
      throw invalid("Una de las tallas ya no existe. Recargá la página.")
    }
    const stock = variant.manage_inventory ? singleStock(variant) : null
    if (!stock) {
      throw invalid(
        `La talla ${variant.title} no se puede editar desde acá: sus unidades están en varias bodegas.`
      )
    }
    if (stock.stocked !== change.was) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `La talla ${variant.title} cambió mientras la editabas: ahora hay ${stock.stocked}. Revisala y guardá de nuevo.`
      )
    }
    // They leave the warehouse when their order is shipped: taken off before
    // that, they would be taken off twice, and the size would end under zero.
    if (change.units < stock.reserved) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `La talla ${variant.title} no puede bajar de ${stock.reserved}: están apartadas para pedidos sin enviar.`
      )
    }
    const level = {
      inventory_item_id: stock.inventory_item_id,
      location_id: stock.location_id ?? warehouse(),
      stocked_quantity: change.units,
    }
    ;(stock.location_id ? toUpdate : toCreate).push(level)
  }

  const prices =
    changes.price === undefined
      ? []
      : variants.map((variant) => ({
          id: variant.id,
          prices: withHomePrice(
            variant.price_set?.prices ?? [],
            changes.price as number,
            home
          ),
        }))

  const levels = { create: toCreate, update: toUpdate }
  const asked = changes.new_sizes ?? []
  if (asked.length === 0) {
    return { levels, prices, new_sizes: null }
  }

  const option = sizeOptionOf(product)
  if (!option) {
    throw invalid(
      "Este producto no se vende solo por talla. Agregale la variante desde la computadora."
    )
  }

  const taken = variants.find((variant) =>
    asked.some(({ size }) => sizeKey(size) === sizeKey(variant.title ?? ""))
  )
  if (taken) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `El producto ya tiene la talla ${taken.title}.`
    )
  }

  // Any size will do to copy from: a new one costs what the rest do.
  const sibling = [...variants]
    .sort(compareVariants)
    .find((variant) => homePrice(variant.price_set?.prices ?? [], home) !== null)
  if (!sibling && changes.price === undefined) {
    throw invalid("El producto no tiene precio. Ponele uno antes de agregar una talla.")
  }

  // The option can already list a size no variant was made for, or whose
  // variant was deleted. It is that one, spelled the way it is there.
  const values = (option.values ?? []).map(({ value }) => value)
  const sizes = asked.map(({ size, units }) => ({
    size: values.find((value) => sizeKey(value) === sizeKey(size)) ?? cleanSize(size),
    units,
  }))

  return {
    levels,
    prices,
    new_sizes: {
      option_id: option.id,
      values_before: values,
      option_values: [...new Set([...values, ...sizes.map(({ size }) => size)])],
      location_id: warehouse(),
      sizes,
      variants: sizes.map(({ size }) => ({
        product_id: product.id,
        title: size,
        options: { [option.title]: size },
        manage_inventory: true,
        allow_backorder: false,
        variant_rank: rankFor(size, variants),
        prices: copiedPrices(sibling?.price_set?.prices ?? [], home, changes.price),
      })),
    },
  }
}

export type ChangePlan = ReturnType<typeof planChanges>
