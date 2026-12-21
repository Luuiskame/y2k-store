import {
  BODY_AREA,
  Font,
  LABEL_HEIGHT,
  LABEL_WIDTH,
  LabelData,
  Measure,
  Op,
  clampLines,
  fitSize,
  labelData,
  layoutLabel,
  wrapText,
} from "../label-layout"
import { ShippingInfo } from "../shipping"

/** Every letter as wide as half its size, plus the tracking: like a sans. */
const measure: Measure = (text, font) => {
  const chars = Array.from(text).length
  return chars * font.size * 0.55 + (font.tracking ?? 0) * font.size * Math.max(0, chars - 1)
}

const SANS: Font = { face: "sans", weight: 500, size: 10 }

const sender = { name: "Y2K Fit", phone: "8746-6059", web: "y2kfithn.com", handle: "@y2kfithn" }

const data = (overrides: Partial<LabelData> = {}): LabelData => ({
  orderNumber: "1234",
  date: "20 dic 2026",
  name: "María José Pérez López",
  phone: "9876-5432",
  place: "San Juan Pueblo",
  placeDetail: "La Masica, Atlántida",
  address: "Col. Los Andes, 3 calle, casa 12",
  reference1: "Frente a pulpería La Bendición",
  reference2: "Portón negro",
  collect: "L 1,974.00",
  paidNote: "",
  content: "Ropa (3 piezas)",
  sender,
  ...overrides,
})

const texts = (ops: Op[]) =>
  ops.filter((op): op is Extract<Op, { type: "text" }> => op.type === "text")

/** Left and right edge of a text as drawn. */
const span = (op: Extract<Op, { type: "text" }>) => {
  const width = measure(op.text, op.font)
  return op.align === "right" ? [op.x - width, op.x] : [op.x, op.x + width]
}

const expectInside = (ops: Op[]) => {
  for (const op of texts(ops)) {
    const [left, right] = span(op)
    expect([op.text, left >= 15.99]).toEqual([op.text, true])
    expect([op.text, right <= LABEL_WIDTH - 15.99]).toEqual([op.text, true])
    expect([op.text, op.y > 0 && op.y < LABEL_HEIGHT - 10]).toEqual([op.text, true])
  }
  for (const op of ops) {
    if (op.type === "rect" || op.type === "logo") {
      expect(op.x).toBeGreaterThanOrEqual(0)
      expect(op.x + op.w).toBeLessThanOrEqual(LABEL_WIDTH)
      expect(op.y + op.h).toBeLessThanOrEqual(LABEL_HEIGHT)
    }
  }
}

/** The recipient's lines: what sits between the header and the payment box. */
const bodyTexts = (ops: Op[]) =>
  texts(ops).filter((op) => op.y > BODY_AREA.top && op.y < BODY_AREA.bottom + 20)

describe("wrapText", () => {
  it("breaks at spaces, never past the width", () => {
    const lines = wrapText("uno dos tres cuatro cinco seis siete ocho", SANS, 60, measure)
    expect(lines.join(" ")).toBe("uno dos tres cuatro cinco seis siete ocho")
    for (const line of lines) {
      expect(measure(line, SANS)).toBeLessThanOrEqual(60)
    }
  })

  it("cuts a word that is wider than the line", () => {
    const lines = wrapText("Residencialloscastañosdelnorte bloque", SANS, 50, measure)
    expect(lines.join("")).toBe("Residencialloscastañosdelnortebloque")
    for (const line of lines) {
      expect(measure(line, SANS)).toBeLessThanOrEqual(50)
    }
  })

  it("gives nothing for nothing", () => {
    expect(wrapText("   ", SANS, 50, measure)).toEqual([])
  })
})

describe("clampLines", () => {
  it("keeps the first lines and ends the last one with an ellipsis that fits", () => {
    const lines = ["primera línea", "segunda línea", "tercera línea"]
    const clamped = clampLines(lines, 2, SANS, measure("segunda línea", SANS), measure)
    expect(clamped).toHaveLength(2)
    expect(clamped[1].endsWith("…")).toBe(true)
    expect(measure(clamped[1], SANS)).toBeLessThanOrEqual(measure("segunda línea", SANS))
    expect(clampLines(lines, 3, SANS, 100, measure)).toEqual(lines)
  })
})

describe("fitSize", () => {
  it("shrinks in half points until it fits, never under the minimum", () => {
    const size = fitSize("SANTA ROSA DE COPÁN", { ...SANS, size: 25 }, 200, 15, measure)
    expect(measure("SANTA ROSA DE COPÁN", { ...SANS, size })).toBeLessThanOrEqual(200)
    expect(size * 2).toBe(Math.round(size * 2))
    expect(fitSize("X".repeat(80), { ...SANS, size: 25 }, 100, 15, measure)).toBe(15)
    expect(fitSize("TELA", { ...SANS, size: 25 }, 200, 15, measure)).toBe(25)
  })
})

