import { parsePrice, priceText } from "../price"

describe("a price typed on a phone", () => {
  it.each([
    ["750", 750],
    ["749.5", 749.5],
    ["749,50", 749.5],
    ["1250", 1250],
    ["1,250", 1250],
    ["1.250", 1250],
    ["1,250.50", 1250.5],
    ["1.250,50", 1250.5],
    ["12,345,678", null],
    ["L 1,250", 1250],
    ["l. 750", 750],
    [" 1 250 ", 1250],
    ["750.", 750],
  ])("%s", (typed, amount) => {
    expect(parsePrice(typed)).toBe(amount)
  })

  it.each(["", "mil", "0", "-5", "7.5.0", "1,25,0", "750 lps", "1e3"])(
    "%p is not one",
    (typed) => {
      expect(parsePrice(typed)).toBeNull()
    }
  )

  it("is read back as it is shown", () => {
    expect([750, 749.5, 1250.05].map(priceText)).toEqual(["750", "749.50", "1250.05"])
    expect([750, 749.5, 1250.05].map((amount) => parsePrice(priceText(amount)))).toEqual([750, 749.5, 1250.05])
  })
})
