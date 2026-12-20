/**
 * The product photos live on Cloudflare, which hands out a smaller copy of
 * any of them from the same domain. A list that asks for the originals is
 * several megabytes of photos shown the size of a stamp.
 *
 * The store asks for its own the same way (its lib/util/image-loader.ts, which
 * says what each option is for). This is one of its widths too: Cloudflare
 * counts each photo once a month per width, whoever asks for it.
 */
const RESIZING_HOST = "media.y2kfithn.com"

const OPTIONS = "width=256,quality=75,format=auto,fit=scale-down,onerror=redirect"

export const smallPhoto = (src: string): string => {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return src
  }
  return url.protocol === "https:" && url.hostname === RESIZING_HOST
    ? `${url.origin}/cdn-cgi/image/${OPTIONS}${url.pathname}${url.search}`
    : src
}
