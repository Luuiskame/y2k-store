import type { AdminLang } from "../admin-lang"

/**
 * A list of records as a table: what the CSV and Excel writers take. The
 * names of the columns are for programs (`customer_phone`); a file the owner
 * opens gets their labels instead.
 */

export type Kind =
  | "text"
  | "number"
  | "money"
  /** Between 0 and 1. */
  | "share"
  /** Store-local day, `YYYY-MM-DD`. */
  | "day"
  /** An instant: a Date, or its ISO form. */
  | "time"
  | "yes_no"
  | "list"

/** What each value a column can have is called: `paid` is "Pagado". */
export type Words = Record<string, Record<AdminLang, string>>

export type Column = {
  key: string
  kind: Kind
  label: Record<AdminLang, string>
  words?: Words
}

export type Row = Record<string, unknown>

export type Table = { columns: Column[]; rows: Row[] }

/** `col("total", "money", "Total", "Total")` */
export const col = (
  key: string,
  kind: Kind,
  es: string,
  en: string,
  words?: Words
): Column => ({ key, kind, label: { es, en }, ...(words ? { words } : {}) })

export const YES_NO: Record<AdminLang, [string, string]> = {
  es: ["Sí", "No"],
  en: ["Yes", "No"],
}

export const isEmpty = (value: unknown): value is null | undefined | "" =>
  value === null || value === undefined || value === ""

/** A value as text; in a language, by the name it has there. */
export const textOf = (
  { words }: Column,
  value: unknown,
  lang: AdminLang | null
): string => {
  const one = (item: unknown) =>
    (lang && words?.[String(item)]?.[lang]) || String(item)
  return Array.isArray(value)
    ? value.filter((item) => !isEmpty(item)).map(one).join(", ")
    : one(value)
}
