import { InventoryProduct, filterInventory } from "../../../lib/inventory-value"
import {
  NO_FILTERS,
  SORTS,
  filtersOf,
  isFiltered,
  oneOf,
  rowsOf,
  withParams,
} from "../inventory-view"

const product = (
  title: string,
  units: number,
  patch: Partial<InventoryProduct> = {}
): InventoryProduct => ({
  id: title,
  title,
  handle: title,
  status: "published",
  thumbnail: null,
  created_at: "2026-10-01T00:00:00.000Z",
  collection: null,
  categories: [],
  tags: [],
  type: null,
  keywords: "",
  description: "",
  sold: 0,
  variants: [
    {
      id: `${title}-m`,
      title: "M",
      sku: null,
      price: 100,
      full_price: null,
      stocked: units,
      reserved: 0,
      available: units,
      allow_backorder: false,
    },
  ],
  ...patch,
})

const params = (search: string) => new URLSearchParams(search)

describe("the filters in the address", () => {
  it("are none in a bare one", () => {
    expect(isFiltered(filtersOf(params("")))).toBe(false)
    expect(filtersOf(params("")).collection).toBeNull()
  })

  it("tell 'without a collection' from 'any collection'", () => {
    const products = [product("suelta", 1), product("cruces", 1, { collection: "Cruces" })]
    const titles = (search: string) =>
      filterInventory(products, filtersOf(params(search))).map(({ title }) => title)

    expect(titles("")).toEqual(["suelta", "cruces"])
    expect(titles("collection=")).toEqual(["suelta"])
    expect(titles("collection=Cruces")).toEqual(["cruces"])
    expect(isFiltered(filtersOf(params("collection=")))).toBe(true)
  })

  it("ignore what they do not know", () => {
    expect(filtersOf(params("stock=muchas")).stock).toBe("all")
    expect(isFiltered(filtersOf(params("stock=muchas&descargar=1")))).toBe(false)
    expect(oneOf("precio", SORTS, "value")).toBe("value")
    expect(oneOf(null, SORTS, "value")).toBe("value")
    expect(oneOf("sold", SORTS, "value")).toBe("sold")
  })

  it("are changed one at a time and taken off at once", () => {
    const start = params("by=size&size=m&stock=in&sort=sold")
    expect(withParams(start, { collection: "", size: null }).toString()).toBe(
      "by=size&stock=in&sort=sold&collection="
    )
    // How it is sorted and split is not a filter: it stays.
    expect(withParams(start, NO_FILTERS).toString()).toBe("by=size&sort=sold")
    // The one given is not touched: the router still holds it.
    expect(start.get("size")).toBe("m")
  })
})

describe("the order of the products", () => {
  const products = [
    product("poco", 1, { sold: 9 }),
    product("caro", 2, {
      sold: 3,
      variants: [{ ...product("x", 2).variants[0], price: 900 }],
    }),
    product("mucho", 5, { sold: 3 }),
    product("quieto", 3),
  ]
  const order = (sort: (typeof SORTS)[number]) =>
    rowsOf(products, sort).map(({ product: { title } }) => title)

  it("goes by money, by garments, or by what sells the least", () => {
    expect(order("value")).toEqual(["caro", "mucho", "quieto", "poco"])
    expect(order("units")).toEqual(["mucho", "quieto", "caro", "poco"])
    // Between two that sold the same, the one with more money in it.
    expect(order("sold")).toEqual(["quieto", "caro", "mucho", "poco"])
  })

  it("comes with what each one adds up to", () => {
    const [first] = rowsOf(products, "value")
    expect(first.totals).toMatchObject({ available: 2, value: 1800 })
  })
})
