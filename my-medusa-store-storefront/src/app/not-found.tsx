import { ArrowUpRightMini } from "@medusajs/icons"
import { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Página no encontrada",
  description: "Esa página no existe o cambió de dirección.",
}

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl-semi text-brand-ghost-white">
        Página no encontrada
      </h1>
      <p className="text-small-regular text-brand-silver-ash">
        Esa página no existe o cambió de dirección.
      </p>
      <Link
        className="group flex items-center gap-x-1 text-brand-sacred-violet"
        href="/"
      >
        Ir al inicio
        <ArrowUpRightMini className="duration-150 ease-in-out group-hover:rotate-45" />
      </Link>
    </div>
  )
}
