import {
  FindableProduct,
  FindableVariant,
  canSell,
  comesIn,
  findProducts,
  isSoldOut,
  soldOutApart,
} from "../product-search"

const size = (title: string, available: number | null = 1, patch: Partial<FindableVariant> = {}) => ({
  title,
  sku: null,
  available,
  allow_backorder: false,
  ...patch,
})

const product = (title: string, patch: Partial<FindableProduct> = {}): FindableProduct => ({
  title,
  status: "published",
  categories: [],
  keywords: "",
  description: "",
  variants: [size("M"), size("L")],
  ...patch,
})

const HOODIE = product("Hoodie gótica negra con rojo", {
  categories: ["Hoodies"],
  keywords: "Hoodies góticas PremiumQuality Original",
  description: "Grabados en láser de alta calidad",
  variants: [size("S", 0), size("M", 0), size("XL", 1, { sku: "BD-HD-XL-BLK-RED" })],
})
const LONG = product("Camiseta gótica manga larga negra con morado", {
  categories: ["Manga larga"],
  keywords: "Camisetas góticas manga larga estándar TightCompression",
})
const SHORT = product("Camiseta gótica manga corta roja Fallen Knight", {
  categories: ["Manga corta"],
  variants: [size("S"), size("M", 2)],
})
const BLUE = product("Camiseta gótica manga larga negra con azul", { categories: ["Manga larga"] })
const SWEATS = product("Buzo gótico Demoníaco gris con negro", {
  variants: [size("30"), size("Única", 0)],
})
const CATALOG = [HOODIE, LONG, SHORT, BLUE, SWEATS]

const find = (query: string, products = CATALOG) =>
  findProducts(products, query).found.map((found) => found.title)
const titles = (...products: FindableProduct[]) => products.map(({ title }) => title)

describe("finding a product", () => {
  it("is every one of them while nothing is typed", () => {
    expect(find("")).toEqual(titles(...CATALOG))
    expect(find("   ")).toEqual(titles(...CATALOG))
    // Only words that go between the ones that matter.
    expect(find("con la")).toEqual(titles(...CATALOG))
  })

  it("does not mind accents, capitals or the order of the words", () => {
    expect(find("GOTICA morado")).toEqual(titles(LONG))
    expect(find("rojo hoodie")).toEqual(titles(HOODIE))
    expect(find("demoniaco")).toEqual(titles(SWEATS))
  })

  it("takes a word in the plural or in the other gender", () => {
    expect(find("hoodies rojas")).toEqual(titles(HOODIE))
    expect(find("camisetas moradas")).toEqual(titles(LONG))
    expect(find("azules")).toEqual(titles(BLUE))
    expect(find("buzos grises")).toEqual(titles(SWEATS))
    expect(find("fallen knights")).toEqual(titles(SHORT))
  })

  it("finds while the word is still being typed", () => {
    expect(find("mora")).toEqual(titles(LONG))
    expect(find("hood ro")).toEqual(titles(HOODIE))
  })

  it("needs every word, not any", () => {
    expect(find("hoodie morada")).toEqual([])
    expect(find("manga larga azul")).toEqual(titles(BLUE))
  })

  it("looks at where it is filed, and reads a tag written as one word", () => {
    expect(find("original")).toEqual(titles(HOODIE))
    expect(find("compression")).toEqual(titles(LONG))
    expect(find("estandar")).toEqual(titles(LONG))
  })

  it("looks at its description and its SKUs only for what nothing is called", () => {
    expect(find("laser")).toEqual(titles(HOODIE))
    expect(find("BD-HD-XL")).toEqual(titles(HOODIE))
    const told = product("Jogger gótico", { description: "Va con la hoodie negra" })
    expect(find("hoodie", [...CATALOG, told])).toEqual(titles(HOODIE))
  })

  it("finds a word inside of another", () => {
    const sweatshirt = product("Medusa Sweatshirt")
    expect(find("shirt", [...CATALOG, sweatshirt])).toEqual(titles(sweatshirt))
    expect(find("sh", [...CATALOG, sweatshirt])).toEqual([])
  })

  it("forgives a slip to a word that nothing has", () => {
    expect(find("hodie")).toEqual(titles(HOODIE))
    expect(find("premiun")).toEqual(titles(HOODIE))
    expect(find("kinght")).toEqual(titles(SHORT))
    expect(find("camisteas")).toEqual(titles(LONG, SHORT, BLUE))
    // Half typed, and with a slip already.
    expect(find("demonai")).toEqual(titles(SWEATS))
    // Too short to tell a slip from another word.
    expect(find("rjo")).toEqual([])
  })

  it("does not call a slip what is the name of something else", () => {
    const rose = product("Camiseta Rose")
    const rope = product("Camiseta Rope")
    expect(find("rope", [rose, rope])).toEqual(titles(rope))
  })

  it("puts first what it is the name of, and then what is filed under it", () => {
    const jogger = product("Jogger gótico negro", { categories: ["Joggers y buzos"] })
    const buzo = product("Buzo gótico negro", { categories: ["Joggers y buzos"] })
    expect(find("buzo negro", [jogger, buzo])).toEqual(titles(buzo, jogger))
    expect(find("joggers", [buzo, jogger])).toEqual(titles(jogger, buzo))
    expect(find("jogers", [buzo, jogger])).toEqual(titles(jogger, buzo))
  })

  it("puts first the word as it was typed", () => {
    const withWhite = product("Camiseta negra con blanco")
    const white = product("Camiseta blanca con negro")
    expect(find("blanca", [withWhite, white])).toEqual(titles(white, withWhite))
    expect(find("blanco", [white, withWhite])).toEqual(titles(withWhite, white))
  })

  it("keeps the order they came in when they are as good", () => {
    expect(find("gotica")).toEqual(titles(HOODIE, LONG, SHORT, BLUE, SWEATS))
    expect(find("gotica", [BLUE, LONG])).toEqual(titles(BLUE, LONG))
  })

  it("is not thrown off by a word that only a description has", () => {
    const told = product("Camiseta oversize", { description: "Camisa con mangas a los codos" })
    expect(find("camisa manga corta", [...CATALOG, told])).toEqual(titles(SHORT))
    expect(find("camisas rojas", [...CATALOG, told])).toEqual(titles(SHORT))
  })

  it("guesses again when what was sure leaves nothing", () => {
    // "Roma" is the name of one, so it is no slip of "roja"... until nothing
    // else is called both.
    const roma = product("Gorra Roma")
    expect(find("roma", [...CATALOG, roma])).toEqual(titles(roma))
    expect(find("camiseta roma", [SHORT, roma])).toEqual(titles(SHORT))
  })

  it("says nothing matches when nothing does", () => {
    expect(find("zapatos")).toEqual([])
    expect(find("hoodie zapatos")).toEqual([])
  })

  it("finds a product with no sizes by its name", () => {
    const empty = product("Gorra gótica", { variants: [] })
    expect(find("gorra", [...CATALOG, empty])).toEqual(titles(empty))
  })
})

