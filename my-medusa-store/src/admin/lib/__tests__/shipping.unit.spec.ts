import { setLang } from "../../i18n/lang"
import {
  ShippingOrder,
  contentText,
  courierFields,
  courierText,
  formAmount,
  localPhone,
  placeParts,
  shippingInfo,
  standingPayment,
} from "../shipping"

const money = (amount: number) => `L ${amount.toFixed(2)}`

const address = {
  first_name: "  María José ",
  last_name: "Pérez  López",
  phone: "9876-5432",
  address_1: "Col. Los Andes, 3 calle, casa 12",
  address_2: "Frente a pulpería La Bendición",
  company: "Portón negro",
  city: "San Juan Pueblo, La Masica",
  province: "Atlántida",
  country_code: "hn",
}

const order = (overrides: Partial<ShippingOrder> = {}): ShippingOrder => ({
  display_id: 1234,
  created_at: "2026-12-20T15:30:00.000Z",
  total: 1880,
  metadata: {},
  shipping_address: address,
  items: [{ quantity: 2 }, { quantity: 1 }],
  payment_collections: [
    {
      payments: [
        {
          id: "pay_1",
          provider_id: "pp_transferencia-bac_transferencia-bac",
          amount: 1880,
          captured_at: "2026-12-20T16:00:00.000Z",
        },
      ],
    },
  ],
  ...overrides,
})

const codOrder = (captured = false) =>
  order({
    metadata: { contra_entrega: { surcharge_rate: 0.05, surcharge: 94, collect_total: 1974 } },
    payment_collections: [
      {
        payments: [
          {
            id: "pay_2",
            provider_id: "pp_contra-entrega_contra-entrega",
            amount: 1880,
            captured_at: captured ? "2026-12-21T10:00:00.000Z" : null,
          },
        ],
      },
    ],
  })

afterEach(() => setLang("es"))

describe("placeParts", () => {
  it("keeps the town alone for the form's search, and the rest to tell it apart", () => {
    expect(placeParts("San Juan Pueblo, La Masica", "Atlántida")).toEqual({
      place: "San Juan Pueblo",
      detail: "La Masica, Atlántida",
    })
    expect(placeParts("San Pedro Sula", "Cortés")).toEqual({
      place: "San Pedro Sula",
      detail: "Cortés",
    })
  })

  it("does not say the department twice, and copes with blanks", () => {
    expect(placeParts("Tela, Atlántida", "Atlántida")).toEqual({
      place: "Tela",
      detail: "Atlántida",
    })
    expect(placeParts("  Comayagua ", "Comayagua")).toEqual({
      place: "Comayagua",
      detail: "Comayagua",
    })
    expect(placeParts("", "Cortés")).toEqual({ place: "", detail: "Cortés" })
    expect(placeParts(null, null)).toEqual({ place: "", detail: "" })
  })
})

describe("localPhone", () => {
  it("gives a Honduran number as its eight digits, however it was typed", () => {
    for (const typed of ["98765432", "9876-5432", "+504 9876 5432", "504-9876-5432", " 9876 5432 "]) {
      expect(localPhone(typed, "hn")).toEqual({ copy: "98765432", shown: "9876-5432" })
    }
  })

  it("keeps the country of a number from abroad", () => {
    expect(localPhone("+1 305 555 1234", "hn")).toEqual({
      copy: "+13055551234",
      shown: "+1 305 555 1234",
    })
  })

  it("copies what was typed when it is not a number it can read", () => {
    expect(localPhone("pedir por DM", "hn")).toEqual({
      copy: "pedir por DM",
      shown: "pedir por DM",
    })
    expect(localPhone("", "hn")).toBeNull()
    expect(localPhone(null)).toBeNull()
  })
})

describe("formAmount", () => {
  it("writes an amount the way a number box takes it", () => {
    expect(formAmount(1974)).toBe("1974")
    expect(formAmount(1974.5)).toBe("1974.50")
    expect(formAmount(0.1 + 0.2)).toBe("0.30")
    expect(formAmount(12345.678)).toBe("12345.68")
  })
})

describe("contentText", () => {
  it("counts the pieces in Spanish", () => {
    expect(contentText(1)).toBe("Ropa (1 pieza)")
    expect(contentText(3)).toBe("Ropa (3 piezas)")
  })
})

