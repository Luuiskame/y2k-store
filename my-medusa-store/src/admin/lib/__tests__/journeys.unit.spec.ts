import { ACTIONS } from "../../../lib/analytics/visits"
import { setLang } from "../../i18n/lang"
import type { JourneyAction } from "../analytics"
import { paymentChoiceLabel } from "../analytics-format"
import { describeStep, formatElapsed } from "../journeys"

const step = (action: string, patch: Partial<JourneyAction> = {}): JourneyAction => ({
  at: 0,
  action,
  product_title: null,
  ...patch,
})

afterEach(() => setLang("es"))

describe("a visit, step by step", () => {
  it("is told in words", () => {
    const said = [
      step("view", { page: "/cart" }),
      step("view", { page: "/products/hoodie-cruz", product_title: "Hoodie Cruz Negra" }),
      step("select_size", { product: "hoodie-cruz", size: "M" }),
      step("select_size", { product: "hoodie-cruz", size: "L", sold_out: true }),
      step("add_to_cart", {
        product: "hoodie-cruz",
        product_title: "Hoodie Cruz Negra",
        size: "M",
        quantity: 2,
      }),
      step("add_to_cart", { product: "gorra-negra", quantity: 1 }),
      step("remove_from_cart", {}),
      step("search", { detail: "calavera", results: 4 }),
      step("search", { detail: "bufanda", results: 0 }),
      step("filter", { detail: "category:camisetas-de-compresion" }),
      step("filter", { detail: "size:xl" }),
      step("filter", { detail: "sort:price_asc" }),
      step("checkout_step", { detail: "payment" }),
      step("payment_method", { detail: "transferencia_bac" }),
      step("whatsapp", {}),
      step("whatsapp", { detail: "contra-entrega" }),
      step("purchase", {}),
    ].map(describeStep)

    expect(said).toEqual([
      "Vio: Carrito",
      "Vio: Hoodie Cruz Negra",
      "Eligió la talla M",
      "Tocó la talla L, que está agotada",
      "Agregó al carrito: 2× Hoodie Cruz Negra (M)",
      "Agregó al carrito: Gorra negra",
      "Quitó algo del carrito",
      "Buscó «calavera»",
      "Buscó «bufanda» y no salió nada",
      "Filtró por Camisetas de compresion",
      "Filtró por talla XL",
      "Cambió el orden",
      "Checkout: Forma de pago",
      "Eligió pagar con Transferencia BAC",
      "Abrió WhatsApp",
      "Abrió WhatsApp para pagar contra entrega",
      "Compró",
    ])
  })

  it("has words for everything a visit is kept with, in both languages", () => {
    for (const lang of ["es", "en"] as const) {
      setLang(lang)
      const unknown = describeStep(step("teletransporte"))
      for (const action of ACTIONS) {
        const said = describeStep(step(action, { detail: "x", size: "M", page: "/" }))
        expect([action, said.length > 0, said !== unknown]).toEqual([action, true, true])
        expect(said).not.toMatch(/undefined|null|NaN/)
      }
    }
  })

  it("says how far into the visit each step was", () => {
    expect([0, 45, 723, 3723].map(formatElapsed)).toEqual([
      "0:00",
      "0:45",
      "12:03",
      "1:02:03",
    ])
  })
})

describe("how they chose to pay", () => {
  it("reads the short names visits are kept with", () => {
    expect(paymentChoiceLabel("contra_entrega")).toBe("Contra entrega")
    expect(paymentChoiceLabel("transferencia_bac")).toBe("Transferencia BAC")
    setLang("en")
    expect(paymentChoiceLabel("contra_entrega")).toBe("Cash on delivery")
  })
})
