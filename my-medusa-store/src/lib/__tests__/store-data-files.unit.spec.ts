import { inflateRawSync } from "zlib"

import { toCsv } from "../store-data/csv"
import { Column, Row, col } from "../store-data/table"
import { columnName, toWorkbook } from "../store-data/xlsx"
import { crc32, zip } from "../store-data/zip"

const COLUMNS: Column[] = [
  col("name", "text", "Cliente", "Customer"),
  col("phone", "text", "Teléfono", "Phone"),
  col("day", "day", "Día", "Day"),
  col("at", "time", "Hora", "Time"),
  col("total", "money", "Total", "Total"),
  col("paid", "yes_no", "Pagado", "Paid"),
  col("tags", "list", "Etiquetas", "Tags"),
]

const ROW: Row = {
  name: 'Ana "La Jefa", García',
  phone: "+504 9999-1234",
  day: "2026-12-23",
  at: new Date("2026-12-23T16:30:00Z"),
  total: 1450.5,
  paid: true,
  tags: ["Nuevo", "Original"],
}

/** The files of a ZIP, read back by its directory as any program would. */
const unzip = (buffer: Buffer): Record<string, string> => {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const files: Record<string, string> = {}
  let at = buffer.readUInt32LE(end + 16)
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    expect(buffer.readUInt32LE(at)).toBe(0x02014b50)
    const crc = buffer.readUInt32LE(at + 16)
    const packed = buffer.readUInt32LE(at + 20)
    const size = buffer.readUInt32LE(at + 24)
    const nameLength = buffer.readUInt16LE(at + 28)
    const offset = buffer.readUInt32LE(at + 42)
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength)

    expect(buffer.readUInt32LE(offset)).toBe(0x04034b50)
    const start = offset + 30 + buffer.readUInt16LE(offset + 26)
    const content = inflateRawSync(buffer.subarray(start, start + packed))
    expect(content.length).toBe(size)
    expect(crc32(content)).toBe(crc)
    files[name] = content.toString("utf8")
    at += 46 + nameLength
  }
  return files
}

describe("CSV", () => {
  it("speaks to a program with keys and plain values", () => {
    expect(toCsv({ columns: COLUMNS, rows: [ROW] }, null)).toBe(
      "name,phone,day,at,total,paid,tags\r\n" +
        `"Ana ""La Jefa"", García",'+504 9999-1234,2026-12-23,2026-12-23T16:30:00.000Z,1450.5,true,"Nuevo, Original"\r\n`
    )
  })

  it("speaks to a person with labels, in their language", () => {
    const [header, row] = toCsv({ columns: COLUMNS, rows: [ROW] }, "es").split("\r\n")
    expect(header).toBe("Cliente,Teléfono,Día,Hora,Total,Pagado,Etiquetas")
    expect(row).toContain(",Sí,")
    expect(toCsv({ columns: COLUMNS, rows: [] }, "en")).toBe(
      "Customer,Phone,Day,Time,Total,Paid,Tags\r\n"
    )
  })

  it("never hands a spreadsheet something it would run", () => {
    const columns = [col("name", "text", "Cliente", "Customer")]
    for (const name of ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1"]) {
      const [, row] = toCsv({ columns, rows: [{ name }] }, null).split("\r\n")
      expect(row.replace(/^"/, "")[0]).toBe("'")
    }
  })

  it("leaves blank what there is not", () => {
    const [, row] = toCsv(
      { columns: COLUMNS, rows: [{ total: 0, paid: false, name: null }] },
      null
    ).split("\r\n")
    expect(row).toBe(",,,,0,false,")
  })
})

describe("ZIP", () => {
  it("gives back what was put in", () => {
    const long = "camiseta oversize ".repeat(5_000)
    const packed = zip([
      { name: "a.txt", content: "hola" },
      { name: "ñandú.txt", content: long },
      { name: "vacío.txt", content: "" },
    ])
    expect(packed.length).toBeLessThan(long.length / 10)
    expect(unzip(packed)).toEqual({ "a.txt": "hola", "ñandú.txt": long, "vacío.txt": "" })
  })

  it("computes the checksum everybody else computes", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926)
  })
})

describe("Excel", () => {
  const open = (rows: Row[], lang: "es" | "en" = "es") =>
    unzip(toWorkbook([{ name: "Pedidos", columns: COLUMNS, rows }], lang))

  it("has a sheet per table and says where each one is", () => {
    const files = unzip(
      toWorkbook(
        [
          { name: "Resumen", columns: COLUMNS, rows: [] },
          { name: "Por día: visitas / ventas", columns: COLUMNS, rows: [ROW] },
        ],
        "es"
      )
    )
    expect(Object.keys(files)).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ])
    expect(files["xl/workbook.xml"]).toContain('<sheet name="Resumen" sheetId="1" r:id="rId1"/>')
    // Excel refuses a name with a colon or a slash in it.
    expect(files["xl/workbook.xml"]).toContain('name="Por día  visitas   ventas"')
  })

  it("writes numbers and dates as such, on the store's clock", () => {
    const sheet = open([ROW])["xl/worksheets/sheet1.xml"]
    expect(sheet).toContain('<c r="E2" s="2"><v>1450.5</v></c>')
    // 2026-12-23 is day 46379 of a spreadsheet, and 16:30 UTC is 10:30 there.
    expect(sheet).toContain('<c r="C2" s="4"><v>46379</v></c>')
    expect(sheet).toContain('<c r="D2" s="5"><v>46379.4375</v></c>')
  })

  it("keeps text as text, whatever it looks like", () => {
    const sheet = open([{ ...ROW, name: "=1+1 <b>&", phone: "0801" }])["xl/worksheets/sheet1.xml"]
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;b&gt;&amp;</t>')
    expect(sheet).toContain(">0801</t>")
    expect(sheet).not.toContain("<f>")
  })

  it("drops what Excel would call a damaged file", () => {
    const name = `Ana${String.fromCharCode(0, 11, 0xd83d)} ${String.fromCodePoint(0x1f525)}`
    const sheet = open([{ ...ROW, name }])["xl/worksheets/sheet1.xml"]
    expect(sheet).toContain(`>Ana ${String.fromCodePoint(0x1f525)}</t>`)
  })

  it("names columns past the Z", () => {
    expect([0, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual([
      "A",
      "Z",
      "AA",
      "AB",
      "AZ",
      "BA",
      "ZZ",
      "AAA",
    ])
  })
})