describe("labelData", () => {
  const info: ShippingInfo = {
    orderNumber: "77",
    createdAt: null,
    name: "Ana",
    phone: { copy: "98765432", shown: "9876-5432" },
    place: "Tela",
    placeDetail: "Atlántida",
    address: "Barrio El Centro",
    reference1: "",
    reference2: "",
    pieces: 1,
    collect: null,
    paid: true,
    method: "transfer",
  }
  const make = (patch: Partial<ShippingInfo>) =>
    labelData({ ...info, ...patch }, { money: (n) => `L ${n}`, date: "1 ene 2027", sender })

  it("says whether to collect, and what to say when not", () => {
    expect(make({}).collect).toBeNull()
    expect(make({}).paidNote).toBe("Pedido pagado")
    expect(make({ paid: false }).paidNote).toBe("Pago por transferencia")
    expect(make({ paid: false, method: null }).paidNote).toBe("")
    const cod = make({ method: "cod", paid: false, collect: 1974 })
    expect(cod.collect).toBe("L 1974")
    expect(cod.paidNote).toBe("")
  })

  it("names the contents", () => {
    expect(make({}).content).toBe("Ropa (1 pieza)")
    expect(make({ pieces: 0 }).content).toBe("Ropa")
    expect(make({}).phone).toBe("9876-5432")
    expect(make({ phone: null }).phone).toBe("")
  })
})

describe("layoutLabel", () => {
  it("draws the store, the order, the recipient and what to collect", () => {
    const ops = layoutLabel(data(), measure)
    const words = texts(ops).map((op) => op.text)
    for (const expected of [
      "Y2K Fit",
      "PEDIDO",
      "#1234",
      "20 dic 2026",
      "PARA",
      "María José Pérez López",
      "TEL.",
      "9876-5432",
      "SAN JUAN PUEBLO",
      "La Masica, Atlántida",
      "DIRECCIÓN EXACTA",
      "REFERENCIA 1",
      "REFERENCIA 2",
      "COBRAR AL",
      "ENTREGAR",
      "L 1,974.00",
      "Y2K Fit · Tel. 8746-6059",
      "Ropa (3 piezas)",
      "y2kfithn.com",
      "@y2kfithn",
    ]) {
      expect(words).toContain(expected)
    }
    expect(ops.some((op) => op.type === "logo")).toBe(true)
    expectInside(ops)
  })

  it("prints the amount white on a black box, and nothing grey", () => {
    const ops = layoutLabel(data(), measure)
    const amount = texts(ops).find((op) => op.text === "L 1,974.00")!
    expect(amount.color).toBe("white")
    const box = ops.find((op) => op.type === "rect" && op.fill && op.w > 100)
    expect(box).toBeDefined()
  })

  it("says not to collect on a paid order", () => {
    const ops = layoutLabel(data({ collect: null, paidNote: "Pedido pagado" }), measure)
    const words = texts(ops).map((op) => op.text)
    expect(words).toContain("NO COBRAR")
    expect(words).toContain("Pedido pagado")
    expect(words).not.toContain("COBRAR AL")
    expect(texts(ops).every((op) => op.color === "black")).toBe(true)
  })

  it("leaves out the order number and the references it does not have", () => {
    const words = texts(
      layoutLabel(data({ orderNumber: null, reference1: "", reference2: "" }), measure)
    ).map((op) => op.text)
    expect(words).not.toContain("PEDIDO")
    expect(words.some((word) => word.startsWith("#"))).toBe(false)
    expect(words.some((word) => word.startsWith("REFERENCIA"))).toBe(false)
  })

  it("writes the town as big as fits, up to 28 points", () => {
    const short = texts(layoutLabel(data({ place: "Tela" }), measure)).find(
      (op) => op.text === "TELA"
    )!
    expect(short.font.size).toBe(28)
    const long = texts(
      layoutLabel(data({ place: "Santa Rosa de Copán Aldea Las Flores" }), measure)
    ).filter((op) => op.font.weight === 800 && op.text === op.text.toUpperCase() && op.font.size >= 15)
    expect(long.length).toBeGreaterThan(0)
    expectInside(layoutLabel(data({ place: "Santa Rosa de Copán Aldea Las Flores" }), measure))
  })

  it("fits a very long address in the space it has, ending it with an ellipsis", () => {
    const long = "Residencial Los Castaños del Norte, bloque 4, casa 27, pasaje Los Laureles, ".repeat(8)
    const ops = layoutLabel(
      data({
        name: "Nombre Larguísimo De Una Persona Con Muchos Apellidos Compuestos Y Más",
        address: long,
        reference1: long,
        reference2: long,
      }),
      measure
    )
    expectInside(ops)
    for (const op of bodyTexts(ops)) {
      expect(op.y).toBeLessThanOrEqual(BODY_AREA.bottom)
    }
    expect(texts(ops).some((op) => op.text.endsWith("…"))).toBe(true)
    // The payment box and the sender are still there.
    const words = texts(ops).map((op) => op.text)
    expect(words).toContain("L 1,974.00")
    expect(words).toContain("Y2K Fit · Tel. 8746-6059")
  })

  it("uses the biggest letters when everything fits", () => {
    const ops = layoutLabel(data({ reference1: "", reference2: "" }), measure)
    const name = texts(ops).find((op) => op.text === "María José Pérez López")!
    expect(name.font.size).toBe(19)
  })
})
