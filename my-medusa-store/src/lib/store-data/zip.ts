import { deflateRawSync } from "zlib"

/**
 * A ZIP file, which is what an Excel workbook is inside. Only what that
 * takes: files with plain names, compressed, no folders and no more than
 * 4 GB. (`zlib.crc32` would save the table, but the image runs Node 20.)
 */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let crc = n
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return crc >>> 0
})

export const crc32 = (data: Buffer): number => {
  let crc = 0xffffffff
  for (const byte of data) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]
  }
  return (crc ^ 0xffffffff) >>> 0
}

const VERSION = 20
const DEFLATED = 8
/** Says that the names are in UTF-8. */
const UTF8_NAMES = 0x0800

/** Date and time the way DOS kept them: two seconds of precision. */
const dosTime = (date: Date): [time: number, day: number] => [
  (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1),
  ((date.getUTCFullYear() - 1980) << 9) |
    ((date.getUTCMonth() + 1) << 5) |
    date.getUTCDate(),
]

const record = (fields: [size: 2 | 4, value: number][]): Buffer => {
  const buffer = Buffer.alloc(fields.reduce((total, [size]) => total + size, 0))
  let at = 0
  for (const [size, value] of fields) {
    buffer.writeUIntLE(value, at, size)
    at += size
  }
  return buffer
}

export const zip = (
  files: { name: string; content: string | Buffer }[],
  now: Date = new Date()
): Buffer => {
  const [time, day] = dosTime(now)
  const parts: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0

  for (const file of files) {
    const name = Buffer.from(file.name, "utf8")
    const content = Buffer.from(file.content)
    const packed = deflateRawSync(content)

    // The same description goes before each file and again in the directory.
    const about: [2 | 4, number][] = [
      [2, VERSION],
      [2, UTF8_NAMES],
      [2, DEFLATED],
      [2, time],
      [2, day],
      [4, crc32(content)],
      [4, packed.length],
      [4, content.length],
      [2, name.length],
      [2, 0],
    ]
    const header = record([[4, 0x04034b50], ...about])
    directory.push(
      record([
        [4, 0x02014b50],
        [2, VERSION],
        ...about,
        [2, 0],
        [2, 0],
        [2, 0],
        [4, 0],
        [4, offset],
      ]),
      name
    )
    parts.push(header, name, packed)
    offset += header.length + name.length + packed.length
  }

  const listing = Buffer.concat(directory)
  const end = record([
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, listing.length],
    [4, offset],
    [2, 0],
  ])
  return Buffer.concat([...parts, listing, end])
}
