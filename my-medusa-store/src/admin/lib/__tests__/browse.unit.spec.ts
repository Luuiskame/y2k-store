import { browse } from "../browse"
import type { CompactProduct, CompactVariant } from "../compact"

const size = (title: string, available: number | null, patch: Partial<CompactVariant> = {}) => ({
  id: `variant_${title}`,
  title,
  sku: null,
  price: 1250,
  available,
  allow_backorder: false,
  stock: null,
  ...patch,
})

const product = (title: string, patch: Partial<CompactProduct> = {}): CompactProduct => ({
  id: title,
  title,
  thumbnail: null,
  status: "published",
  categories: [],
  keywords: "",
  description: "",
  takes_sizes: true,
  variants: [size("M", 1)],
  ...patch,
})

const HOODIE = product("Hoodie negra", {
  categories: ["Hoodies"],
  variants: [size("S", 0), size("M", 0), size("XL", 1)],
})
const SHIRT = product("Camiseta negra", {
  categories: ["Camisetas"],
  variants: [size("S", 2), size("M", 1), size("L", 0)],
})
const GONE = product("Camiseta roja", {
  categories: ["Camisetas"],
  variants: [size("M", 0), size("L", 0)],
})
const DRAFT = product("Camiseta azul", { status: "draft", categories: ["Borradores"] })
const CATALOG = [GONE, HOODIE, DRAFT, SHIRT]

const look = (patch: Partial<Parameters<typeof browse>[1]> = {}, catalog = CATALOG) => {
  const { sizes, toSell, soldOut, bySize, byCategory } = browse(catalog, {
    q: "",
    size: null,
    category: null,
    ...patch,
  })
  const titles = (products: CompactProduct[]) => products.map(({ title }) => title)
  const counts = (facets: typeof bySize) =>
    facets.map(({ label, count }) => `${label} ${count}`)
  return {
    sizes,
    toSell: titles(toSell),
    soldOut: titles(soldOut),
    bySize: counts(bySize),
    byCategory: counts(byCategory),
  }
}

describe("looking through the catalog for an order", () => {
  it("has what is on sale, the sold-out ones apart", () => {
    expect(look()).toMatchObject({
      toSell: ["Hoodie negra", "Camiseta negra"],
      soldOut: ["Camiseta roja"],
    })
  })

  it("is narrowed down by the sizes and categories with something to sell", () => {
    expect(look()).toMatchObject({
      bySize: ["S 1", "M 1", "XL 1"],
      byCategory: ["Camisetas 1", "Hoodies 1"],
    })
  })

  it("is sold out in a size that has none, with others left", () => {
    expect(look({ size: "m" })).toMatchObject({
      sizes: ["m"],
      toSell: ["Camiseta negra"],
      soldOut: ["Camiseta roja", "Hoodie negra"],
    })
    expect(look({ size: "xl" })).toMatchObject({ toSell: ["Hoodie negra"], soldOut: [] })
  })

  it("says how many are left by each choice on top of the others", () => {
    expect(look({ category: "Hoodies" })).toMatchObject({
      toSell: ["Hoodie negra"],
      bySize: ["S 0", "M 0", "XL 1"],
      byCategory: ["Camisetas 1", "Hoodies 1"],
    })
    expect(look({ size: "m" }).byCategory).toEqual(["Camisetas 1", "Hoodies 0"])
    expect(look({ q: "hoodie" })).toMatchObject({
      bySize: ["S 0", "M 0", "XL 1"],
      byCategory: ["Camisetas 0", "Hoodies 1"],
    })
  })

  it("takes a typed size like a chosen one, and the chosen one over it", () => {
    expect(look({ q: "camiseta m" })).toMatchObject({
      sizes: ["m"],
      toSell: ["Camiseta negra"],
      soldOut: ["Camiseta roja"],
    })
    expect(look({ q: "camiseta m", size: "s" })).toMatchObject({
      sizes: ["s"],
      toSell: ["Camiseta negra"],
      soldOut: [],
    })
  })

  it("cannot sell what has no price", () => {
    const free = product("Gorra", { variants: [size("Única", 4, { price: null })] })
    expect(look({}, [free])).toEqual({
      sizes: [],
      toSell: [],
      soldOut: ["Gorra"],
      bySize: [],
      byCategory: [],
    })
  })

  it("names a size once, however it is spelled, and in the order they go", () => {
    const catalog = [
      product("A", { variants: [size("XXL", 1), size("S", 1)] }),
      product("B", { variants: [size("2XL", 1), size("M", null)] }),
    ]
    expect(look({}, catalog).bySize).toHaveLength(3)
    expect(look({}, catalog).bySize.map((facet) => facet.split(" ")[1])).toEqual(["1", "1", "2"])
  })

  it("does not offer as a size what is not one", () => {
    const bag = product("Bolso", { takes_sizes: false, variants: [size("Default variant", 3)] })
    expect(look({}, [bag])).toMatchObject({ toSell: ["Bolso"], bySize: [] })
  })
})
