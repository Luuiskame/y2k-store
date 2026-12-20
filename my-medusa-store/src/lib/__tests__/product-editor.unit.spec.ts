import {
  EditableProduct,
  Home,
  PriceRow,
  ProductChanges,
  buildNewProduct,
  copiedPrices,
  homePrice,
  openingLevels,
  pickLocation,
  pickShippingProfile,
  planChanges,
  rankFor,
  singleStock,
  withHomePrice,
} from "../product-editor"

const HOME: Home = { region_id: "reg_hn", currency_code: "hnl" }
const WAREHOUSE = "sloc_1"

const row = (patch: PriceRow): PriceRow => ({
  currency_code: "hnl",
  price_list_id: null,
  min_quantity: null,
  max_quantity: null,
  price_rules: [],
  ...patch,
})

/** The four kinds of price a variant can have next to each other. */
const PLAIN = row({ id: "p_plain", amount: 750 })
const REGION = row({
  id: "p_region",
  amount: 700,
  price_rules: [{ attribute: "region_id", value: "reg_hn" }],
})
const DOLLARS = row({ id: "p_usd", amount: 30, currency_code: "usd" })
const SALE = row({ id: "p_sale", amount: 500, price_list_id: "plist_1" })

type Variant = NonNullable<EditableProduct["variants"]>[number]

/** `units` null: a size nobody has counted, with no level in any warehouse. */
const variant = (title: string, units: number | null = 3, patch = {}, reserved = 0): Variant => ({
  id: `var_${title}`,
  title,
  variant_rank: 0,
  manage_inventory: true,
  inventory_items: [
    {
      inventory_item_id: `iitem_${title}`,
      required_quantity: 1,
      inventory: {
        location_levels:
          units === null
            ? []
            : [{ location_id: WAREHOUSE, stocked_quantity: units, reserved_quantity: reserved }],
      },
    },
  ],
  price_set: { prices: [PLAIN, DOLLARS, SALE] },
  ...patch,
})

const product = (variants: Variant[], patch = {}): EditableProduct => ({
  id: "prod_1",
  options: [
    {
      id: "opt_1",
      title: "Medidas",
      values: variants.map(({ title }) => ({ value: title as string })),
    },
  ],
  variants,
  ...patch,
})

const plan = (of: EditableProduct, changes: ProductChanges, location: string | null = "sloc_default") =>
  planChanges(of, changes, { home: HOME, location_id: location })

describe("where a new product goes", () => {
  const profiles = [
    { id: "sp_default", type: "default" },
    { id: "sp_other", type: "custom" },
  ]

  it("has the shipping profile the store ships with", () => {
    const ships = (...ids: string[]) => ids.map((id) => ({ shipping_profile_id: id }))
    expect(pickShippingProfile(ships("sp_other", "sp_other", "sp_default"), profiles)).toBe("sp_other")
    expect(pickShippingProfile(ships("sp_gone"), profiles)).toBe("sp_default")
    expect(pickShippingProfile([], [...profiles].reverse())).toBe("sp_default")
    expect(pickShippingProfile([], [])).toBeNull()
  })

  it("keeps its units where the rest are", () => {
    const at = (id: string) => ({ location_id: id })
    expect(pickLocation(["a", "b"], [at("b"), at("b"), at("a")])).toBe("b")
    expect(pickLocation(["a", "b"], [at("c")])).toBe("a")
    expect(pickLocation([], [at("c")])).toBeNull()
  })

  it("is one option with a variant and a price for every size", () => {
    const built = buildNewProduct(
      {
        title: " Hoodie roja ",
        description: "  ",
        price: 749.5,
        sizes: [
          { size: "xl", units: 2 },
          { size: "Única", units: 0 },
        ],
        photos: ["https://m/1.jpg", "https://m/2.jpg"],
        category_ids: ["pcat_1"],
        status: "draft",
      },
      {
        sales_channel_id: "sc_1",
        shipping_profile_id: "sp_1",
        location_id: WAREHOUSE,
        currency_code: "hnl",
      }
    )

    expect(built).toMatchObject({
      title: "Hoodie roja",
      description: undefined,
      status: "draft",
      thumbnail: "https://m/1.jpg",
      images: [{ url: "https://m/1.jpg" }, { url: "https://m/2.jpg" }],
      category_ids: ["pcat_1"],
      tags: [],
      options: [{ title: "Medidas", values: ["XL", "Única"] }],
    })
    expect(
      built.variants.map(({ title, options, variant_rank, prices }) => [title, options, variant_rank, prices])
    ).toEqual([
      ["XL", { Medidas: "XL" }, 0, [{ amount: 749.5, currency_code: "hnl" }]],
      ["Única", { Medidas: "Única" }, 1, [{ amount: 749.5, currency_code: "hnl" }]],
    ])
  })

  it("starts with the units typed for each size, whatever order they come back in", () => {
    const made = (title: string) => ({ title, inventory_items: [{ inventory_item_id: `i_${title}` }] })
    const sizes = [
      { size: "s", units: 1 },
      { size: "2xl", units: 4 },
    ]
    expect(openingLevels([made("XXL"), made("S")], sizes, WAREHOUSE)).toEqual([
      { inventory_item_id: "i_XXL", location_id: WAREHOUSE, stocked_quantity: 4 },
      { inventory_item_id: "i_S", location_id: WAREHOUSE, stocked_quantity: 1 },
    ])
    // Better no product than one with sizes that have no units.
    expect(() => openingLevels([{ title: "S", inventory_items: [] }], sizes, WAREHOUSE)).toThrow()
  })
})

