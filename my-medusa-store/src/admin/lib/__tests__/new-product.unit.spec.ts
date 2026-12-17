import {
  EMPTY_PRODUCT,
  ProductForm,
  isBlankProduct,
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

  it("is the same for a draft, but for the photo", () => {
    expect(missing(form({ photos: [] }), "draft")).toEqual([])
    expect(missing(EMPTY_PRODUCT, "draft")).toEqual(["title", "price", "sizes"])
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
    tag_ids: [],
    status: "draft",
  })
})

describe("the form kept on the phone", () => {
  it("comes back as it was left", () => {
    const left = form({ collection_id: "pcol_1", tag_ids: ["ptag_1"] })
    expect(parseProductDraft(JSON.stringify(left))).toEqual(left)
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
    expect(isBlankProduct(form())).toBe(false)
  })
})
