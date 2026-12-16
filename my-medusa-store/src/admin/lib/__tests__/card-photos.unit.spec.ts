import {
  CARD_PHOTO_STYLES,
  CardChoice,
  arrange,
  choiceMetadata,
  choiceOf,
  isUnisex,
  manPhotoOf,
  onlySmallLeft,
  photosOf,
  sameChoice,
} from "../card-photos"

const HIM = "https://m/1.webp"
const BACK = "https://m/2.webp"
const HER = "https://m/3.webp"
const APART = "https://m/thumb.webp"

const product = (metadata: Record<string, unknown> | null = null, extra = {}) => ({
  thumbnail: HIM as string | null,
  images: [HIM, BACK, HER].map((url) => ({ url })),
  metadata,
  ...extra,
})

const choice = (patch: Partial<CardChoice> = {}): CardChoice => ({
  woman: HER,
  style: null,
  first: null,
  ...patch,
})

/** Who goes where, short: "split him|her". */
const said = (...args: Parameters<typeof arrange>) => {
  const { style, main, other } = arrange(...args)
  const who = (photo: typeof main) => (photo.woman ? "her" : "him")
  return other ? `${style} ${who(main)}|${who(other)}` : `${style} only ${main.url}`
}

describe("what is saved on a product", () => {
  it("is nothing until a photo is marked", () => {
    const none = { woman: null, style: null, first: null }
    expect(choiceOf(product())).toEqual(none)
    expect(choiceOf(product({ care: "wash cold" }))).toEqual(none)
    expect(choiceOf({})).toEqual(none)
  })

  it("comes back as it was saved", () => {
    for (const saved of [
      choice(),
      choice({ style: "corner" }),
      choice({ style: "split", first: "woman" }),
      choice({ first: "man" }),
    ]) {
      expect(choiceOf(product(choiceMetadata(saved)))).toEqual(saved)
    }
  })

  it("touches its own three keys, and empties them without a photo", () => {
    expect(choiceMetadata(choice({ woman: null, style: "corner", first: "man" }))).toEqual({
      card_woman_photo: "",
      card_photo_style: "",
      card_photo_first: "",
    })
  })

  it("forgets a photo that was deleted, and values it does not know", () => {
    const saved = choiceMetadata(choice())
    expect(choiceOf(product(saved, { images: [{ url: HIM }, { url: BACK }] })).woman).toBeNull()
    expect(
      choiceOf(product({ ...saved, card_photo_style: "carousel", card_photo_first: 7 }))
    ).toEqual(choice())
  })

  it("is compared field by field, to know whether there is something to save", () => {
    expect(sameChoice(choice(), choice())).toBe(true)
    expect(sameChoice(choice(), choice({ woman: BACK }))).toBe(false)
    expect(sameChoice(choice(), choice({ style: "split" }))).toBe(false)
    expect(sameChoice(choice(), choice({ first: "man" }))).toBe(false)
  })
})

describe("the photos of a product", () => {
  it("include a main photo uploaded apart from the gallery, first", () => {
    expect(photosOf(product())).toEqual([HIM, BACK, HER])
    expect(photosOf(product(null, { thumbnail: APART }))).toEqual([APART, HIM, BACK, HER])
    expect(photosOf(product(null, { thumbnail: null }))).toEqual([HIM, BACK, HER])
    expect(photosOf({})).toEqual([])
  })

  it("give the man the main one, unless it is hers", () => {
    expect(manPhotoOf(product(), HER)).toBe(HIM)
    expect(manPhotoOf(product(null, { thumbnail: HER }), HER)).toBe(HIM)
    expect(manPhotoOf(product(null, { thumbnail: APART }), APART)).toBe(HIM)
    expect(manPhotoOf(product(null, { thumbnail: null }), HER)).toBe(HIM)
    expect(manPhotoOf({ thumbnail: HER, images: [{ url: HER }] }, HER)).toBeNull()
  })
})

describe("who goes where", () => {
  it("side by side keeps him on the left whatever is left", () => {
    expect(said(product(), choice(), "split", false)).toBe("split him|her")
    expect(said(product(), choice(), "split", true)).toBe("split him|her")
  })

  it("gives her the big photo where only small sizes are left", () => {
    expect(said(product(), choice(), "corner", true)).toBe("corner her|him")
    expect(said(product(), choice(), "corner", false)).toBe("corner him|her")
  })

  it("does what the owner says first", () => {
    expect(said(product(), choice({ first: "woman" }), "split", false)).toBe("split her|him")
    expect(said(product(), choice({ first: "man" }), "corner", true)).toBe("corner him|her")
    expect(said(product(), choice({ style: "corner" }), "split", true)).toBe("corner her|him")
    expect(said(product(), choice({ style: "split" }), "corner", true)).toBe("split him|her")
  })

  it("leaves the one photo alone when there are not two people", () => {
    expect(said(product(), choice({ woman: null }), "corner", true)).toBe(`corner only ${HIM}`)
    expect(said({ thumbnail: HER, images: [{ url: HER }] }, choice(), "split", true)).toBe(
      `split only ${HER}`
    )
  })
})

describe("whether only small sizes are left", () => {
  const size = (value: string, quantity: number | null, extra = {}) => ({
    manage_inventory: true,
    allow_backorder: false,
    inventory_quantity: quantity,
    options: [{ value }],
    ...extra,
  })

  it("looks at what can still be bought", () => {
    expect(onlySmallLeft([size("S", 2), size("M", 1), size("L", 0), size("XL", null)])).toBe(true)
    expect(onlySmallLeft([size(" xs ", 1)])).toBe(true)
    expect(onlySmallLeft([size("S", 2), size("XL", 1)])).toBe(false)
    expect(onlySmallLeft([size("S", 2), size("L", 0, { allow_backorder: true })])).toBe(false)
    expect(onlySmallLeft([size("S", 2), size("L", 0, { manage_inventory: false })])).toBe(false)
  })

  it("is not so when nothing is", () => {
    expect(onlySmallLeft([size("S", 0), size("M", 0)])).toBe(false)
    expect(onlySmallLeft([])).toBe(false)
  })
})

it("reads the Unisex tag however it was typed", () => {
  expect(isUnisex({ tags: [{ value: "Best sellers" }, { value: " UNISEX" }] })).toBe(true)
  expect(isUnisex({ tags: [{ value: "Uni-sex" }] })).toBe(true)
  expect(isUnisex({ tags: [{ value: "Best sellers" }] })).toBe(false)
  expect(isUnisex({})).toBe(false)
})

it("offers the two styles the store can draw", () => {
  expect(CARD_PHOTO_STYLES).toEqual(["split", "corner"])
})
