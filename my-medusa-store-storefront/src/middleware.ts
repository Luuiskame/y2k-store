import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"
const STOREFRONT_SHARED_SECRET = process.env.STOREFRONT_SHARED_SECRET

/**
 * This matcher covers nearly the whole site, so a slow backend here is a slow
 * *everything*. Without a deadline the fetch just hangs until Vercel kills the
 * invocation at 25s and serves a 504 for every page. Fail fast instead and let
 * `middleware()` fall back to the last known region map.
 */
const REGIONS_TIMEOUT_MS = 2500

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    const headers: Record<string, string> = {
      "x-publishable-api-key": PUBLISHABLE_API_KEY!,
    }
    // Identifies this request to the backend's rate limiter as storefront
    // traffic. No `x-real-client-ip` here: this fetch is shared by every
    // visitor through the region map cache, so there is no single visitor to
    // attribute it to. It falls into the internal-without-real-ip bucket.
    if (STOREFRONT_SHARED_SECRET) {
      headers["x-storefront-secret"] = STOREFRONT_SHARED_SECRET
    }

    // Fetch regions from Medusa. We can't use the JS client here because middleware is running on Edge and the client needs a Node environment.
    // `signal` does not opt this fetch out of the Next data cache: cacheability
    // is decided by `cache`/`next.revalidate`/method/auth headers, and the
    // cache key is built from url + method + headers + body only.
    const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
      headers,
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
      signal: AbortSignal.timeout(REGIONS_TIMEOUT_MS),
    }).then(async (response) => {
      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message)
      }

      return json
    })

    if (!regions?.length) {
      throw new Error(
        "No regions found. Please set up regions in your Medusa Admin."
      )
    }

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2 ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Fetches regions from Medusa and sets the region cookie.
 * @param request
 * @param response
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode

    const vercelCountryCode = request.headers
      .get("x-vercel-ip-country")
      ?.toLowerCase()

    const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (vercelCountryCode && regionMap.has(vercelCountryCode)) {
      countryCode = vercelCountryCode
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Middleware.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
      )
    }
  }
}

/**
 * Middleware to handle region selection and onboarding status.
 */
export async function middleware(request: NextRequest) {
  // Let the maintenance page render without hitting the backend.
  if (request.nextUrl.pathname.startsWith("/maintenance")) {
    return NextResponse.next()
  }

  let redirectUrl = request.nextUrl.href

  let response = NextResponse.redirect(redirectUrl, 307)

  let cacheIdCookie = request.cookies.get("_medusa_cache_id")

  let cacheId = cacheIdCookie?.value || crypto.randomUUID()

  let regionMap: Map<string, HttpTypes.StoreRegion>
  try {
    regionMap = await getRegionMap(cacheId)
  } catch (error) {
    // Always logged, not just in development: when this fires in production we
    // need it in the Vercel logs. It is the first symptom of the backend going.
    console.warn("Middleware.ts: region fetch failed", error)

    // A slightly stale region map beats a 504 on the whole site, so keep
    // serving from whatever this isolate fetched last and only fall back to
    // /maintenance when we have never had a map at all.
    if (regionMapCache.regionMap.size > 0) {
      regionMap = regionMapCache.regionMap
    } else {
      return NextResponse.rewrite(new URL("/maintenance", request.url))
    }
  }

  const countryCode = regionMap && (await getCountryCode(request, regionMap))

  const urlHasCountryCode =
    countryCode && request.nextUrl.pathname.split("/")[1].includes(countryCode)

  // if one of the country codes is in the url and the cache id is set, return next
  if (urlHasCountryCode && cacheIdCookie) {
    return NextResponse.next()
  }

  // if one of the country codes is in the url and the cache id is not set, set the cache id and continue.
  // We must NOT redirect to the same URL here: social media crawlers (Facebook, Discord, Instagram) don't
  // persist the cookie, so a same-URL redirect becomes an infinite loop and they bail before ever reading
  // the page's OG/meta tags. Setting the cookie on a pass-through response avoids the loop.
  if (urlHasCountryCode && !cacheIdCookie) {
    const nextResponse = NextResponse.next()

    nextResponse.cookies.set("_medusa_cache_id", cacheId, {
      maxAge: 60 * 60 * 24,
    })

    return nextResponse
  }

  // check if the url is a static asset
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname

  const queryString = request.nextUrl.search ? request.nextUrl.search : ""

  // If no country code is set, we redirect to the relevant region.
  if (!urlHasCountryCode && countryCode) {
    redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`
    // With one country the answer is the same for every visitor, so it can be
    // permanent: a search engine then credits the address it lands on (the
    // start page at /hn) instead of keeping the bare domain as a second copy.
    // With several, where a visitor goes depends on where they are: temporary.
    response = NextResponse.redirect(
      `${redirectUrl}`,
      regionMap.size === 1 ? 308 : 307
    )
  } else if (!urlHasCountryCode && !countryCode) {
    // Handle case where no valid country code exists (empty regions)
    return new NextResponse(
      "No valid regions configured. Please set up regions with countries in your Medusa Admin.",
      { status: 500 }
    )
  }

  return response
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
