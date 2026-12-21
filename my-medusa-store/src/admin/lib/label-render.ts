import wingsUrl from "../assets/wings.svg"
import {
  Face,
  Font,
  LABEL_HEIGHT,
  LABEL_WIDTH,
  LabelData,
  Measure,
  Op,
  layoutLabel,
} from "./label-layout"
import { PdfPicture, buildPdf, toGray } from "./pdf"

/**
 * The shipping guide drawn for real: a canvas at 300 dots per inch from the
 * layout in lib/label-layout.ts, and from it the picture to print and the
 * PDF to keep or send. Browser only.
 *
 * Why a picture and not a page to print: what is printed, saved and shared
 * is then the very same image on every browser and phone, with the store's
 * own fonts, and none of the admin's styles can get into it. At 300 dots per
 * inch a label printer (203) or an office printer cannot tell.
 */

export const DPI = 300
const SCALE = DPI / 72

export type Paper = "letter" | "label"

export const PAPERS: Record<Paper, { width: number; height: number }> = {
  /** 8.5 × 11 in. */
  letter: { width: 612, height: 792 },
  /** 4 × 6 in, the same size as the guide. */
  label: { width: LABEL_WIDTH, height: LABEL_HEIGHT },
}

/** Where the guide goes on a letter sheet: at the top, in the middle. */
export const LETTER_SPOT = {
  x: (612 - LABEL_WIDTH) / 2,
  y: 40,
  w: LABEL_WIDTH,
  h: LABEL_HEIGHT,
}

const FAMILIES: Record<Face, string> = {
  sans: '"Manrope", "Inter", system-ui, sans-serif',
  blackletter: '"UnifrakturMaguntia", "Cinzel", serif',
}

const cssFont = (font: Font) => `${font.weight} ${font.size * SCALE}px ${FAMILIES[font.face]}`

/** Self-hosted in theme/fonts and declared in theme.css. */
const loadFonts = async () => {
  if (!("fonts" in document)) {
    return
  }
  await Promise.all(
    ["500", "600", "700", "800"]
      .map((weight) => document.fonts.load(`${weight} 20px "Manrope"`))
      .concat(document.fonts.load(`400 20px "UnifrakturMaguntia"`))
  ).catch(() => undefined)
}

let wings: Promise<HTMLImageElement> | null = null

const loadWings = () => {
  wings ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => {
      wings = null
      reject(new Error("wings"))
    }
    image.src = wingsUrl
  })
  return wings
}

const measurer = (ctx: CanvasRenderingContext2D): Measure => (text, font) => {
  ctx.font = cssFont(font)
  const chars = Array.from(text)
  if (!font.tracking) {
    return ctx.measureText(text).width / SCALE
  }
  const letters = chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0)
  return letters / SCALE + font.tracking * font.size * Math.max(0, chars.length - 1)
}

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const draw = (
  ctx: CanvasRenderingContext2D,
  ops: Op[],
  logo: HTMLImageElement | null,
  measure: Measure
) => {
  for (const op of ops) {
    if (op.type === "text") {
      ctx.font = cssFont(op.font)
      ctx.fillStyle = op.color === "white" ? "#fff" : "#000"
      ctx.textBaseline = "alphabetic"
      ctx.textAlign = "left"
      const width = measure(op.text, op.font)
      let x = op.align === "right" ? op.x - width : op.x
      if (!op.font.tracking) {
        ctx.fillText(op.text, x * SCALE, op.y * SCALE)
        continue
      }
      for (const char of Array.from(op.text)) {
        ctx.fillText(char, x * SCALE, op.y * SCALE)
        x += ctx.measureText(char).width / SCALE + op.font.tracking * op.font.size
      }
    } else if (op.type === "rect") {
      roundRect(ctx, op.x * SCALE, op.y * SCALE, op.w * SCALE, op.h * SCALE, op.radius * SCALE)
      if (op.fill) {
        ctx.fillStyle = "#000"
        ctx.fill()
      }
      if (op.stroke) {
        ctx.strokeStyle = "#000"
        ctx.lineWidth = op.stroke * SCALE
        ctx.stroke()
      }
    } else if (op.type === "line") {
      ctx.beginPath()
      ctx.moveTo(op.x1 * SCALE, op.y1 * SCALE)
      ctx.lineTo(op.x2 * SCALE, op.y2 * SCALE)
      ctx.strokeStyle = "#000"
      ctx.lineWidth = op.width * SCALE
      ctx.stroke()
    } else if (op.type === "logo" && logo) {
      ctx.drawImage(logo, op.x * SCALE, op.y * SCALE, op.w * SCALE, op.h * SCALE)
    }
  }
}

/** The guide on a canvas of 1200 × 1800 pixels (4 × 6 in at 300 dpi). */
export const renderLabel = async (data: LabelData): Promise<HTMLCanvasElement> => {
  const [, logo] = await Promise.all([loadFonts(), loadWings().catch(() => null)])
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(LABEL_WIDTH * SCALE)
  canvas.height = Math.round(LABEL_HEIGHT * SCALE)
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    throw new Error("canvas")
  }
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const measure = measurer(ctx)
  draw(ctx, layoutLabel(data, measure), logo, measure)
  return canvas
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))),
      type,
      quality
    )
  )

