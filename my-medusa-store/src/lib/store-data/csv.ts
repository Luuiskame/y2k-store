import type { AdminLang } from "../admin-lang"
import { Column, Table, YES_NO, isEmpty, textOf } from "./table"

/**
 * A spreadsheet runs a cell that starts like a formula. Names, phones and
 * searches are typed by anybody, so those get the apostrophe that says "this
 * is text".
 */
const harmless = (text: string): string =>
  /^[=+\-@\t\r]/.test(text) ? `'${text}` : text

const quoted = (text: string): string =>
  /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text

const cell = (column: Column, value: unknown, lang: AdminLang | null): string => {
  if (isEmpty(value)) {
    return ""
  }
  switch (column.kind) {
    case "number":
    case "money":
    case "share":
      return Number.isFinite(Number(value)) ? String(Number(value)) : ""
    case "time":
      return value instanceof Date ? value.toISOString() : String(value)
    case "yes_no":
      return lang ? YES_NO[lang][value ? 0 : 1] : String(!!value)
    default:
      return quoted(harmless(textOf(column, value, lang)))
  }
}

/** Without a language, for a program: the columns go by their keys. */
export const toCsv = ({ columns, rows }: Table, lang: AdminLang | null): string =>
  [
    columns
      .map((column) => quoted(lang ? column.label[lang] : column.key))
      .join(","),
    ...rows.map((row) =>
      columns.map((column) => cell(column, row[column.key], lang)).join(",")
    ),
  ].join("\r\n") + "\r\n"

/** What Excel needs in front to read the accents right. */
export const BOM = "\uFEFF"
