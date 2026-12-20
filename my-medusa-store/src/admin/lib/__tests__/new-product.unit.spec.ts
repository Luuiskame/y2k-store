import {
  EMPTY_PRODUCT,
  FiledProduct,
  ProductForm,
  isBlankProduct,
  likeProduct,
  parseProductDraft,
  toProductInput,
  validateProduct,
} from "../new-product"

const form = (patch: Partial<ProductForm> = {}): ProductForm => ({
  title: " Hoodie roja ",
  price: "L 1,250",
  description: "",
  sizes: [{ size: "M", units: 2 }],
  photos: ["https://m/1.jpg"],
  collection_id: null,
  category_ids: [],
  tag_ids: [],
  ...patch,
})

const missing = (of: ProductForm, status: "published" | "draft" = "published") =>
  validateProduct(of, status).map(({ field }) => field)

describe("what a new product needs", () => {
  it("is a photo, a name, a price and a size", () => {
    expect(missing(form())).toEqual([])
    expect(missing(EMPTY_PRODUCT)).toEqual(["photos", "title", "price", "sizes"])
    expect(missing(form({ title: "  ", price: "mil" }))).toEqual(["title", "price"])
  })

  it("is the same for a draft, but for the photo and the units", () => {
    expect(missing(form({ photos: [] }), "draft")).toEqual([])
    expect(missing(EMPTY_PRODUCT, "draft")).toEqual(["title", "price", "sizes"])
  })

  it("is one unit of some size, or it would go on sale sold out", () => {
    const none = { sizes: [{ size: "M", units: 0 }, { size: "L", units: 0 }] }
    expect(missing(form(none))).toEqual(["sizes"])
    expect(missing(form(none), "draft")).toEqual([])
    expect(missing(form({ sizes: [...none.sizes, { size: "XL", units: 1 }] }))).toEqual([])
  })

  it("is a name no other product has", () => {
    const said = (of: ProductForm) =>
      validateProduct(of, "draft", true).map(({ message }) => message)
    expect(said(form())).toHaveLength(1)
    // With nothing typed, that it is missing is all there is to say.
    expect(said(form({ title: "" }))).toHaveLength(1)
    expect(said(form())).not.toEqual(said(form({ title: "" })))
  })

  it("tells a missing price from one it cannot read", () => {
    const said = (price: string) => validateProduct(form({ price }), "draft")[0].message
    expect(said("")).not.toBe(said("mil"))
  })
})

it("is sent as numbers and clean text", () => {
  expect(toProductInput(form({ description: "  " }), "draft")).toEqual({
    title: "Hoodie roja",
    description: null,
    price: 1250,
    sizes: [{ size: "M", units: 2 }],
    photos: ["https://m/1.jpg"],
    collection_id: null,
    category_ids: [],
    tag_ids: [],
    status: "draft",
  })
})

describe("a product like another one", () => {
  const variant = (title: string, base_price = 1250) => ({
    id: `variant_${title}`,
    title,
    sku: `SKU-${title}`,
    price: 990,
    base_price,
    available: 3,
    allow_backorder: false,
    stock: { stocked: 4, reserved: 1 },
  })
  const product: FiledProduct = {
    id: "prod_1",
    title: "Hoodie negra con rojo",
    thumbnail: "https://m/1.jpg",
    status: "published",
    categories: ["Hoodies"],
    keywords: "Hoodies góticas Unisex Best sellers",
    description: "Para el frío",
    takes_sizes: true,
    collection_id: "pcol_1",
    category_ids: ["pcat_1"],
    tags: [
      { id: "ptag_1", value: "Unisex" },
      { id: "ptag_2", value: "Best sellers" },
      { id: "ptag_3", value: "BestSeller" },
    ],
    variants: [variant("M"), variant("L")],
  }

  it("shares all but the photos, the units and being a best seller", () => {
    expect(likeProduct(product)).toEqual({
      title: "Hoodie negra con rojo",
      // What it costs without the sale it is in.
      price: "1250",
      description: "Para el frío",
      sizes: [
        { size: "M", units: 0 },
        { size: "L", units: 0 },
      ],
      collection_id: "pcol_1",
      category_ids: ["pcat_1"],
      tag_ids: ["ptag_1"],
    })
  })

  it("leaves to be typed what it cannot tell", () => {
    const apart = { ...product, variants: [variant("M"), variant("2XL", 1400)] }
    expect(likeProduct(apart).price).toBe("")
    // Sold by size and color: the form only takes sizes.
    expect(likeProduct({ ...product, takes_sizes: false }).sizes).toEqual([])
  })
})

describe("the form kept on the phone", () => {
  it("comes back as it was left", () => {
    const left = form({
      collection_id: "pcol_1",
      category_ids: ["pcat_1"],
      tag_ids: ["ptag_1"],
    })
    expect(parseProductDraft(JSON.stringify(left))).toEqual(left)
  })

  it("comes back from before it had a category", () => {
    const { category_ids, ...old } = form()
    expect(parseProductDraft(JSON.stringify(old))).toEqual(form({ category_ids }))
  })

  it("is ignored when it is not one", () => {
    expect([null, undefined, "", "{", "[]", "3", '{"title":"x"}'].map(parseProductDraft)).toEqual(
      Array(7).fill(null)
    )
  })

  it("loses only what cannot be read", () => {
    const odd = { title: 7, sizes: [{ size: "M", units: 1 }, { size: "L" }, null], photos: ["a", 2] }
    expect(parseProductDraft(JSON.stringify(odd))).toEqual({
      ...EMPTY_PRODUCT,
      sizes: [{ size: "M", units: 1 }],
      photos: ["a"],
    })
  })

  it("is not kept while there is nothing in it", () => {
    expect(isBlankProduct(EMPTY_PRODUCT)).toBe(true)
    expect(isBlankProduct({ ...EMPTY_PRODUCT, title: "  " })).toBe(true)
    expect(isBlankProduct({ ...EMPTY_PRODUCT, tag_ids: ["ptag_1"] })).toBe(false)
    expect(isBlankProduct({ ...EMPTY_PRODUCT, category_ids: ["pcat_1"] })).toBe(false)
    expect(isBlankProduct(form())).toBe(false)
  })
})
