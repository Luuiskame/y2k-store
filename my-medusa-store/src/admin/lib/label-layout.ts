import { ShippingInfo, contentText } from "./shipping"

/**
 * The printed shipping guide, laid out as a list of drawing steps in points
 * (1/72 in) on a 4 × 6 in label: the size label printers use, and the one
 * that prints on a letter sheet to be cut out. Pure: how wide a text is
 * comes from `measure`, so a test can lay it out without a browser
 * (lib/__tests__/label-layout.unit.spec.ts); lib/label-render.ts draws it.
 *
 * Black on white only, no greys: thermal printers have no ink but black,
 * and a grey comes out as dots. What is big is what the courier needs from
 * a step away: the town, the name, the phone, and whether to collect money.
 * The store shows in the header and the footer, small.
 *
 * Everything printed on it is Spanish, whatever the panel's language: it is
 * read by the delivery company and the customer.
 */

export const LABEL_WIDTH = 288
export const LABEL_HEIGHT = 432

/** The wings' proportions (public/mainlogo.svg: 419 × 596). */
export const LOGO_RATIO = 419 / 596

export type Face = "sans" | "blackletter"

export type Font = {
  face: Face
  weight: number
  /** Points. */
  size: number
  /** Extra space between letters, in ems. */
  tracking?: number
}

/** How wide `text` is in this font, in points. */
export type Measure = (text: string, font: Font) => number

export type Op =
  | {
      type: "text"
      text: string
      x: number
      /** Baseline. */
      y: number
      font: Font
      align: "left" | "right"
      color: "black" | "white"
    }
  | {
      type: "rect"
      x: number
      y: number
      w: number
      h: number
      radius: number
      /** Filled black, or only its outline. */
      fill: boolean
      /** Outline width; 0 for none. */
      stroke: number
    }
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; width: number }
  | { type: "logo"; x: number; y: number; w: number; h: number }

export type LabelData = {
  orderNumber: string | null
  /** "21 dic 2026". */
  date: string
  name: string
  phone: string
  place: string
  placeDetail: string
  address: string
  reference1: string
  reference2: string
  /** Formatted cash to collect; null when there is none. */
  collect: string | null
  /** Under «NO COBRAR»: "Pedido pagado", or how it is paid. */
  paidNote: string
  content: string
  sender: { name: string; phone: string; web: string; handle: string }
}

export const labelData = (
  info: ShippingInfo,
  {
    money,
    date,
    sender,
  }: {
    money: (amount: number) => string
    date: string
    sender: LabelData["sender"]
  }
): LabelData => ({
  orderNumber: info.orderNumber,
  date,
  name: info.name,
  phone: info.phone?.shown ?? "",
  place: info.place,
  placeDetail: info.placeDetail,
  address: info.address,
  reference1: info.reference1,
  reference2: info.reference2,
  collect: info.collect !== null ? money(info.collect) : null,
  paidNote:
    info.collect !== null
      ? ""
      : info.paid
      ? "Pedido pagado"
      : info.method === "transfer"
      ? "Pago por transferencia"
      : "",
  content: info.pieces > 0 ? contentText(info.pieces) : "Ropa",
  sender,
})

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

const ELLIPSIS = "…"

/** Lines of at most `width`; a word wider than that is cut where it must. */
export const wrapText = (
  text: string,
  font: Font,
  width: number,
  measure: Measure
): string[] => {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word
    if (measure(candidate, font) <= width) {
      line = candidate
      continue
    }
    if (line) {
      lines.push(line)
    }
    if (measure(word, font) <= width) {
      line = word
      continue
    }
    let piece = ""
    for (const char of Array.from(word)) {
      if (piece && measure(piece + char, font) > width) {
        lines.push(piece)
        piece = char
      } else {
        piece += char
      }
    }
    line = piece
  }
  if (line) {
    lines.push(line)
  }
  return lines
}

/** The first `max` lines, the last one ending in "…" when some were left out. */
export const clampLines = (
  lines: string[],
  max: number,
  font: Font,
  width: number,
  measure: Measure
): string[] => {
  if (lines.length <= max) {
    return lines
  }
  const kept = lines.slice(0, Math.max(1, max))
  let last = kept[kept.length - 1]
  while (last && measure(last + ELLIPSIS, font) > width) {
    last = Array.from(last).slice(0, -1).join("").trimEnd()
  }
  kept[kept.length - 1] = last + ELLIPSIS
  return kept
}

