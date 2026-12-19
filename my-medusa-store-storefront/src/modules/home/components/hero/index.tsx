import Image from "next/image"

import { CoverPhoto } from "@lib/util/cover-photos"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type HeroProps = {
  /**
   * Garments that can be bought today (lib/util/cover-photos). A phone shows
   * the first one behind the logo; a computer shows the first two, one at each
   * side. With none the hero still stands, on its gradient alone.
   */
  photos: CoverPhoto[]
}

const Hero = ({ photos }: HeroProps) => {
  const [first, second] = photos

  return (
    <section className="relative h-[540px] w-full overflow-hidden bg-brand-void-black small:h-[600px]">
      {first && (
        <div className="absolute inset-x-0 -top-[30px] h-[494px] small:inset-y-0 small:left-0 small:right-auto small:top-0 small:h-full small:w-[33.5%]">
          <Image
            src={first.url}
            alt={first.alt}
            fill
            // The largest thing on a phone's first screen.
            priority
            sizes="(max-width: 1023px) 100vw, 34vw"
            className="object-cover"
          />
        </div>
      )}

      {/* Not preloaded: a phone never shows it, and a preload would make it
          download the photo anyway. */}
      {second && (
        <div className="absolute inset-y-0 right-0 hidden w-[32.9%] small:block">
          <Image
            src={second.url}
            alt={second.alt}
            fill
            sizes="(max-width: 1023px) 1px, 33vw"
            className="object-cover"
          />
        </div>
      )}

      {/* Phone: the photo fades into the page under the logo and the title. */}
      <div
        aria-hidden
        className="absolute inset-0 small:hidden"
        style={{
          background:
            "linear-gradient(180deg, rgba(10,10,10,0.5) 0%, rgba(10,10,10,0) 14%, rgba(10,10,10,0) 36%, rgba(10,10,10,0.92) 56%, #0A0A0A 66%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 small:hidden"
        style={{
          background:
            "radial-gradient(ellipse 85% 34% at 50% 74%, rgba(155,77,202,0.3), rgba(155,77,202,0) 72%)",
        }}
      />

      {/* Computer: both photos fade towards the middle, where the text sits. */}
      <div
        aria-hidden
        className="absolute inset-0 hidden small:block"
        style={{
          background:
            "linear-gradient(90deg, rgba(10,10,10,0) 0%, rgba(10,10,10,0) 15%, #0A0A0A 33%, #0A0A0A 67%, rgba(10,10,10,0) 85%, rgba(10,10,10,0) 100%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 hidden small:block"
        style={{
          background:
            "radial-gradient(ellipse 34% 58% at 50% 44%, rgba(155,77,202,0.38), rgba(155,77,202,0) 72%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 hidden small:block"
        style={{
          background:
            "linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,0) 78%, #0A0A0A 100%)",
        }}
      />

      <div className="absolute inset-x-6 bottom-[22px] flex flex-col items-center gap-3 text-center small:inset-0 small:justify-center small:gap-[18px]">
        <span className="badge-glow hidden px-2.5 py-[3px] text-xs tracking-[0.25em] small:inline-flex">
          Y2K FIT
        </span>

        {/* Same file the nav uses, already cached. Sized off the artwork's
            419:596 ratio so the box never letterboxes. */}
        <span className="relative block h-[62px] w-[44px] small:h-[111px] small:w-[78px]">
          <Image
            src="/mainlogo.svg"
            alt="Y2K Fit Honduras"
            fill
            priority
            unoptimized
            sizes="78px"
            className="object-contain invert"
          />
        </span>

        <h1 className="font-heading text-[22px] font-normal uppercase leading-[1.3] tracking-[0.12em] text-brand-ghost-white small:w-[560px] small:text-[38px] small:leading-[1.2] small:tracking-[0.14em]">
          Ropa gótica de gym en Honduras
        </h1>

        {/* Phones skip it: every line here pushes the products further down,
            and the same is said, visibly, at the end of the page. */}
        <p className="hidden w-[560px] text-base leading-[1.6] text-brand-silver-ash small:block">
          Y2K Fit Honduras trae ropa gótica de gym con estilo Y2K: camisetas de
          compresión, hoodies, joggers y buzos. Compresión técnica con estética
          gótica para los que entrenan y buscan algo distinto. Por primera vez
          en Honduras.
        </p>

        {/* One button on a phone: the store is where a size can be filtered,
            and the products start right below either way. */}
        <div className="mt-1 flex w-full items-center gap-4 small:mt-1.5 small:w-auto">
          <LocalizedClientLink
            href="/store"
            className="btn-glow inline-flex h-12 w-full items-center justify-center py-0 text-[15px] small:w-auto small:px-7"
          >
            Ver todo
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/guia-de-tallas"
            className="hidden h-12 items-center rounded-rounded border border-brand-amethyst px-[22px] font-heading text-xs uppercase tracking-[0.18em] text-brand-divine-lilac transition-colors hover:bg-brand-abyss-purple small:inline-flex"
          >
            Guía de tallas
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}

export default Hero
