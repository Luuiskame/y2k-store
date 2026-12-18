import { NextRequest, NextResponse } from "next/server"
import sharp from "sharp"

import { SHARE_IMAGE, SHARE_IMAGE_FALLBACK } from "@lib/config/seo"
import { listCatalogProducts } from "@lib/data/catalog"
import { listRegions } from "@lib/data/regions"
import { pickCoverPhotos } from "@lib/util/cover-photos"

import { SHARE_LOGO_PNG_BASE64, SHARE_LOGO_SIZE } from "./logo"

export const runtime = "nodejs"
// Reads the catalog, so it cannot be drawn at build time. The picture is
// cached by the CDN instead (see CACHE_CONTROL).
export const dynamic = "force-dynamic"

const UPSTREAM_TIMEOUT_MS = 5000

// Photos come from the hosts the store uploads to, and from nowhere else.
const ALLOWED_HOSTS = new Set(
  ["media.y2kfithn.com", process.env.MEDUSA_CLOUD_S3_HOSTNAME].filter(
    Boolean
  ) as string[]
)

const { width: WIDTH, height: HEIGHT } = SHARE_IMAGE
const PANELS = 3
const PANEL_WIDTH = WIDTH / PANELS

const PAGE_BLACK = "#0A0A0A"

/**
 * The CDN keeps the picture for a day and, for a week after that, hands out
 * the one it has while it asks for a new one. So this function runs about
 * once a day however many times the link is shared, and each run costs three
 * photo downloads: the catalog list it reads is the one the pages have
 * already cached.
 */
const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800"

/**
 * The fades of the picture: the seams between the three photos, the outer
 * edges, and the foot where the logo sits.
 */
const FADES = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <linearGradient id="seams" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${PAGE_BLACK}" stop-opacity="1"/>
        <stop offset="0.05" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.30" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.3333" stop-color="${PAGE_BLACK}" stop-opacity="0.9"/>
        <stop offset="0.37" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.63" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.6667" stop-color="${PAGE_BLACK}" stop-opacity="0.9"/>
        <stop offset="0.70" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.95" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="1" stop-color="${PAGE_BLACK}" stop-opacity="1"/>
      </linearGradient>
      <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${PAGE_BLACK}" stop-opacity="0.35"/>
        <stop offset="0.14" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="0.68" stop-color="${PAGE_BLACK}" stop-opacity="0"/>
        <stop offset="1" stop-color="${PAGE_BLACK}" stop-opacity="0.92"/>
      </linearGradient>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#seams)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#foot)"/>
  </svg>`
)

const LOGO = Buffer.from(SHARE_LOGO_PNG_BASE64, "base64")

const fetchPanel = async (src: string): Promise<Buffer> => {
  const url = new URL(src)

  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error("Photo host not allowed")
  }

  const upstream = await fetch(url, {
    // The file behind a product photo's address never changes.
    next: { revalidate: 60 * 60 * 24 },
    // A link preview must never hold a function open on a stalled download.
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })

  if (!upstream.ok) throw new Error(`Photo answered ${upstream.status}`)

  return sharp(Buffer.from(await upstream.arrayBuffer()))
    .rotate() // honor EXIF orientation
    .resize(PANEL_WIDTH, HEIGHT, { fit: "cover" })
    .flatten({ background: PAGE_BLACK })
    .toBuffer()
}

/**
 * The picture a shared link of the store shows in WhatsApp, Instagram or
 * Facebook: three garments that can be bought today, side by side, with the
 * logo. Product pages have their own (see /api/og); every other page uses this.
 *
 * JPEG because those previews do not draw WebP. 1200 x 630 is the size they
 * all ask for, and a dark picture of that size weighs a fraction of
 * WhatsApp's limit.
 *
 * Whatever fails (the catalog, a photo, the drawing) ends in the picture kept
 * in the public folder: a preview is never left without one.
 */
export async function GET(req: NextRequest) {
  try {
    const regions = await listRegions()
    const region =
      regions?.find((candidate) =>
        candidate.countries?.some((country) => country.iso_2 === "hn")
      ) ?? regions?.[0]

    if (!region) throw new Error("No region")

    const products = await listCatalogProducts(region.id)
    const photos = pickCoverPhotos(products, PANELS)

    if (photos.length < PANELS) throw new Error("Not enough photos")

    const panels = await Promise.all(
      photos.map((photo) => fetchPanel(photo.url))
    )

    const jpeg = await sharp({
      create: {
        width: WIDTH,
        height: HEIGHT,
        channels: 3,
        background: PAGE_BLACK,
      },
    })
      .composite([
        ...panels.map((input, index) => ({
          input,
          left: index * PANEL_WIDTH,
          top: 0,
        })),
        { input: FADES, left: 0, top: 0 },
        {
          input: LOGO,
          left: Math.round((WIDTH - SHARE_LOGO_SIZE.width) / 2),
          top: HEIGHT - SHARE_LOGO_SIZE.height - 21,
        },
      ])
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer()

    return new NextResponse(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": SHARE_IMAGE.type,
        "Cache-Control": CACHE_CONTROL,
      },
    })
  } catch {
    return NextResponse.redirect(
      new URL(SHARE_IMAGE_FALLBACK, req.nextUrl.origin)
    )
  }
}