/** The picture to show and to print. */
export const labelPng = (canvas: HTMLCanvasElement): Promise<Blob> =>
  toBlob(canvas, "image/png")

const deflate = async (bytes: Uint8Array): Promise<Uint8Array> => {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream("deflate"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * The canvas as the PDF's picture: greys compressed without loss, or, on a
 * browser without `CompressionStream` (before Safari 16.4), a fine JPEG.
 */
export const pdfPicture = async (canvas: HTMLCanvasElement): Promise<PdfPicture> => {
  const { width, height } = canvas
  if (typeof CompressionStream !== "undefined") {
    const ctx = canvas.getContext("2d")
    if (ctx) {
      const pixels = ctx.getImageData(0, 0, width, height).data
      return { kind: "gray", width, height, data: await deflate(toGray(pixels)) }
    }
  }
  const jpeg = await toBlob(canvas, "image/jpeg", 0.95)
  return { kind: "jpeg", width, height, data: new Uint8Array(await jpeg.arrayBuffer()) }
}

/** The PDF of the guide on the chosen paper. */
export const labelPdf = (
  picture: PdfPicture,
  paper: Paper,
  { title, cutHere }: { title: string; cutHere: string }
): Blob => {
  const sheet = PAPERS[paper]
  const bytes =
    paper === "letter"
      ? buildPdf({
          ...sheet,
          picture,
          at: LETTER_SPOT,
          cut: LETTER_SPOT,
          caption: {
            text: cutHere,
            x: LETTER_SPOT.x,
            y: LETTER_SPOT.y + LETTER_SPOT.h + 16,
            size: 8,
          },
          title,
        })
      : buildPdf({
          ...sheet,
          picture,
          at: { x: 0, y: 0, w: sheet.width, h: sheet.height },
          title,
        })
  return new Blob([bytes as BlobPart], { type: "application/pdf" })
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (char) =>
    char === "&" ? "&amp;" : char === "<" ? "&lt;" : char === ">" ? "&gt;" : "&quot;"
  )

/**
 * Opens the browser's print window with only the guide in it, at its real
 * size, from a frame of its own: none of the admin comes along. The print
 * window also offers to save it as a PDF.
 */
export const printLabel = (
  pngUrl: string,
  paper: Paper,
  { title, cutHere }: { title: string; cutHere: string }
): Promise<void> =>
  new Promise((resolve, reject) => {
    const inch = (points: number) => `${points / 72}in`
    const sheet = PAPERS[paper]
    const spot =
      paper === "letter" ? LETTER_SPOT : { x: 0, y: 0, w: sheet.width, h: sheet.height }
    const frame = document.createElement("iframe")
    frame.setAttribute("aria-hidden", "true")
    frame.tabIndex = -1
    // Off screen but laid out: some browsers skip printing a hidden frame.
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:800px;height:1000px;border:0;opacity:0;pointer-events:none"
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
@page { size: ${inch(sheet.width)} ${inch(sheet.height)}; margin: 0 }
html, body { margin: 0; padding: 0; background: #fff }
body { position: relative; width: ${inch(sheet.width)}; height: calc(${inch(sheet.height)} - 2px); overflow: hidden }
img { position: absolute; left: ${inch(spot.x)}; top: ${inch(spot.y)}; width: ${inch(spot.w)}; height: ${inch(spot.h)} }
.cut { position: absolute; left: ${inch(spot.x)}; top: ${inch(spot.y)}; width: ${inch(spot.w)}; height: ${inch(spot.h)}; box-sizing: border-box; border: 1px dashed #000 }
p { position: absolute; left: ${inch(spot.x)}; top: ${inch(spot.y + spot.h + 8)}; margin: 0; font: 8pt Helvetica, Arial, sans-serif; color: #000 }
</style></head><body><img alt="" src="${pngUrl}">${
      paper === "letter" ? `<div class="cut"></div><p>${escapeHtml(cutHere)}</p>` : ""
    }</body></html>`

    // Printing focuses the frame; the keyboard goes back where it was, or
    // Escape and Tab would keep going to a frame nobody sees.
    const focused = document.activeElement as HTMLElement | null

    let done = false
    const finish = () => {
      if (done) {
        return
      }
      done = true
      focused?.focus?.({ preventScroll: true })
      if (document.activeElement === frame) {
        frame.blur()
      }
      resolve()
      // Some browsers return from print() before the window closes.
      window.setTimeout(() => frame.remove(), 60_000)
    }

    frame.onload = async () => {
      try {
        const view = frame.contentWindow
        const image = frame.contentDocument?.querySelector("img")
        if (!view || !image) {
          throw new Error("frame")
        }
        if (!image.complete) {
          await new Promise((ready) => {
            image.onload = ready
            image.onerror = ready
          })
        }
        view.addEventListener("afterprint", finish)
        view.focus()
        view.print()
        finish()
      } catch (error) {
        frame.remove()
        reject(error)
      }
    }
    document.body.appendChild(frame)
  })
