"use client"

/**
 * Where every `next/image` of the store gets its address from: next.config.js
 * names this file as `images.loaderFile`.
 *
 * The product photos live on Cloudflare (the R2 bucket behind
 * media.y2kfithn.com), and Cloudflare hands out a smaller copy of any of them
 * from that same domain, at /cdn-cgi/image/<options>/<path>. So a photo never
 * passes through the host that serves the pages, and none of that host's image
 * quota is spent on it.
 *
 * - format=auto: AVIF or WebP for the browsers that take them, JPEG for the
 *   rest.
 * - fit=scale-down: a photo narrower than the slot is never enlarged.
 * - onerror=redirect: when Cloudflare cannot resize (its free monthly quota
 *   ran out, or anything else) it redirects to the file as it was uploaded. A
 *   heavier photo, never a broken one.
 *
 * Cloudflare counts one transformation for each photo and width in a month;
 * quality and format do not add to the count. The widths on offer are the
 * short list in next.config.js.
 */
const RESIZING_HOSTS = new Set(["media.y2kfithn.com"])

const DEFAULT_QUALITY = 75

type ImageLoaderProps = {
  src: string
  width: number
  quality?: number
}

export default function imageLoader({ src, width, quality }: ImageLoaderProps) {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    // A file of the store itself (/public): served as it is.
    return src
  }

  if (url.protocol !== "https:" || !RESIZING_HOSTS.has(url.hostname)) {
    return src
  }

  const options = [
    `width=${width}`,
    `quality=${quality || DEFAULT_QUALITY}`,
    "format=auto",
    "fit=scale-down",
    "onerror=redirect",
  ].join(",")

  return `${url.origin}/cdn-cgi/image/${options}${url.pathname}${url.search}`
}
