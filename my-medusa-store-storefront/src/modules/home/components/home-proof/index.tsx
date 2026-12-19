import Image from "next/image"

import { BRAND, socialUrls, whatsappLink } from "@lib/config/brand"
import { getBuyerCount } from "@lib/data/social-proof"
import { Instagram, WhatsApp } from "@modules/common/icons/social"
import { clientStoriesLead } from "@modules/products/components/client-stories"

const CARD =
  "flex flex-col rounded-xl border border-brand-amethyst bg-brand-abyss-purple p-[22px] small:p-7"

const BUTTON =
  "flex h-12 w-full items-center justify-center gap-2.5 rounded-rounded border border-brand-amethyst bg-brand-void-black text-sm text-brand-ghost-white transition-colors hover:border-brand-sacred-violet hover:text-brand-ghost-white small:w-auto small:px-[22px] small:text-[15px]"

/**
 * Who has bought and who is behind the store, as two cards. Both exist on
 * every product page (ClientStories, FounderStrip), in the same words: a
 * visitor who never opens a product still gets the two answers.
 */
const HomeProof = async () => {
  const buyers = await getBuyerCount()

  return (
    <section
      aria-label="Clientes y contacto"
      className="content-container mt-6 grid gap-4 small:mt-14 small:grid-cols-2"
    >
      <div className={`${CARD} items-start gap-3`}>
        <span className="badge-glow px-2.5 py-[3px] text-[10px] tracking-[0.25em] small:text-[11px]">
          Clientes
        </span>
        <h2 className="font-heading text-lg font-normal uppercase leading-[1.35] tracking-[0.18em] text-brand-ghost-white small:text-[22px]">
          Reseñas de clientes
        </h2>
        <p className="text-sm leading-[1.6] text-brand-silver-ash small:text-[15px]">
          {clientStoriesLead(buyers)}
        </p>
        <a
          href={socialUrls.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className={`${BUTTON} small:mt-1`}
        >
          <span aria-hidden className="text-brand-divine-lilac">
            <Instagram size="18" />
          </span>
          Ver las historias en Instagram
        </a>
      </div>

      <div className={`${CARD} gap-4 small:items-start small:justify-center small:gap-5`}>
        <div className="flex items-center gap-4 small:gap-5">
          {/* founder.jpg cut down to 240px, three times the 80 it is shown at:
              a file of the store is served as it is, nothing resizes it. */}
          <Image
            src="/founder-240.jpg"
            alt={`${BRAND.founderName}, ${BRAND.founderRole} de Y2K Fit`}
            width={80}
            height={80}
            unoptimized
            className="h-16 w-16 shrink-0 rounded-full border border-brand-sacred-violet object-cover small:h-20 small:w-20"
          />
          <div className="flex min-w-0 flex-col gap-1.5 small:gap-2">
            <p className="text-sm leading-[1.55] text-brand-ghost-white small:text-base">
              “{BRAND.founderQuote}”
            </p>
            <span className="font-heading text-[11px] uppercase tracking-[0.18em] text-brand-silver-ash small:text-xs">
              — {BRAND.founderName}, {BRAND.founderRole}
            </span>
          </div>
        </div>
        <a
          href={whatsappLink(
            `Hola ${BRAND.founderName}, tengo una pregunta sobre un producto de Y2K Fit.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={`${BUTTON} font-medium`}
        >
          <WhatsApp size="18" color="#25D366" />
          Hablar por WhatsApp
        </a>
      </div>
    </section>
  )
}

export default HomeProof