describe("the price of a size", () => {
  it("is what customers of the store pay without a sale", () => {
    expect(homePrice([SALE, DOLLARS, PLAIN], HOME)).toBe(750)
    expect(homePrice([PLAIN, REGION], HOME)).toBe(700)
    expect(homePrice([SALE, DOLLARS], HOME)).toBeNull()
    // Medusa returns big numbers as an object.
    expect(homePrice([row({ amount: { value: "749.5" } })], HOME)).toBe(749.5)
  })

  it("is not one by quantity, or for some customers", () => {
    const bulk = row({ id: "p_bulk", amount: 600, min_quantity: 10 })
    const vip = row({
      id: "p_vip",
      amount: 650,
      price_rules: [{ attribute: "customer.groups.id", value: "cg_1" }],
    })
    expect(homePrice([bulk, vip], HOME)).toBeNull()
    expect(homePrice([bulk, vip, PLAIN], HOME)).toBe(750)
  })

  it("changes alone: the others are sent too, or Medusa would delete them", () => {
    const sent = withHomePrice([PLAIN, REGION, DOLLARS, SALE], 800, HOME)
    expect(sent.map(({ id, amount }) => [id, amount])).toEqual([
      ["p_plain", 750],
      ["p_region", 800],
      ["p_usd", 30],
    ])
    expect(sent[1].rules).toEqual({ region_id: "reg_hn" })
  })

  it("is added to a size that had none", () => {
    expect(withHomePrice([DOLLARS], 800, HOME).map(({ id, amount, currency_code }) => [id, amount, currency_code])).toEqual([
      ["p_usd", 30, "usd"],
      [undefined, 800, "hnl"],
    ])
  })

  it("is copied to a new size, as new prices and without the sale", () => {
    const copied = copiedPrices([PLAIN, DOLLARS, SALE], HOME)
    expect(copied.map(({ amount, currency_code }) => [amount, currency_code])).toEqual([
      [750, "hnl"],
      [30, "usd"],
    ])
    expect(copied.every((price) => !("id" in price))).toBe(true)
    expect(copiedPrices([PLAIN, DOLLARS], HOME, 900)[0].amount).toBe(900)
  })
})

describe("the units of a size", () => {
  it("are one number in one warehouse, or zero while nobody counted them", () => {
    expect(singleStock(variant("S", 4))).toEqual({
      inventory_item_id: "iitem_S",
      location_id: WAREHOUSE,
      stocked: 4,
      reserved: 0,
    })
    expect(singleStock(variant("S", null))).toMatchObject({ location_id: null, stocked: 0 })
  })

  it("cannot be one number in two warehouses, or in a kit", () => {
    const [link] = variant("S").inventory_items as NonNullable<Variant["inventory_items"]>
    const level = { location_id: "sloc_2", stocked_quantity: 1 }
    const twice = { ...link, inventory: { location_levels: [level, level] } }
    expect(singleStock({ inventory_items: [twice] })).toBeNull()
    expect(singleStock({ inventory_items: [link, link] })).toBeNull()
    expect(singleStock({ inventory_items: [{ ...link, required_quantity: 2 }] })).toBeNull()
    expect(singleStock({ inventory_items: [] })).toBeNull()
  })
})

