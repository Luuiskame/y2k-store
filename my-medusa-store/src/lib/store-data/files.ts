import type { AdminLang } from "../admin-lang"
import { STORE_TIME_ZONE, dayKey } from "../analytics/time"
import { BOM, toCsv } from "./csv"
import {
  DATASETS,
  DATASET_NAMES,
  Dataset,
  DatasetAnswer,
  DatasetName,
  readDataset,
  tableOf,
} from "./datasets"
import type { Source } from "./source"
import { Row, col } from "./table"
import { Sheet, toWorkbook } from "./xlsx"

/**
 * The files of the download buttons: a workbook or a CSV for the owner, with
 * everything named in the panel's language, or the same data as JSON for an
 * agent.
 */

export const FORMATS = ["xlsx", "csv", "json"] as const

export type Format = (typeof FORMATS)[number]

export type Download = { filename: string; type: string; body: Buffer | string }

/**
 * A file is made in memory, all at once. Months of visits do not fit in one:
 * the newest go in and the file says how many stayed out.
 */
const MAX_IN_A_FILE = 5000

const TYPES: Record<Format, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
}

const FILE_NAMES: Record<AdminLang, { everything: string; one: (sheet: string) => string }> = {
  es: { everything: "y2k-datos", one: (sheet) => `y2k-${sheet}` },
  en: { everything: "y2k-data", one: (sheet) => `y2k-${sheet}` },
}

const slug = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")

const CONTENTS = {
  es: {
    sheet: "Contenido",
    covers: (from: string, to: string) => `Del ${from} al ${to}`,
    now: "Al momento de la descarga",
    cut: (shown: number, total: number) =>
      `Van las ${shown} visitas más recientes de ${total}. Para el resto, descargá un período más corto.`,
  },
  en: {
    sheet: "Contents",
    covers: (from: string, to: string) => `From ${from} to ${to}`,
    now: "At the time of the download",
    cut: (shown: number, total: number) =>
      `Has the latest ${shown} visits out of ${total}. For the rest, download a shorter period.`,
  },
}

type Asked = {
  /** One dataset, or null for all of them. */
  only: DatasetName | null
  format: Format
  lang: AdminLang
  customers: boolean
  now?: number
}

export const buildDownload = async (
  source: Source,
  { only, format, lang, customers, now = Date.now() }: Asked
): Promise<Download> => {
  const { from, to } = source.range.current
  // In JSON, what hangs from the records of another is already there.
  const names = only
    ? [only]
    : DATASET_NAMES.filter(
        (name) => format !== "json" || !(DATASETS[name] as Dataset).within
      )

  // One by one and not at once: they share most of what they read, and the
  // shop is served from the same connections.
  const answers: [DatasetName, DatasetAnswer][] = []
  for (const name of names) {
    answers.push([
      name,
      await readDataset(source, name, { limit: MAX_IN_A_FILE, offset: 0, customers }),
    ])
  }

  const base = only
    ? FILE_NAMES[lang].one(slug(DATASETS[only].sheet[lang]))
    : FILE_NAMES[lang].everything
  const covers = only && !DATASETS[only].period ? dayKey(now) : `${from}-a-${to}`
  const file = (body: Buffer | string): Download => ({
    filename: `${base}-${lang === "en" ? covers.replace("-a-", "-to-") : covers}.${format}`,
    type: TYPES[format],
    body,
  })

  /** Handed out whole up to a point; past it, how many there were. */
  const cutAt = (name: DatasetName, { total }: DatasetAnswer): number | null =>
    DATASETS[name].paged && total > MAX_IN_A_FILE ? total : null

  if (format === "json") {
    return file(
      JSON.stringify({
        store: "Y2K Fit Honduras",
        generated_at: new Date(now).toISOString(),
        period: { from, to, time_zone: STORE_TIME_ZONE },
        currency: await source.currency(),
        about: Object.fromEntries(names.map((name) => [name, DATASETS[name].about])),
        cut_short: Object.fromEntries(
          answers.flatMap(([name, answer]) => {
            const total = cutAt(name, answer)
            return total === null ? [] : [[name, { newest: MAX_IN_A_FILE, total }]]
          })
        ),
        ...Object.fromEntries(answers.map(([name, { records }]) => [name, records])),
      })
    )
  }

  if (format === "csv") {
    const [[name, answer]] = answers
    return file(BOM + toCsv(tableOf(name, answer), lang))
  }

  const words = CONTENTS[lang]
  const sheets: Sheet[] = answers.map(([name, answer]) => ({
    name: DATASETS[name].sheet[lang],
    ...tableOf(name, answer),
  }))
  const contents: Sheet = {
    name: words.sheet,
    columns: [
      col("sheet", "text", "Hoja", "Sheet"),
      col("rows", "number", "Filas", "Rows"),
      col("covers", "text", "Qué cubre", "What it covers"),
      col("note", "text", "Nota", "Note"),
    ],
    rows: answers.map(([name, answer], i): Row => {
      const total = cutAt(name, answer)
      return {
        sheet: sheets[i].name,
        rows: sheets[i].rows.length,
        covers: DATASETS[name].period ? words.covers(from, to) : words.now,
        note: total === null ? null : words.cut(MAX_IN_A_FILE, total),
      }
    }),
  }
  return file(toWorkbook(only ? sheets : [contents, ...sheets], lang, new Date(now)))
}
