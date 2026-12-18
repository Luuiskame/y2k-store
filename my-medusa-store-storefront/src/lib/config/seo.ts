import type { Metadata } from "next"

/** The store's name, as search results and link previews print it. */
export const SITE_NAME = "Y2K Fit Honduras"

/**
 * Other names the store is searched by, in order of preference. Google takes
 * its "site name" from these when it does not use the first one.
 */
export const SITE_ALTERNATE_NAMES = ["Y2K Fit", "y2kfithn.com"]

/**
 * The start page's title and description, and what a page with none of its
 * own falls back to. The words are the ones people in Honduras type: "ropa de
 * gym", "ropa gótica", "camisas de compresión".
 */
export const SITE_TITLE =
  "Y2K Fit Honduras | Ropa de gym gótica y camisas de compresión"

export const SITE_DESCRIPTION =
  "Ropa gótica de gym en Honduras: camisas de compresión, hoodies, joggers y buzos estilo Y2K. Envío a todo el país y pago contra entrega en Tegucigalpa y SPS."

/**
 * The picture a shared link shows when the page has none of its own: three
 * garments from the live catalog and the logo, drawn by /api/share. A product
 * page shows its own photo instead.
 */
export const SHARE_IMAGE = {
  url: "/api/share",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Ropa gótica de gym de Y2K Fit Honduras",
}

/** Served as it is when /api/share cannot draw the picture. */
export const SHARE_IMAGE_FALLBACK = "/share-fallback.jpg"

type ShareImage = string | { url: string; type?: string; alt?: string }

/**
 * `openGraph` and `twitter` for a page. A page that sets `openGraph` replaces
 * the root layout's whole object instead of adding to it, which is how every
 * page but the root lost `og:site_name` and `og:locale`. Building both here
 * keeps them on all of them.
 */
export const shareMetadata = ({
  title,
  description,
  path,
  images = [SHARE_IMAGE],
}: {
  title: string
  description: string
  /** Country code included, like the canonical: `/hn/store`. */
  path: string
  images?: ShareImage[]
}): Pick<Metadata, "openGraph" | "twitter"> => ({
  openGraph: {
    type: "website",
    locale: "es_HN",
    siteName: SITE_NAME,
    title,
    description,
    url: path,
    images,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images,
  },
})
