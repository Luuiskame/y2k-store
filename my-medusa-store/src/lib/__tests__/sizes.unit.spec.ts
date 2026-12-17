import { cleanSize, compareSizes, hasRepeatedSize, sizeKey } from "../sizes"

describe("a size as it is saved", () => {
  it("is in capitals when it is a letter size, with no stray spaces", () => {
    expect(["xl", " m ", "xxl", "3xl", "2xs"].map(cleanSize)).toEqual([
      "XL",
      "M",
      "XXL",
      "3XL",
      "2XS",
    ])
  })

  it("stays as typed when it is something else", () => {
    expect(["Única", "30", "Talla  8", "un solo tamaño"].map(cleanSize)).toEqual([
      "Única",
      "30",
      "Talla 8",
      "un solo tamaño",
    ])
  })
})

describe("the same size in two spellings", () => {
  it.each([
    ["XXL", "2xl"],
    ["xxxl", "3XL"],
    ["XXS", "2xs"],
    ["Única", "UNICA"],
    [" m", "M"],
  ])("%s is %s", (one, other) => {
    expect(sizeKey(one)).toBe(sizeKey(other))
  })

  it("but XL is not XXL, nor 3 a 30", () => {
    expect(new Set(["XL", "XXL", "L", "3", "30"].map(sizeKey)).size).toBe(5)
  })

  it("is a repeated size in a list", () => {
    expect(hasRepeatedSize(["S", "XXL", "2xl"])).toBe(true)
    expect(hasRepeatedSize(["S", "XL", "XXL"])).toBe(false)
    expect(hasRepeatedSize([])).toBe(false)
  })
})

describe("the order of sizes", () => {
  it("is from small to large, then the rest, with numbers as numbers", () => {
    expect(
      ["Única", "XXL", "10", "S", "XL", "8", "XS", "L", "M"].sort(compareSizes)
    ).toEqual(["XS", "S", "M", "L", "XL", "XXL", "8", "10", "Única"])
  })

  it("reads the size at the start of a longer name", () => {
    expect(["L / Negro", "S / Negro", "M / Negro"].sort(compareSizes)).toEqual([
      "S / Negro",
      "M / Negro",
      "L / Negro",
    ])
  })
})
