import { Metadata } from "next"

import InteractiveLink from "@modules/common/components/interactive-link"

export const metadata: Metadata = {
  title: "Página no encontrada",
  description: "Esa página no existe o cambió de dirección.",
}

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl-semi text-brand-ghost-white">
        Carrito no encontrado
      </h1>
      <p className="text-small-regular text-brand-silver-ash">
        Ese carrito ya no existe. Vuelve a la tienda y agrega tus prendas de
        nuevo.
      </p>
      <InteractiveLink href="/store">Ir a la tienda</InteractiveLink>
    </div>
  )
}
