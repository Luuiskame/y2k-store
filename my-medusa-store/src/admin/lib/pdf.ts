/**
 * A one-page PDF made of a picture, written by hand: the shipping guide is
 * drawn on a canvas (lib/label-render.ts), and this wraps it as a file that
 * prints at its real size, opens on any phone and goes out over WhatsApp.
 * No library: the format needed for this is a few objects and a table of
 * where each one starts. Pure; lib/__tests__/pdf.unit.spec.ts checks it.
 *
 * Coordinates here are in points from the TOP-left, like everything else in
 * the admin; PDF counts from the bottom, and that is turned around here.
 */

export type PdfPicture =
  | {
      /** Greys, one byte a pixel, already zlib-compressed (FlateDecode). */
      kind: "gray"
      width: number
      height: number
      data: Uint8Array
    }
  | {
      /** A JPEG as a canvas writes it (RGB): the fallback without compression. */
      kind: "jpeg"
      width: number
      height: number
      data: Uint8Array
    }

export type PdfPage = {
  /** Points. */
  width: number
  height: number
  picture: PdfPicture
  /** Where the picture goes on the page, in points. */
  at: { x: number; y: number; w: number; h: number }
  /** A dashed rectangle to cut along. */
  cut?: { x: number; y: number; w: number; h: number }
  /** One line in Helvetica; letters outside Latin-1 print as "?". */
  caption?: { text: string; x: number; y: number; size: number }
  /** The document's title, as a reader shows it. */
  title?: string
}

const encoder = new TextEncoder()

const num = (value: number): string => {
  const rounded = Math.round(value * 1000) / 1000
  return Object.is(rounded, -0) ? "0" : String(rounded)
}

/** A string in the page's own font: Latin-1 bytes, with ( ) \ escaped. */
const latin1 = (text: string): Uint8Array => {
  const bytes: number[] = []
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63
    const byte = code === 0x2026 ? null : code <= 0xff ? code : 63
    if (byte === null) {
      // "…" is not in Latin-1: three dots read the same.
      bytes.push(46, 46, 46)
      continue
    }
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      bytes.push(0x5c)
    }
    bytes.push(byte)
  }
  return new Uint8Array(bytes)
}

/** A text string for the document's information: UTF-16 in hex. */
const utf16Hex = (text: string): string => {
  let hex = "FEFF"
  for (let index = 0; index < text.length; index++) {
    hex += text.charCodeAt(index).toString(16).padStart(4, "0").toUpperCase()
  }
  return `<${hex}>`
}

const concat = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/** The bytes of the file. */
export const buildPdf = (page: PdfPage): Uint8Array => {
  const { width, height, picture, at } = page
  const flip = (y: number, h: number) => height - y - h

  // What the page draws: the picture, then the cut line and the caption.
  const content: Uint8Array[] = [
    encoder.encode(
      `q ${num(at.w)} 0 0 ${num(at.h)} ${num(at.x)} ${num(flip(at.y, at.h))} cm /Im0 Do Q\n`
    ),
  ]
  if (page.cut) {
    const { x, y, w, h } = page.cut
    content.push(
      encoder.encode(
        `q 0 G 0.75 w [4 3] 0 d ${num(x)} ${num(flip(y, h))} ${num(w)} ${num(h)} re S Q\n`
      )
    )
  }
  if (page.caption) {
    const { text, x, y, size } = page.caption
    content.push(
      encoder.encode(`BT /F1 ${num(size)} Tf 0 g ${num(x)} ${num(height - y)} Td (`),
      latin1(text),
      encoder.encode(") Tj ET\n")
    )
  }
  const contentBytes = concat(content)

  const objects: Uint8Array[][] = [
    [encoder.encode("<< /Type /Catalog /Pages 2 0 R >>")],
    [encoder.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>")],
    [
      encoder.encode(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(width)} ${num(height)}] ` +
          `/Resources << /XObject << /Im0 4 0 R >> /Font << /F1 6 0 R >> >> /Contents 5 0 R >>`
      ),
    ],
    [
      encoder.encode(
        `<< /Type /XObject /Subtype /Image /Width ${picture.width} /Height ${picture.height} ` +
          (picture.kind === "gray"
            ? "/ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode"
            : "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode") +
          ` /Length ${picture.data.length} >>\nstream\n`
      ),
      picture.data,
      encoder.encode("\nendstream"),
    ],
    [
      encoder.encode(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      encoder.encode("\nendstream"),
    ],
    [
      encoder.encode(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
      ),
    ],
    [
      encoder.encode(
        `<< /Producer (Y2K Fit)${page.title ? ` /Title ${utf16Hex(page.title)}` : ""} >>`
      ),
    ],
  ]

  // A binary comment on the second line tells programs the file is binary.
  const parts: Uint8Array[] = [
    encoder.encode("%PDF-1.4\n%"),
    new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3]),
    encoder.encode("\n"),
  ]
  let offset = parts.reduce((sum, part) => sum + part.length, 0)
  const offsets: number[] = []
  objects.forEach((body, index) => {
    offsets.push(offset)
    const chunk = concat([
      encoder.encode(`${index + 1} 0 obj\n`),
      ...body,
      encoder.encode("\nendobj\n"),
    ])
    parts.push(chunk)
    offset += chunk.length
  })

  const xref =
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((start) => `${String(start).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\n` +
    `startxref\n${offset}\n%%EOF\n`
  parts.push(encoder.encode(xref))

  return concat(parts)
}

/** RGBA pixels as greys, one byte each (the canvas draws black on white). */
export const toGray = (rgba: Uint8ClampedArray | Uint8Array): Uint8Array => {
  const gray = new Uint8Array(rgba.length / 4)
  for (let pixel = 0, index = 0; pixel < gray.length; pixel++, index += 4) {
    // Over white, so a see-through pixel is white.
    const alpha = rgba[index + 3] / 255
    const luma = 0.299 * rgba[index] + 0.587 * rgba[index + 1] + 0.114 * rgba[index + 2]
    gray[pixel] = Math.round(luma * alpha + 255 * (1 - alpha))
  }
  return gray
}
