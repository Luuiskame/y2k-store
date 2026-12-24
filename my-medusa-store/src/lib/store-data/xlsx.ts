import type { AdminLang } from "../admin-lang"
import { zonedParts } from "../analytics/time"
import { Column, Kind, Table, YES_NO, isEmpty, textOf } from "./table"
import { zip } from "./zip"

/**
 * An Excel workbook, one sheet per table: a header that stays in sight and
 * filters, columns as wide as what they hold, and numbers and dates that are
 * numbers and dates, so they can be added up and sorted.
 */

export type Sheet = Table & { name: string }

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
const LINKS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
const PACKAGE = "http://schemas.openxmlformats.org/package/2006"

/** What Excel refuses in a cell: control characters and halves of an emoji. */
const FORBIDDEN =
  /[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu

const MAX_CELL = 32_000

const escaped = (text: string): string =>
  text
    .slice(0, MAX_CELL)
    .replace(FORBIDDEN, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

/** 0 is "A", 26 is "AA". */
export const columnName = (index: number): string =>
  index < 26
    ? String.fromCharCode(65 + index)
    : columnName(Math.floor(index / 26) - 1) + columnName(index % 26)

/** Excel counts days from the end of 1899, with the time as a fraction. */
const serialOf = (utc: number): number => utc / 86_400_000 + 25_569

/** Styles, by their place in `cellXfs` below. */
const HEADER = 1
const STYLE: Partial<Record<Kind, number>> = { money: 2, share: 3, day: 4, time: 5 }

const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/></cellXfs></styleSheet>`

const textCell = (ref: string, text: string, style = 0): string =>
  `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${escaped(
    text
  )}</t></is></c>`

const numberCell = (ref: string, value: number, style = 0): string =>
  `<c r="${ref}"${style ? ` s="${style}"` : ""}><v>${value}</v></c>`

/** The wall clock of the store at an instant, which is what a sheet can hold. */
const wallClock = (value: unknown): number | null => {
  const ms = value instanceof Date ? value.getTime() : Date.parse(String(value))
  if (!Number.isFinite(ms)) {
    return null
  }
  const at = zonedParts(ms)
  return Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute, at.second)
}

const cell = (ref: string, column: Column, value: unknown, lang: AdminLang): string => {
  const { kind } = column
  if (isEmpty(value)) {
    return ""
  }
  switch (kind) {
    case "number":
    case "money":
    case "share": {
      const number = Number(value)
      return Number.isFinite(number) ? numberCell(ref, number, STYLE[kind]) : ""
    }
    case "day":
    case "time": {
      const utc =
        kind === "day" ? Date.parse(`${String(value)}T00:00:00Z`) : wallClock(value)
      return utc === null || !Number.isFinite(utc)
        ? textCell(ref, String(value))
        : numberCell(ref, serialOf(utc), STYLE[kind])
    }
    case "yes_no":
      return textCell(ref, YES_NO[lang][value ? 0 : 1])
    default:
      return textCell(ref, textOf(column, value, lang))
  }
}

/** Wide enough for what is there, looked up in the first rows. */
const widthOf = (column: Column, rows: Table["rows"], lang: AdminLang): number => {
  if (column.kind === "time") {
    return 17
  }
  const longest = rows
    .slice(0, 200)
    .reduce(
      (most, row) =>
        Math.max(
          most,
          isEmpty(row[column.key]) ? 0 : textOf(column, row[column.key], lang).length
        ),
      column.label[lang].length + 3
    )
  return Math.min(60, Math.max(8, longest + 2))
}

const sheetXml = ({ columns, rows }: Table, lang: AdminLang): string => {
  const last = columnName(Math.max(0, columns.length - 1))
  const header = columns
    .map((column, i) => textCell(`${columnName(i)}1`, column.label[lang], HEADER))
    .join("")
  const body = rows
    .map((row, r) => {
      const cells = columns
        .map((column, i) =>
          cell(`${columnName(i)}${r + 2}`, column, row[column.key], lang)
        )
        .join("")
      return `<row r="${r + 2}">${cells}</row>`
    })
    .join("")
  const widths = columns
    .map(
      (column, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${widthOf(column, rows, lang)}" customWidth="1"/>`
    )
    .join("")

  return (
    `${XML}<worksheet xmlns="${MAIN}">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${widths}</cols>` +
    `<sheetData><row r="1">${header}</row>${body}</sheetData>` +
    `<autoFilter ref="A1:${last}${rows.length + 1}"/>` +
    `</worksheet>`
  )
}

/** Excel's own rules for the name of a sheet. */
const sheetName = (name: string): string =>
  name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31)

export const toWorkbook = (
  sheets: Sheet[],
  lang: AdminLang,
  now: Date = new Date()
): Buffer => {
  const each = <T>(write: (sheet: Sheet, number: number) => T): T[] =>
    sheets.map((sheet, i) => write(sheet, i + 1))

  return zip(
    [
      {
        name: "[Content_Types].xml",
        content: `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${each(
          (_, n) =>
            `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
        ).join("")}</Types>`,
      },
      {
        name: "_rels/.rels",
        content: `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${LINKS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      },
      {
        name: "xl/workbook.xml",
        content: `${XML}<workbook xmlns="${MAIN}" xmlns:r="${LINKS}"><bookViews><workbookView/></bookViews><sheets>${each(
          (sheet, n) =>
            `<sheet name="${escaped(sheetName(sheet.name))}" sheetId="${n}" r:id="rId${n}"/>`
        ).join("")}</sheets></workbook>`,
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        content: `${XML}<Relationships xmlns="${PACKAGE}/relationships">${each(
          (_, n) =>
            `<Relationship Id="rId${n}" Type="${LINKS}/worksheet" Target="worksheets/sheet${n}.xml"/>`
        ).join("")}<Relationship Id="rId${
          sheets.length + 1
        }" Type="${LINKS}/styles" Target="styles.xml"/></Relationships>`,
      },
      { name: "xl/styles.xml", content: STYLES },
      ...each((sheet, n) => ({
        name: `xl/worksheets/sheet${n}.xml`,
        content: sheetXml(sheet, lang),
      })),
    ],
    now
  )
}
