import { HOME_ABOUT } from "@lib/config/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { FAQS } from "@modules/products/components/product-faq"

// The two that stop a first purchase: how it is paid and when it arrives. The
// rest are one tap away.
const QUESTIONS_SHOWN = 2

const HEADING =
  "font-heading font-normal uppercase tracking-[0.18em] text-brand-ghost-white"

/**
 * How the start page ends: the questions asked before a first order, and a
 * few lines about the store. On a computer they share a row.
 *
 * The answers are the product page's own (ProductFAQ), so a policy is written
 * once. No FAQPage data here: the product pages and /preguntas-frecuentes
 * already carry it.
 */
const HomeClosing = () => (
  <section className="content-container mt-10 grid gap-7 small:mt-16 small:grid-cols-2 small:gap-16">
    <div className="flex flex-col">
      <h2 className={`${HEADING} mb-1.5 text-lg small:mb-2 small:text-[22px]`}>
        Antes de comprar
      </h2>

      {FAQS.slice(0, QUESTIONS_SHOWN).map((faq) => (
        <details key={faq.q} className="group border-b border-brand-amethyst">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 small:py-[18px] [&::-webkit-details-marker]:hidden">
            <span className="font-heading text-[13px] uppercase leading-[1.4] tracking-[0.08em] text-brand-ghost-white small:text-sm">
              {faq.q}
            </span>
            <svg
              aria-hidden
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="shrink-0 text-brand-sacred-violet transition-transform duration-200 group-open:rotate-45"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </summary>
          <p className="pb-4 text-sm leading-relaxed text-brand-silver-ash small:pb-[18px]">
            {faq.a}
          </p>
        </details>
      ))}

      <LocalizedClientLink
        href="/preguntas-frecuentes"
        className="w-fit py-4 font-heading text-[11px] uppercase tracking-[0.18em] text-brand-divine-lilac small:py-[18px] small:text-xs"
      >
        Ver todas las preguntas →
      </LocalizedClientLink>
    </div>

    <div className="flex flex-col gap-2.5 small:gap-3.5">
      <h2 className={`${HEADING} text-base small:text-[22px]`}>
        Y2K Fit Honduras
      </h2>
      {HOME_ABOUT.map((paragraph) => (
        <p
          key={paragraph}
          className="text-sm leading-[1.6] text-brand-silver-ash small:text-[15px] small:leading-[1.65]"
        >
          {paragraph}
        </p>
      ))}
      <LocalizedClientLink
        href="/sobre-nosotros"
        className="w-fit py-2.5 text-sm text-brand-ghost-white transition-colors hover:text-brand-divine-lilac small:text-[15px]"
      >
        Sobre nosotros →
      </LocalizedClientLink>
    </div>
  </section>
)

export default HomeClosing