describe("shippingInfo", () => {
  it("splits the order the way the delivery company's form asks for it", () => {
    expect(shippingInfo(order())).toEqual({
      orderNumber: "1234",
      createdAt: "2026-12-20T15:30:00.000Z",
      name: "María José Pérez López",
      phone: { copy: "98765432", shown: "9876-5432" },
      place: "San Juan Pueblo",
      placeDetail: "La Masica, Atlántida",
      address: "Col. Los Andes, 3 calle, casa 12",
      reference1: "Frente a pulpería La Bendición",
      reference2: "Portón negro",
      pieces: 3,
      collect: null,
      paid: true,
      method: "transfer",
    })
  })

  it("has nothing to ship without an address", () => {
    expect(shippingInfo(order({ shipping_address: null }))).toBeNull()
  })

  it("says how much cash to collect on a contra entrega order, surcharge included", () => {
    const info = shippingInfo(codOrder())!
    expect(info.method).toBe("cod")
    expect(info.collect).toBe(1974)
    expect(info.paid).toBe(false)
  })

  it("collects nothing once a contra entrega order is marked collected", () => {
    const info = shippingInfo(codOrder(true))!
    expect(info.collect).toBeNull()
    expect(info.paid).toBe(true)
  })

  it("falls back to the payment's amount when the order kept no figure", () => {
    const base = codOrder()
    const info = shippingInfo({ ...base, metadata: {} })!
    expect(info.collect).toBe(1880)
  })

  it("finds the phone on the billing address or the customer when the shipping one has none", () => {
    const noPhone = { ...address, phone: "" }
    expect(
      shippingInfo(order({ shipping_address: noPhone, billing_address: { phone: "3344-5566" } }))!
        .phone
    ).toEqual({ copy: "33445566", shown: "3344-5566" })
    expect(
      shippingInfo(order({ shipping_address: noPhone, customer: { phone: "+50422223333" } }))!.phone
    ).toEqual({ copy: "22223333", shown: "2222-3333" })
    expect(shippingInfo(order({ shipping_address: noPhone }))!.phone).toBeNull()
  })

  it("reads an order with no number, items or payment", () => {
    const info = shippingInfo({ shipping_address: address })!
    expect(info.orderNumber).toBeNull()
    expect(info.pieces).toBe(0)
    expect(info.method).toBeNull()
    expect(info.collect).toBeNull()
  })

  it("goes by the payment that was not canceled", () => {
    const payment = standingPayment({
      payment_collections: [
        {
          payments: [
            { id: "old", provider_id: "pp_contra-entrega_contra-entrega", canceled_at: "2026-12-01" },
            { id: "new", provider_id: "pp_transferencia-bac_transferencia-bac" },
          ],
        },
      ],
    })
    expect(payment?.id).toBe("new")
  })
})

describe("courierFields", () => {
  it("lists the six boxes in the form's order, numbered 1 to 6", () => {
    const fields = courierFields(shippingInfo(order())!)
    expect(fields.map((field) => [field.key, field.id, field.group])).toEqual([
      [1, "place", "location"],
      [2, "address", "location"],
      [3, "reference1", "location"],
      [4, "reference2", "location"],
      [5, "name", "contact"],
      [6, "phone", "contact"],
    ])
    expect(fields.map((field) => field.copy)).toEqual([
      "San Juan Pueblo",
      "Col. Los Andes, 3 calle, casa 12",
      "Frente a pulpería La Bendición",
      "Portón negro",
      "María José Pérez López",
      "98765432",
    ])
    expect(fields[0].detail).toBe("La Masica, Atlántida")
    expect(fields[5].shown).toBe("9876-5432")
  })

  it("leaves an empty box with nothing to copy", () => {
    const fields = courierFields(
      shippingInfo(order({ shipping_address: { ...address, company: "", phone: "" } }))!
    )
    expect(fields.find((field) => field.id === "reference2")?.copy).toBe("")
    expect(fields.find((field) => field.id === "phone")?.copy).toBe("")
  })
})

describe("courierText", () => {
  it("puts everything in one message, in Spanish whatever the panel's language", () => {
    setLang("en")
    expect(courierText(shippingInfo(codOrder())!, money, "Y2K Fit")).toBe(
      [
        "Pedido #1234 · Y2K Fit",
        "Poblado o municipio: San Juan Pueblo (La Masica, Atlántida)",
        "Dirección exacta: Col. Los Andes, 3 calle, casa 12",
        "Referencia 1: Frente a pulpería La Bendición",
        "Referencia 2: Portón negro",
        "Nombre completo: María José Pérez López",
        "Teléfono: 9876-5432",
        "Cobrar al entregar: L 1974.00",
        "Contenido: Ropa (3 piezas)",
      ].join("\n")
    )
  })

  it("leaves out what the order does not have and says when not to collect", () => {
    const text = courierText(
      shippingInfo(order({ shipping_address: { ...address, address_2: "", company: "" } }))!,
      money,
      "Y2K Fit"
    )
    expect(text).not.toMatch(/Referencia/)
    expect(text).toMatch(/^No cobrar: ya está pagado$/m)

    const unpaidTransfer = order({
      payment_collections: [
        { payments: [{ id: "p", provider_id: "pp_transferencia-bac_transferencia-bac" }] },
      ],
    })
    expect(courierText(shippingInfo(unpaidTransfer)!, money, "Y2K Fit")).toMatch(/^No cobrar$/m)
  })
})
