import { shareMetadata } from "@lib/config/seo"
import { Metadata } from "next"

import SizeGuideTemplate from "@modules/size-guide/templates"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: "Guía de Tallas: Compresión y Joggers",
    description:
      "Encuentra tu talla en camisetas de compresión estándar y premium y en joggers baggy: calculadora, medidas en cm y pulgadas y cómo medirte. Envíos a todo Honduras.",
    alternates: { canonical: `/${countryCode}/guia-de-tallas` },
    ...shareMetadata({
      title: "Guía de tallas",
      description:
        "Calculadora de talla, medidas y cómo medirte para camisetas de compresión y joggers baggy.",
      path: `/${countryCode}/guia-de-tallas`,
    }),
  }
}

export default async function GuiaTallasPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  return <SizeGuideTemplate countryCode={countryCode} />
}
