import { socialUrls } from "@lib/config/brand"
import {
  shareMetadata,
  SITE_ALTERNATE_NAMES,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
} from "@lib/config/seo"
import { getBaseURL } from "@lib/util/env"
import { serializeJsonLd } from "@lib/util/json-ld"
import { Metadata } from "next"
import { Cinzel, Inter } from "next/font/google"
import MetaPixel from "@lib/analytics/meta-pixel"
import VisitorTracker from "@lib/analytics/visitor-tracker"
import "styles/globals.css"

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-cinzel",
  display: "swap",
})

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "ecommerce",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  // What a page without its own gets. No canonical here: a page inherits what
  // the layout sets, and every page that set none was telling search engines
  // that its real address was the start page.
  ...shareMetadata({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  const baseUrl = getBaseURL()
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES[0],
    url: baseUrl,
    logo: `${baseUrl}/mainlogo.svg`,
    description:
      "Tienda en línea de ropa gótica de gym en Honduras: camisetas de compresión, hoodies, joggers y buzos con estilo Y2K.",
    address: {
      "@type": "PostalAddress",
      addressCountry: "HN",
    },
    // The profiles that are the store's own: how a search engine ties them
    // to this site and to each other.
    sameAs: Object.values(socialUrls),
  }
  // Google reads the name it prints above a result from here. Its guide asks
  // for the name, the alternatives in order of preference, and the address of
  // the start page.
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: baseUrl,
    inLanguage: "es-HN",
  }

  return (
    <html
      lang="es-HN"
      data-mode="light"
      className={`${cinzel.variable} ${inter.variable}`}
    >
      <body>
        <MetaPixel />
        <VisitorTracker />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
        />
        <main className="relative">{props.children}</main>
      </body>
    </html>
  )
}