describe("saving the units", () => {
  it("writes over the level there is, and makes the one there is not", () => {
    const { levels } = plan(product([variant("S", 1), variant("M", null)]), {
      stock: [
        { variant_id: "var_S", units: 5, was: 1 },
        { variant_id: "var_M", units: 2, was: 0 },
      ],
    })
    expect(levels.update).toEqual([
      { inventory_item_id: "iitem_S", location_id: WAREHOUSE, stocked_quantity: 5 },
    ])
    // In the warehouse of its sister size, not in the store's first one.
    expect(levels.create).toEqual([
      { inventory_item_id: "iitem_M", location_id: WAREHOUSE, stocked_quantity: 2 },
    ])
  })

  it("is refused when there are no longer as many as the screen said", () => {
    expect(() =>
      plan(product([variant("M", 9)]), { stock: [{ variant_id: "var_M", units: 4, was: 3 }] })
    ).toThrow("La talla M cambió mientras la editabas: ahora hay 9.")
  })

  it("does not take off what an order is about to", () => {
    const units = (next: number, has = 3) => () =>
      plan(product([variant("M", has, {}, 2)]), {
        stock: [{ variant_id: "var_M", units: next, was: has }],
      })
    expect(units(1)).toThrow("La talla M no puede bajar de 2")
    expect(units(2)).not.toThrow()
    // One that ended under zero can be put right.
    expect(units(2, -1)).not.toThrow()
  })

  it("is refused for a size that is gone, not counted, or in several warehouses", () => {
    const save = (of: Variant[]) => () =>
      plan(product(of), { stock: [{ variant_id: "var_S", units: 1, was: 0 }] })
    expect(save([])).toThrow("Una de las tallas ya no existe.")
    expect(save([variant("S", 0, { manage_inventory: false })])).toThrow("no se puede editar desde acá")
    expect(save([variant("S", 0, { inventory_items: [] })])).toThrow("no se puede editar desde acá")
  })

  it("needs a warehouse when nothing of the product has one", () => {
    expect(() =>
      plan(product([variant("S", null)]), { stock: [{ variant_id: "var_S", units: 1, was: 0 }] }, null)
    ).toThrow("La tienda no tiene una bodega asignada")
  })
})

describe("adding sizes", () => {
  it("costs what the others do and goes where they are", () => {
    const { new_sizes } = plan(product([variant("S"), variant("XL")]), {
      new_sizes: [{ size: " m", units: 2 }],
    })
    expect(new_sizes).toMatchObject({
      option_id: "opt_1",
      values_before: ["S", "XL"],
      option_values: ["S", "XL", "M"],
      location_id: WAREHOUSE,
      sizes: [{ size: "M", units: 2 }],
    })
    expect(new_sizes?.variants).toHaveLength(1)
    expect(new_sizes?.variants[0]).toMatchObject({
      title: "M",
      options: { Medidas: "M" },
      manage_inventory: true,
      allow_backorder: false,
    })
    expect(new_sizes?.variants[0].prices.map(({ amount, currency_code }) => [amount, currency_code])).toEqual([
      [750, "hnl"],
      [30, "usd"],
    ])
  })

  it("takes the price being changed with it", () => {
    const { new_sizes, prices } = plan(product([variant("S")]), {
      price: 900,
      new_sizes: [{ size: "M", units: 1 }],
    })
    expect(new_sizes?.variants[0].prices[0].amount).toBe(900)
    expect(prices).toHaveLength(1)
    expect(prices[0].prices[0]).toMatchObject({ id: "p_plain", amount: 900 })
  })

  it("uses the value the option has already, spelled its way", () => {
    const of = product([variant("S")], {
      options: [{ id: "opt_1", title: "Medidas", values: [{ value: "S" }, { value: "2XL" }] }],
    })
    const { new_sizes } = plan(of, { new_sizes: [{ size: "xxl", units: 1 }] })
    expect(new_sizes?.option_values).toEqual(["S", "2XL"])
    expect(new_sizes?.variants[0]).toMatchObject({ title: "2XL", options: { Medidas: "2XL" } })
  })

  it("is refused when it is there already, or the product is not sold by size alone", () => {
    const size = { new_sizes: [{ size: "2xl", units: 1 }] }
    expect(() => plan(product([variant("XXL")]), size)).toThrow("El producto ya tiene la talla XXL.")
    const option = { id: "opt", title: "Color", values: [] }
    expect(() => plan(product([variant("S")], { options: [option, option] }), size)).toThrow(
      "Este producto no se vende solo por talla."
    )
    expect(() => plan(product([variant("S", 1, { price_set: null })]), size)).toThrow(
      "El producto no tiene precio."
    )
  })

  it("is listed between the sizes around it without moving them", () => {
    const ranked = (title: string, variant_rank: number) => variant(title, 1, { variant_rank })
    expect(rankFor("M", [ranked("S", 0), ranked("L", 1), ranked("XL", 2)])).toBe(0)
    expect(rankFor("XXL", [ranked("S", 0), ranked("L", 1), ranked("XL", 2)])).toBe(2)
    expect(rankFor("XS", [ranked("S", 0), ranked("L", 1)])).toBe(0)
    expect(rankFor("M", [])).toBe(0)
  })
})

it("writes nothing when nothing changed", () => {
  expect(plan(product([variant("S")]), {})).toEqual({
    levels: { create: [], update: [] },
    prices: [],
    new_sizes: null,
  })
})
