import zlib from "zlib"

import { buildPdf, toGray } from "../pdf"

const latin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1")

/** A 2 × 2 grey picture: black, white, white, black. */
const picture = () => {
  const raw = new Uint8Array([0, 255, 255, 0])
  return { kind: "gray" as const, width: 2, height: 2, data: new Uint8Array(zlib.deflateSync(raw)) }
}

describe("buildPdf", () => {
  const bytes = buildPdf({
    width: 612,
    height: 792,
    picture: picture(),
    at: { x: 162, y: 40, w: 288, h: 432 },
    cut: { x: 162, y: 40, w: 288, h: 432 },
    caption: { text: "Recortá (por) la línea… \\ ok", x: 162, y: 488, size: 8 },
    title: "Guía del pedido #1234",
  })
  const text = latin1(bytes)

  it("is a PDF from start to end", () => {
    expect(text.startsWith("%PDF-1.4\n%")).toBe(true)
    expect(text.endsWith("%%EOF\n")).toBe(true)
  })

  it("points every entry of its table at the object it names", () => {
    const table = /xref\n0 (\d+)\n0000000000 65535 f \n((?:\d{10} 00000 n \n)+)/.exec(text)
    expect(table).not.toBeNull()
    const offsets = table![2].trim().split("\n").map((line) => Number(line.slice(0, 10)))
    expect(offsets).toHaveLength(Number(table![1]) - 1)
    offsets.forEach((offset, index) => {
      const header = `${index + 1} 0 obj\n`
      expect(text.slice(offset, offset + header.length)).toBe(header)
    })
    const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(text)![1])
    expect(text.slice(startxref, startxref + 4)).toBe("xref")
  })

  it("gives each stream the length it has", () => {
    const streams = [...text.matchAll(/\/Length (\d+) >>\nstream\n/g)]
    expect(streams).toHaveLength(2)
    for (const match of streams) {
      const start = match.index! + match[0].length
      const length = Number(match[1])
      expect(text.slice(start + length, start + length + 10)).toBe("\nendstream")
    }
  })

  it("keeps the picture's bytes as they came", () => {
    const start = text.indexOf("stream\n") + "stream\n".length
    const data = bytes.slice(start, start + picture().data.length)
    expect(Array.from(zlib.inflateSync(Buffer.from(data)))).toEqual([0, 255, 255, 0])
    expect(text).toContain("/Width 2 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode")
  })

  it("places the picture from the top of the page, at its size", () => {
    expect(text).toContain("/MediaBox [0 0 612 792]")
    // 792 - 40 - 432 = 320 from the bottom.
    expect(text).toContain("q 288 0 0 432 162 320 cm /Im0 Do Q")
    expect(text).toContain("[4 3] 0 d 162 320 288 432 re S")
  })

  it("writes the caption in Latin-1 with ( ) \\ escaped and the title in UTF-16", () => {
    expect(text).toContain("BT /F1 8 Tf 0 g 162 304 Td (Recort\u00e1 \\(por\\) la l\u00ednea... \\\\ ok) Tj ET")
    expect(text).toMatch(/\/Title <FEFF0047007500ED0061/)
  })

  it("prints a label alone with nothing but the picture", () => {
    const label = latin1(
      buildPdf({ width: 288, height: 432, picture: picture(), at: { x: 0, y: 0, w: 288, h: 432 } })
    )
    expect(label).toContain("/MediaBox [0 0 288 432]")
    expect(label).toContain("q 288 0 0 432 0 0 cm /Im0 Do Q")
    expect(label).not.toContain(" re S")
    expect(label).not.toContain("BT ")
    expect(label).not.toContain("/Title")
  })

  it("takes a JPEG as it is", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const out = latin1(
      buildPdf({
        width: 288,
        height: 432,
        picture: { kind: "jpeg", width: 1, height: 1, data: jpeg },
        at: { x: 0, y: 0, w: 288, h: 432 },
      })
    )
    expect(out).toContain("/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length 4")
  })
})

describe("toGray", () => {
  it("turns black, white and see-through pixels into greys over white", () => {
    const rgba = new Uint8ClampedArray([
      0, 0, 0, 255,
      255, 255, 255, 255,
      0, 0, 0, 0,
      0, 0, 0, 128,
    ])
    expect(Array.from(toGray(rgba))).toEqual([0, 255, 255, 127])
  })
})
