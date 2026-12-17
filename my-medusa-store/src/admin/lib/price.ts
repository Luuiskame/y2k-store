/** A price as it is typed on a phone. Pure. */

/** The most the server takes. */
const MAX_PRICE = 9999999

/**
 * "749.5", "749,50", "L 1,250" and "1.250,00" as a number; null for what is
 * not a price. Which key writes the decimals depends on the phone's region,
 * so both are taken: the last separator is the decimal one unless three
 * digits follow it, which is how thousands are written.
 */
export const parsePrice = (text: string): number | null => {
  const typed = text.replace(/^\s*l\.?\s*/i, "").replace(/\s/g, "")
  const match = /^(\d+|\d{1,3}(?:[.,]\d{3})+)(?:[.,](\d{0,2}))?$/.exec(typed)
  if (!match) {
    return null
  }
  const amount = Number(`${match[1].replace(/[.,]/g, "")}.${match[2] || "0"}`)
  return amount > 0 && amount <= MAX_PRICE ? amount : null
}

/** A price as its field starts with it: "750", "749.50". */
export const priceText = (amount: number): string =>
  Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