/** The biggest size, down to `min` in half points, at which it fits on one line. */
export const fitSize = (
  text: string,
  font: Font,
  width: number,
  min: number,
  measure: Measure
): number => {
  let size = font.size
  while (size > min && measure(text, { ...font, size }) > width) {
    size = Math.max(min, size - 0.5)
  }
  return size
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

const MARGIN = 16
const INNER = LABEL_WIDTH - MARGIN * 2

/** The small capitals over every piece of data. */
const CAPTION: Font = { face: "sans", weight: 800, size: 6.2, tracking: 0.16 }

/** Top of a capital letter to the baseline, and baseline to a descender. */
const ASCENT = 0.74
const DESCENT = 0.26

const upper = (text: string) => text.toLocaleUpperCase("es")

const text = (
  value: string,
  x: number,
  y: number,
  font: Font,
  { align = "left", color = "black" }: { align?: "left" | "right"; color?: "black" | "white" } = {}
): Op => ({ type: "text", text: value, x, y, font, align, color })

const HEADER_BOTTOM = MARGIN + 51
const FOOTER_TOP = LABEL_HEIGHT - MARGIN - 26
const BOX_HEIGHT = 46
const BOX_TOP = FOOTER_TOP - 9 - BOX_HEIGHT
const BODY_TOP = HEADER_BOTTOM + 12
const BODY_BOTTOM = BOX_TOP - 10

const header = (data: LabelData, measure: Measure): Op[] => {
  const logoHeight = 40
  const logoWidth = logoHeight * LOGO_RATIO
  const brandX = MARGIN + logoWidth + 7
  const right = LABEL_WIDTH - MARGIN
  const ops: Op[] = [
    { type: "logo", x: MARGIN, y: MARGIN - 3, w: logoWidth, h: logoHeight },
    text(data.sender.name, brandX, MARGIN + 23, {
      face: "blackletter",
      weight: 400,
      size: 25,
    }),
    text("HONDURAS", brandX, MARGIN + 34, {
      face: "sans",
      weight: 700,
      size: 6.2,
      tracking: 0.32,
    }),
  ]

  if (data.orderNumber) {
    const number = `#${data.orderNumber}`
    const numberFont: Font = { face: "sans", weight: 800, size: 21 }
    ops.push(
      text("PEDIDO", right, MARGIN + 7, CAPTION, { align: "right" }),
      text(
        number,
        right,
        MARGIN + 27,
        { ...numberFont, size: fitSize(number, numberFont, 120, 13, measure) },
        { align: "right" }
      )
    )
  }
  ops.push(
    text(data.date, right, MARGIN + 37.5, { face: "sans", weight: 600, size: 7.5 }, {
      align: "right",
    }),
    { type: "line", x1: MARGIN, y1: MARGIN + 46.5, x2: right, y2: MARGIN + 46.5, width: 2 },
    { type: "line", x1: MARGIN, y1: MARGIN + 50, x2: right, y2: MARGIN + 50, width: 0.6 }
  )
  return ops
}

type Limits = { name: number; address: number; reference1: number; reference2: number }

const LIMITS: Limits = { name: 2, address: 4, reference1: 3, reference2: 3 }

/** What gives first when it does not fit even with the smallest letters. */
const TIGHTER: Partial<Limits>[] = [
  { reference2: 2 },
  { reference1: 2 },
  { reference2: 1 },
  { reference1: 1 },
  { address: 3 },
  { address: 2 },
  { name: 1 },
]

type Sizes = {
  name: number
  phone: number
  /** The most the town gets; a long name gets less, down to 15. */
  place: number
  detail: number
  body: number
  gap: number
}

/**
 * From the biggest letters to the smallest, in points: the first set with
 * which the recipient fits is the one printed. A short address comes out
 * big, which is what a courier reads from a step away.
 */
const SIZES: Sizes[] = [
  { name: 19, phone: 16, place: 28, detail: 11, body: 12, gap: 12 },
  { name: 18, phone: 15.5, place: 26.5, detail: 11, body: 11.5, gap: 11 },
  { name: 17, phone: 15, place: 25, detail: 10.5, body: 10.5, gap: 10 },
  { name: 16, phone: 14.5, place: 23.5, detail: 10, body: 10, gap: 9 },
  { name: 15, phone: 14, place: 22, detail: 10, body: 9.5, gap: 8 },
  { name: 14, phone: 13.5, place: 20.5, detail: 9.5, body: 9, gap: 7 },
  { name: 13, phone: 13, place: 19, detail: 9.5, body: 8.5, gap: 6 },
  { name: 12, phone: 12, place: 17, detail: 9, body: 8, gap: 6 },
  { name: 12, phone: 12, place: 15, detail: 9, body: 7.5, gap: 6 },
]

/** The recipient, from the top of the body down; how tall it came out. */
const body = (
  data: LabelData,
  sizes: Sizes,
  limits: Limits,
  measure: Measure
): { ops: Op[]; height: number } => {
  const ops: Op[] = []
  let y = BODY_TOP
  const gap = sizes.gap

  const caption = (label: string, x = MARGIN) => {
    ops.push(text(label, x, y + CAPTION.size * ASCENT, CAPTION))
    y += CAPTION.size * ASCENT + 4
  }

  /** Lines of one size, the first one's capitals at `y`. */
  const block = (lines: string[], font: Font, x: number, leading: number) => {
    lines.forEach((line, index) => {
      ops.push(text(line, x, y + font.size * ASCENT + index * leading, font))
    })
    if (lines.length) {
      y += font.size * ASCENT + (lines.length - 1) * leading + font.size * DESCENT
    }
  }

  // Who.
  caption("PARA")
  const nameFont: Font = { face: "sans", weight: 800, size: sizes.name }
  const name = data.name || "Sin nombre"
  block(
    clampLines(wrapText(name, nameFont, INNER, measure), limits.name, nameFont, INNER, measure),
    nameFont,
    MARGIN,
    nameFont.size * 1.1
  )

  if (data.phone) {
    y += 4
    const phoneFont: Font = { face: "sans", weight: 800, size: sizes.phone }
    const tag = "TEL."
    const tagWidth = measure(tag, CAPTION)
    ops.push(text(tag, MARGIN, y + phoneFont.size * ASCENT, CAPTION))
    const phoneX = MARGIN + tagWidth + 5
    block(
      clampLines(
        wrapText(data.phone, phoneFont, INNER - tagWidth - 5, measure),
        1,
        phoneFont,
        INNER - tagWidth - 5,
        measure
      ),
      phoneFont,
      phoneX,
      phoneFont.size
    )
  }

  // Where: the town as big as it fits, with a bar beside it.
  y += gap
  const barTop = y
  const indent = 10
  const width = INNER - indent
  if (data.place) {
    const placeFont: Font = { face: "sans", weight: 800, size: sizes.place }
    const place = upper(data.place)
    const size = fitSize(place, placeFont, width, 15, measure)
    const font = { ...placeFont, size }
    block(
      clampLines(wrapText(place, font, width, measure), 2, font, width, measure),
      font,
      MARGIN + indent,
      size * 1.05
    )
  }
  if (data.placeDetail) {
    y += data.place ? 3 : 0
    const detailFont: Font = { face: "sans", weight: 600, size: sizes.detail }
    block(
      clampLines(wrapText(data.placeDetail, detailFont, width, measure), 2, detailFont, width, measure),
      detailFont,
      MARGIN + indent,
      detailFont.size * 1.2
    )
  }
  if (y > barTop) {
    ops.push({ type: "rect", x: MARGIN, y: barTop, w: 3, h: y - barTop, radius: 0, fill: true, stroke: 0 })
  }

  // How to get there.
  const bodyFont: Font = { face: "sans", weight: 500, size: sizes.body }
  const fields: [string, string, number][] = [
    ["DIRECCIÓN EXACTA", data.address, limits.address],
    ["REFERENCIA 1", data.reference1, limits.reference1],
    ["REFERENCIA 2", data.reference2, limits.reference2],
  ]
  let first = true
  for (const [label, value, max] of fields) {
    if (!value) {
      continue
    }
    y += first ? gap : Math.max(5, gap * 0.7)
    first = false
    caption(label)
    block(
      clampLines(wrapText(value, bodyFont, INNER, measure), max, bodyFont, INNER, measure),
      bodyFont,
      MARGIN,
      bodyFont.size * 1.22
    )
  }

  return { ops, height: y - BODY_TOP }
}

/** The recipient at the biggest letters that fit, cutting what must be cut. */
const fittedBody = (data: LabelData, measure: Measure): Op[] => {
  const room = BODY_BOTTOM - BODY_TOP
  for (const sizes of SIZES) {
    const laid = body(data, sizes, LIMITS, measure)
    if (laid.height <= room) {
      return laid.ops
    }
  }
  const smallest = SIZES[SIZES.length - 1]
  let limits = { ...LIMITS }
  let laid = body(data, smallest, limits, measure)
  for (const tighter of TIGHTER) {
    if (laid.height <= room) {
      break
    }
    limits = { ...limits, ...tighter }
    laid = body(data, smallest, limits, measure)
  }
  return laid.ops
}

const paymentBox = (data: LabelData, measure: Measure): Op[] => {
  const x = MARGIN
  const y = BOX_TOP
  const right = LABEL_WIDTH - MARGIN - 11
  if (data.collect) {
    const tag: Font = { face: "sans", weight: 800, size: 7.2, tracking: 0.14 }
    const tagWidth = Math.max(measure("COBRAR AL", tag), measure("ENTREGAR", tag))
    const amountFont: Font = { face: "sans", weight: 800, size: 24 }
    const room = INNER - 22 - tagWidth - 12
    return [
      { type: "rect", x, y, w: INNER, h: BOX_HEIGHT, radius: 5, fill: true, stroke: 0 },
      text("COBRAR AL", x + 11, y + 19.5, tag, { color: "white" }),
      text("ENTREGAR", x + 11, y + 29.5, tag, { color: "white" }),
      text(
        data.collect,
        right,
        y + 31,
        { ...amountFont, size: fitSize(data.collect, amountFont, room, 12, measure) },
        { align: "right", color: "white" }
      ),
    ]
  }
  const ops: Op[] = [
    { type: "rect", x, y, w: INNER, h: BOX_HEIGHT, radius: 5, fill: false, stroke: 1.5 },
    text("NO COBRAR", x + 11, y + 29.5, { face: "sans", weight: 800, size: 17 }),
  ]
  if (data.paidNote) {
    ops.push(
      text(data.paidNote, right, y + 28.5, { face: "sans", weight: 700, size: 8 }, {
        align: "right",
      })
    )
  }
  return ops
}

const footer = (data: LabelData, measure: Measure): Op[] => {
  const right = LABEL_WIDTH - MARGIN
  const row1 = FOOTER_TOP + 12
  const row2 = FOOTER_TOP + 23
  const small: Font = { face: "sans", weight: 700, size: 8 }
  const note: Font = { face: "sans", weight: 600, size: 7.5 }
  const sender = [data.sender.name, data.sender.phone && `Tel. ${data.sender.phone}`]
    .filter(Boolean)
    .join(" · ")
  const tagWidth = Math.max(measure("DE", CAPTION), measure("CONTENIDO", CAPTION))
  return [
    { type: "line", x1: MARGIN, y1: FOOTER_TOP, x2: right, y2: FOOTER_TOP, width: 0.6 },
    text("DE", MARGIN, row1, CAPTION),
    text(sender, MARGIN + tagWidth + 6, row1, small),
    text("CONTENIDO", MARGIN, row2, CAPTION),
    text(data.content, MARGIN + tagWidth + 6, row2, small),
    text(data.sender.web, right, row1, note, { align: "right" }),
    text(data.sender.handle, right, row2, note, { align: "right" }),
  ]
}

/** Every step that draws the guide, in drawing order. */
export const layoutLabel = (data: LabelData, measure: Measure): Op[] => [
  ...header(data, measure),
  ...fittedBody(data, measure),
  ...paymentBox(data, measure),
  ...footer(data, measure),
]

/** Where the body may draw: a test checks nothing goes past it. */
export const BODY_AREA = { top: BODY_TOP, bottom: BODY_BOTTOM }
