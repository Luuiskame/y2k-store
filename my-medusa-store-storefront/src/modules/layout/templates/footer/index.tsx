import Image from "next/image"

import { socialUrls, whatsappLink } from "@lib/config/brand"
import { SITE_NAME } from "@lib/config/seo"
import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  Facebook,
  Instagram,
  TikTok,
  WhatsApp,
} from "@modules/common/icons/social"

const GROUP = "flex flex-col gap-3"

const GROUP_TITLE =
  "text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-silver-ash"

const LINK =
  "text-brand-ghost-white transition-colors hover:text-brand-divine-lilac"

const SOCIAL_BUTTON =
  "flex h-11 w-11 items-center justify-center rounded-full border border-brand-amethyst text-brand-divine-lilac transition-colors hover:border-brand-sacred-violet"

const SOCIALS = [
  { label: "Instagram", href: socialUrls.instagram, Icon: Instagram },
  { label: "TikTok", href: socialUrls.tiktok, Icon: TikTok },
  { label: "Facebook", href: socialUrls.facebook, Icon: Facebook },
  {
    label: "WhatsApp",
    href: whatsappLink("Hola, tengo una pregunta sobre Y2K Fit."),
    Icon: WhatsApp,
  },
]

const HELP_LINKS = [
  { href: "/guia-de-tallas", label: "Guía de tallas" },
  { href: "/envios", label: "Envíos" },
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
]

const BRAND_LINKS = [
  { href: "/sobre-nosotros", label: "Sobre nosotros" },
  { href: "/colaboraciones", label: "Colaboraciones" },
]

/**
 * The same on every page. A phone reads it top to bottom: the name, the links
 * in two columns, the collections, the social buttons. A computer lays the
 * same elements out as one row of five columns, with the social buttons under
 * the name.
 *
 * Categories and collections are links for people and for search engines
 * alike: this is the one place where every page of the site points at each of
 * them.
 */
export default async function Footer() {
  // Links only: names and handles, never the products inside.
  const [{ collections }, categories] = await Promise.all([
    listCollections({ fields: "id,title,handle" }),
    listCategories(),
  ])

  const topLevel = (categories ?? []).filter(
    (category) => !category.parent_category_id
  )

  return (
    <footer className="w-full border-t border-brand-amethyst bg-brand-void-black">
      <div className="content-container flex flex-col gap-[22px] py-7 text-sm leading-[1.4] small:grid small:grid-cols-[minmax(250px,1.3fr)_1fr_1.6fr_1fr_1fr] small:grid-rows-[auto_1fr_auto] small:gap-x-6 small:gap-y-4 small:pb-8 small:pt-9">
        <LocalizedClientLink
          href="/"
          className="flex w-fit items-center gap-3 small:col-start-1 small:row-start-1"
        >
          <Image
            src="/mainlogo.svg"
            alt=""
            width={22}
            height={31}
            unoptimized
            className="h-7 w-5 opacity-85 invert small:h-[31px] small:w-[22px]"
          />
          <span className="font-heading text-sm uppercase tracking-[0.25em] text-brand-sacred-violet small:text-[15px]">
            {SITE_NAME}
          </span>
        </LocalizedClientLink>

        <div className="grid grid-cols-2 gap-x-4 gap-y-6 small:contents">
          {topLevel.length > 0 && (
            <nav
              aria-label="Tienda"
              className={`${GROUP} small:col-start-2 small:row-span-2 small:row-start-1`}
            >
              <span className={GROUP_TITLE}>Tienda</span>
              {topLevel.map((category) => (
                <LocalizedClientLink
                  key={category.id}
                  href={`/categories/${category.handle}`}
                  className={LINK}
                >
                  {category.name}
                </LocalizedClientLink>
              ))}
            </nav>
          )}

          {/* One column on a phone, two on a computer. */}
          <div className="flex flex-col gap-6 small:contents">
            <nav
              aria-label="Ayuda"
              className={`${GROUP} small:col-start-4 small:row-span-2 small:row-start-1`}
            >
              <span className={GROUP_TITLE}>Ayuda</span>
              {HELP_LINKS.map((link) => (
                <LocalizedClientLink
                  key={link.href}
                  href={link.href}
                  className={LINK}
                >
                  {link.label}
                </LocalizedClientLink>
              ))}
            </nav>

            <nav
              aria-label="Y2K Fit"
              className={`${GROUP} small:col-start-5 small:row-span-2 small:row-start-1`}
            >
              <span className={GROUP_TITLE}>Y2K Fit</span>
              {BRAND_LINKS.map((link) => (
                <LocalizedClientLink
                  key={link.href}
                  href={link.href}
                  className={LINK}
                >
                  {link.label}
                </LocalizedClientLink>
              ))}
            </nav>
          </div>

          {collections.length > 0 && (
            <nav
              aria-label="Colecciones"
              className={`${GROUP} col-span-2 small:col-span-1 small:col-start-3 small:row-span-2 small:row-start-1`}
            >
              <span className={GROUP_TITLE}>Colecciones</span>
              {collections.map((collection) => (
                <LocalizedClientLink
                  key={collection.id}
                  href={`/collections/${collection.handle}`}
                  className={LINK}
                >
                  {collection.title}
                </LocalizedClientLink>
              ))}
            </nav>
          )}
        </div>

        <ul className="flex gap-3 small:col-start-1 small:row-start-2">
          {SOCIALS.map(({ label, href, Icon }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label} de Y2K Fit`}
                className={SOCIAL_BUTTON}
              >
                <Icon size="18" />
              </a>
            </li>
          ))}
        </ul>

        <span className="text-xs leading-normal text-brand-silver-ash small:col-span-5 small:row-start-3 small:mt-3">
          © {new Date().getFullYear()} {SITE_NAME}. Todos los derechos
          reservados.
        </span>
      </div>
    </footer>
  )
}
