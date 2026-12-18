import InteractiveLink from "@modules/common/components/interactive-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Página no encontrada",
  description: "Esa página no existe o cambió de dirección.",
}

export default async function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl-semi text-brand-ghost-white">
        Página no encontrada
      </h1>
      <p className="text-small-regular text-brand-silver-ash">
        Esa página no existe o cambió de dirección.
      </p>
      <InteractiveLink href="/store">Ir a la tienda</InteractiveLink>
    </div>
  )
}