describe("a size among the words", () => {
  it("is the products that come in it, whatever is left of them", () => {
    const { found, sizes } = findProducts(CATALOG, "hoodie m")
    expect(found.map(({ title }) => title)).toEqual(titles(HOODIE))
    expect(sizes).toEqual(["m"])
    expect(find("hoodie l")).toEqual([])
    expect(find("en talla xl")).toEqual(titles(HOODIE))
  })

  it("is the same one in any spelling", () => {
    const big = product("Hoodie grande", { variants: [size("XXL")] })
    expect(find("2xl", [...CATALOG, big])).toEqual(titles(big))
    expect(find("unica")).toEqual(titles(SWEATS))
    expect(find("30")).toEqual(titles(SWEATS))
  })

  it("is any of them when there are several", () => {
    expect(findProducts(CATALOG, "s xl").sizes).toEqual(["s", "xl"])
    expect(find("s xl")).toEqual(titles(HOODIE, SHORT))
  })

  it("is only one if something is made in it", () => {
    // Nothing comes in XXS here: it is looked for as a word, and is not one.
    expect(findProducts(CATALOG, "xxs")).toEqual({ found: [], sizes: [] })
  })

  it("is the first part of a variant that says more", () => {
    const shirt = product("T-Shirt", { variants: [size("S / Negro"), size("M / Blanco")] })
    expect(find("t-shirt s", [shirt])).toEqual(titles(shirt))
    expect(findProducts([shirt], "blanco m").sizes).toEqual(["m"])
    expect(comesIn(shirt, ["negro"])).toBe(false)
  })
})

describe("what there is to sell", () => {
  it("is any size with units, sold without them or not counted", () => {
    const sells = (...variants: FindableVariant[]) => canSell({ variants })
    expect(sells(size("S", 0), size("M", 2))).toBe(true)
    expect(sells(size("S", 0), size("M", 0))).toBe(false)
    expect(sells(size("S", 0, { allow_backorder: true }))).toBe(true)
    expect(sells(size("S", null))).toBe(true)
    expect(sells()).toBe(false)
  })

  it("is asked for some sizes alone", () => {
    expect(canSell(HOODIE, ["xl"])).toBe(true)
    expect(canSell(HOODIE, ["m"])).toBe(false)
    expect(canSell(HOODIE, ["m", "xl"])).toBe(true)
  })

  it("goes before what is sold out, each in the order it came", () => {
    const out = (title: string) => product(title, { variants: [size("M", 0)] })
    const list = [out("1"), product("2"), out("3"), product("4")]
    expect(soldOutApart(list).map((part) => part.map(({ title }) => title))).toEqual([
      ["2", "4"],
      ["1", "3"],
    ])
  })

  it("does not count as sold out what was never on sale", () => {
    const draft = product("Borrador", { status: "draft", variants: [size("M", 0)] })
    expect(isSoldOut(draft)).toBe(false)
    expect(isSoldOut({ ...draft, status: "published" })).toBe(true)
  })

  it("is sold out in a size that has none, with others left", () => {
    expect(isSoldOut(HOODIE)).toBe(false)
    expect(isSoldOut(HOODIE, ["m"])).toBe(true)
  })
})
