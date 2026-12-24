import {
  normalizeCartId,
  normalizeCount,
  normalizeFilter,
  normalizeHandle,
  normalizeOrderId,
  normalizePaymentMethod,
  normalizePlace,
  normalizeSearch,
  normalizeSize,
  normalizeStep,
  normalizeTag,
  productSizeKey,
  readInteraction,
  splitProductSize,
} from "../analytics/interactions"

describe("what shoppers do, before it is stored", () => {
  it("keeps product handles and refuses anything else", () => {
    expect(normalizeHandle("camiseta-cruz")).toBe("camiseta-cruz")
    expect(normalizeHandle(" Camiseta-Cruz ")).toBe("camiseta-cruz")
    expect(normalizeHandle("../admin")).toBeNull()
    expect(normalizeHandle("a".repeat(200))).toBeNull()
    expect(normalizeHandle({ $ne: null })).toBeNull()
  })

  it("keeps the sizes the catalog has", () => {
    for (const size of ["M", "2XL", "28", "M / Negro", "Única"]) {
      expect(normalizeSize(size)).toBe(size)
    }
    expect(normalizeSize("M|hoodie")).toBeNull()
    expect(normalizeSize("<b>M</b>")).toBeNull()
    expect(normalizeSize("x".repeat(31))).toBeNull()
  })

  it("lowercases searches and drops the ones with personal data", () => {
    expect(normalizeSearch("  Hoodie   NEGRO ")).toBe("hoodie negro")
    expect(normalizeSearch("compresión")).toBe("compresión")
    expect(normalizeSearch("=HYPERLINK(1)")).toBe("hyperlink 1")
    expect(normalizeSearch("ana@example.com")).toBeNull()
    expect(normalizeSearch("9999-1234")).toBeNull()
    expect(normalizeSearch("+504 9999 1234")).toBeNull()
    expect(normalizeSearch("a")).toBeNull()
    expect(normalizeSearch("x".repeat(500))).toHaveLength(60)
  })

  it("keeps campaign tags readable and bounded", () => {
    expect(normalizeTag("Black_Friday 2026 | Hoodies")).toBe("Black_Friday 2026 | Hoodies")
    expect(normalizeTag("{{campaign.name}}")).toBe("campaign.name")
    expect(normalizeTag("ana@example.com")).toBeNull()
    expect(normalizeTag("   ")).toBeNull()
    expect(normalizeTag("x".repeat(500))).toHaveLength(80)
  })

  it("only knows the steps there are", () => {
    expect(normalizeStep("payment")).toBe("payment")
    expect(normalizeStep("pago")).toBeNull()
  })

  it("names payment methods without Medusa's prefix", () => {
    expect(normalizePaymentMethod("pp_transferencia-bac_transferencia-bac")).toBe(
      "transferencia_bac"
    )
    expect(normalizePaymentMethod("pp_system_default")).toBe("system")
    expect(normalizePaymentMethod("'; drop table")).toBeNull()
  })

  it("takes filters by their kind", () => {
    expect(normalizeFilter("size:M")).toBe("size:m")
    expect(normalizeFilter("category:hoodies")).toBe("category:hoodies")
    expect(normalizeFilter("password:hunter2")).toBeNull()
  })

  it("takes places and ids by their shape", () => {
    expect(normalizePlace("contra-entrega")).toBe("contra-entrega")
    expect(normalizePlace("Hola, quiero…")).toBeNull()
    expect(normalizeCartId("cart_01KDPQ6Y8WQ2M4N7R9T1V3X5Z7")).toBe(
      "cart_01KDPQ6Y8WQ2M4N7R9T1V3X5Z7"
    )
    expect(normalizeCartId("order_01KDPQ6Y8WQ2M4N7R9T1V3X5Z7")).toBeNull()
    expect(normalizeOrderId("order_01KDPQ6Y8WQ2M4N7R9T1V3X5Z7")).not.toBeNull()
    expect(normalizeOrderId("order_1' or 1=1")).toBeNull()
  })

  it("caps counts", () => {
    expect(normalizeCount(3, 99)).toBe(3)
    expect(normalizeCount(5000, 99)).toBe(99)
    expect(normalizeCount(-1, 99)).toBeNull()
    expect(normalizeCount("3", 99)).toBeNull()
  })

  it("puts a product and a size in one field and takes them out again", () => {
    expect(splitProductSize(productSizeKey("camiseta-cruz", "M / Negro"))).toEqual({
      handle: "camiseta-cruz",
      size: "M / Negro",
    })
    expect(splitProductSize(productSizeKey("gorra", null))).toEqual({
      handle: "gorra",
      size: null,
    })
  })
})

describe("what a beacon says was done", () => {
  it("keeps what each event is about", () => {
    expect(
      readInteraction({ type: "select_size", product: "Hoodie-Noche", size: " M ", out: true })
    ).toEqual({
      type: "select_size",
      product: "hoodie-noche",
      size: "M",
      quantity: null,
      detail: null,
      results: null,
      soldOut: true,
    })
    expect(
      readInteraction({ type: "search", detail: "  Hoodie NEGRO ", results: 0 })
    ).toMatchObject({ type: "search", detail: "hoodie negro", results: 0 })
    expect(readInteraction({ type: "whatsapp", detail: "contra-entrega" })).toMatchObject({
      type: "whatsapp",
      detail: "contra-entrega",
    })
  })

  it("is only a sign of life when what it was about cannot be kept", () => {
    const phone = readInteraction({ type: "search", detail: "9999-1234", results: 0 })
    expect(phone).toMatchObject({ type: "ping", detail: null, results: null })
    expect(readInteraction({ type: "checkout_step", detail: "hack" }).type).toBe("ping")
    expect(readInteraction({ type: "payment_method" }).type).toBe("ping")
    expect(readInteraction({ type: "select_size", size: "<b>" }).type).toBe("ping")
  })

  it("does not need a detail where the event says enough", () => {
    expect(readInteraction({ type: "pageview" }).type).toBe("pageview")
    expect(readInteraction({ type: "whatsapp", detail: "¿?" })).toMatchObject({
      type: "whatsapp",
      detail: null,
    })
    expect(readInteraction({ type: "add_to_cart", qty: 500 })).toMatchObject({
      type: "add_to_cart",
      quantity: 99,
    })
  })
})
