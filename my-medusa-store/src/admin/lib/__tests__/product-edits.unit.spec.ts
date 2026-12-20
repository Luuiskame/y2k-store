import {
  EditableProduct,
  Edits,
  NO_EDITS,
  basePrice,
  belowOrders,
  changesOf,
  overCurrent,
  pendingEdits,
  withSize,
  withUnits,
} from "../product-edits"

/** Units by size, in the order they are read: `{ S: 1, M: 4 }`. */
const product = (
  units: Record<string, number | null>,
  price: number | Record<string, number> = 750
): EditableProduct => ({
  id: "prod_1",
  title: "Hoodie roja",
  thumbnail: null,
  status: "published",
  categories: [],
  keywords: "",
  description: "",
  takes_sizes: true,
  variants: Object.entries(units).map(([title, stocked]) => ({
    id: `var_${title}`,
    title,
    sku: null,
    price: 500,
    base_price: typeof price === "number" ? price : price[title],
    available: stocked,
    allow_backorder: false,
    stock: stocked === null ? null : { stocked, reserved: 0 },
  })),
})

const set = (of: EditableProduct, size: string, units: number, edits: Edits = NO_EDITS) =>
  withUnits(edits, of.variants.find(({ title }) => title === size)!, units)

describe("units", () => {
  const shown = product({ S: 1, M: 4 })

  it("are a change while they are not what the warehouse has", () => {
    const edits = set(shown, "S", 3)
    expect(changesOf(shown, edits)).toEqual({
      changes: { stock: [{ variant_id: "var_S", units: 3, was: 1 }] },
      count: 1,
      badPrice: false,
      valid: true,
    })
    expect(set(shown, "S", 1, edits)).toEqual(NO_EDITS)
  })

  it("cannot be fewer than open orders have set aside", () => {
    const of = product({ S: 4 })
    of.variants[0].stock = { stocked: 4, reserved: 2 }
    const saved = (units: number) => changesOf(of, set(of, "S", units)).valid
    expect([0, 1, 2, 3].map(saved)).toEqual([false, false, true, true])
    // What the warehouse already says is not for this screen to judge.
    expect(belowOrders(of.variants[0], undefined)).toBe(false)
  })

  it("say how many there were when they were first changed", () => {
    // An order left while the card was open, and the list was read again.
    const edits = set(shown, "S", 2)
    const now = product({ S: 0, M: 4 })
    const later = set(now, "S", 3, pendingEdits(now, edits))
    expect(changesOf(now, later).changes.stock).toEqual([{ variant_id: "var_S", units: 3, was: 1 }])
  })

  it("are over what there is now once the owner was told", () => {
    const now = product({ S: 0, M: 4 })
    const edits = overCurrent(set(shown, "S", 2))
    expect(changesOf(now, edits).changes.stock).toEqual([{ variant_id: "var_S", units: 2, was: 0 }])
    expect(changesOf(now, set(now, "S", 5, edits)).changes.stock).toEqual([
      { variant_id: "var_S", units: 5, was: 0 },
    ])
  })

  it("untouched are not a change when the warehouse's move", () => {
    const back = set(shown, "S", 1, set(shown, "S", 2))
    const now = product({ S: 0, M: 4 })
    expect(changesOf(now, pendingEdits(now, back)).count).toBe(0)
  })

  it("of a size that is not one number cannot be changed", () => {
    const kit = product({ S: null })
    expect(set(kit, "S", 2)).toEqual(NO_EDITS)
  })
})

describe("sizes to add", () => {
  it("start with one unit, in their place", () => {
    const some = withSize(withSize(withSize([], "xl"), "S"), "Única")
    expect(some).toEqual([
      { size: "S", units: 1 },
      { size: "XL", units: 1 },
      { size: "Única", units: 1 },
    ])
  })

  it("are not added twice, nor empty", () => {
    const some = withSize([], "XXL")
    expect(withSize(some, "2xl")).toBe(some)
    expect(withSize(some, "  ")).toBe(some)
  })
})

describe("the price", () => {
  it("is one only when every size has the same", () => {
    expect(basePrice(product({ S: 1, M: 1 }))).toBe(750)
    expect(basePrice(product({ S: 1, M: 1 }, { S: 750, M: 800 }))).toBeNull()
    expect(basePrice(product({}))).toBeNull()
  })

  it("is a change when it is another one, however it is typed", () => {
    const of = product({ S: 1 })
    const typed = (price: string) => changesOf(of, { ...NO_EDITS, price })
    expect(typed("800")).toMatchObject({ changes: { price: 800 }, count: 1 })
    expect(typed("750.00")).toMatchObject({ changes: {}, count: 0, badPrice: false })
    // Counted, so there is something to undo, and not sent.
    expect(typed("mil")).toEqual({ changes: {}, count: 1, badPrice: true, valid: false })
    expect(typed("")).toMatchObject({ count: 1, badPrice: true, valid: false })
  })
})

describe("what is left to save once the product is read again", () => {
  it("is what it does not say yet", () => {
    const edits: Edits = {
      ...set(product({ S: 1, M: 4 }), "S", 3),
      added: [
        { size: "L", units: 1 },
        { size: "XXL", units: 2 },
      ],
      price: "800",
    }
    const now = product({ S: 3, M: 4, "2XL": 2 }, 800)
    expect(pendingEdits(now, edits)).toEqual({
      units: {},
      added: [{ size: "L", units: 1 }],
      price: null,
    })
  })

  it("is the very same object when nothing was saved, so nothing is drawn again", () => {
    const of = product({ S: 1 })
    const edits: Edits = { ...set(of, "S", 3), price: "mil" }
    expect(pendingEdits(of, edits)).toBe(edits)
    expect(pendingEdits(of, NO_EDITS)).toBe(NO_EDITS)
  })
})
