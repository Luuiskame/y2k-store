import {
  InventoryProduct,
  InventoryVariant,
  NONE,
  breakdownOf,
  filterInventory,
  totalsOf,
} from "../inventory-value"

const variant = (
  title: string,
  units: number | null,
  price: number | null = 450,
  overrides: Partial<InventoryVariant> = {}
): InventoryVariant => ({
  id: `variant_${title}`,
  title,
  sku: null,
  price,
  full_price: null,
  stocked: units,
  reserved: units === null ? null : 0,
  available: units,
  allow_backorder: false,
  ...overrides,
})

const product = (
  title: string,
  variants: InventoryVariant[],
  overrides: Partial<InventoryProduct> = {}
): InventoryProduct => ({
  id: `prod_${title}`,
  title,
  handle: title.toLowerCase().replace(/ /g, "-"),
  thumbnail: null,
  created_at: "2026-10-01T00:00:00.000Z",
  status: "published",
  description: "",
  categories: [],
  keywords: "",
  collection: null,
  type: null,
  tags: [],
  sold: 0,
  variants,
  ...overrides,
})

const hoodie = product(
  "Hoodie Noche",
  [
    variant("S", 0, 800),
    variant("M", 4, 800, { stocked: 6, reserved: 2 }),
    variant("L", 1, 800),
  ],
  { categories: ["Hoodies", "Oversize"], collection: "Invierno", tags: ["Original"], sold: 3 }
)
const tee = product("Camiseta Cruz", [variant("M", 10, 400, { full_price: 500 })], {
  categories: ["Oversize"],
})
const soldOut = product("Gorra", [variant("Única", 0, 300)], { categories: ["Accesorios"] })
const draft = product("Jogger", [variant("M", 2, 600)], { status: "draft" })

const ALL = [hoodie, tee, soldOut, draft]

describe("what there is and what it is worth", () => {
  it("adds up units and money, leaving out what is already sold", () => {
    expect(totalsOf(ALL)).toEqual({
      products: 4,
      variants: 6,
      stocked: 19,
      reserved: 2,
      available: 17,
      value: 5 * 800 + 10 * 400 + 2 * 600,
      full_value: 5 * 800 + 10 * 500 + 2 * 600,
      sold_out: 1,
      unpriced: 0,
      uncounted: 0,
    })
  })

  it("says what it could not count", () => {
    const totals = totalsOf([
      product("Sin precio", [variant("M", 3, null)]),
      product("Digital", [variant("Única", null, 100)]),
    ])
    expect(totals).toMatchObject({ available: 3, value: 0, unpriced: 3, uncounted: 1 })
  })

  it("is zero for nothing", () => {
    expect(totalsOf([])).toMatchObject({ products: 0, available: 0, value: 0 })
  })
})

describe("filters", () => {
  const names = (filters: Parameters<typeof filterInventory>[1]) =>
    filterInventory(ALL, filters).map(({ title }) => title)

  it("leaves everything with none", () => {
    expect(filterInventory(ALL, {})).toEqual(ALL)
    expect(names({ category: null, q: "" })).toHaveLength(4)
  })

  it("filters by what a product is filed under, or by nothing", () => {
    expect(names({ category: "Oversize" })).toEqual(["Hoodie Noche", "Camiseta Cruz"])
    expect(names({ category: "Oversize", collection: "Invierno" })).toEqual(["Hoodie Noche"])
    expect(names({ collection: NONE })).toEqual(["Camiseta Cruz", "Gorra", "Jogger"])
    expect(names({ tag: "Original" })).toEqual(["Hoodie Noche"])
    expect(names({ status: "draft" })).toEqual(["Jogger"])
  })

  it("counts only the size asked for", () => {
    const found = filterInventory(ALL, { size: "m" })
    expect(found.map(({ title }) => title)).toEqual(["Hoodie Noche", "Camiseta Cruz", "Jogger"])
    expect(totalsOf(found)).toMatchObject({ available: 16, value: 4 * 800 + 4000 + 1200 })
    // The catalog itself is not touched.
    expect(hoodie.variants).toHaveLength(3)
  })

  it("finds by words, and takes a size among them", () => {
    expect(names({ q: "hoodies" })).toEqual(["Hoodie Noche"])
    const [found] = filterInventory(ALL, { q: "hoodie l" })
    expect(found.variants.map(({ title }) => title)).toEqual(["L"])
  })

  it("tells what is left, what ran out and what does not move", () => {
    expect(names({ stock: "in" })).toEqual(["Hoodie Noche", "Camiseta Cruz", "Jogger"])
    expect(names({ stock: "out" })).toEqual(["Gorra"])
    expect(names({ stock: "still" })).toEqual(["Camiseta Cruz", "Jogger"])
    // Of the hoodie, the S is the one that ran out.
    expect(names({ stock: "out", size: "s" })).toEqual(["Hoodie Noche"])
  })
})

describe("the breakdown", () => {
  it("splits by category, counting a garment in each of its own", () => {
    expect(breakdownOf(ALL, "category")).toEqual([
      { key: "Oversize", label: "Oversize", products: 2, available: 15, value: 8000 },
      { key: "Hoodies", label: "Hoodies", products: 1, available: 5, value: 4000 },
      { key: NONE, label: NONE, products: 1, available: 2, value: 1200 },
      { key: "Accesorios", label: "Accesorios", products: 1, available: 0, value: 0 },
    ])
  })

  it("splits by size from small to large, and adds up to the total", () => {
    const sizes = breakdownOf(ALL, "size")
    expect(sizes.map(({ label }) => label)).toEqual(["S", "M", "L", "Única"])
    expect(sizes.reduce((total, { value }) => total + value, 0)).toBe(totalsOf(ALL).value)
  })
})
