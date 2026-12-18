import React, { Suspense } from "react"

import { isOriginal } from "@lib/util/product-tags"
import Cash from "@modules/common/icons/cash"
import FastDelivery from "@modules/common/icons/fast-delivery"
import Refresh from "@modules/common/icons/refresh"
import BuyerProofBar from "@modules/products/components/buyer-proof-bar"
import ClientStories from "@modules/products/components/client-stories"
import CreatorWall from "@modules/products/components/creator-wall"
import FounderStrip from "@modules/products/components/founder-strip"
import ImageGallery from "@modules/products/components/image-gallery"
import OriginalBadge from "@modules/products/components/original-badge"
import ProductActions from "@modules/products/components/product-actions"
import ProductFAQ from "@modules/products/components/product-faq"
import ProductOnboardingCta from "@modules/products/components/product-onboarding-cta"
import ProductTabs from "@modules/products/components/product-tabs"
import RelatedProducts from "@modules/products/components/related-products"
// import ReviewsSection from "@modules/products/components/reviews-section"
import SocialAnchor from "@modules/products/components/social-anchor"
import ViewContentTracker from "@modules/products/components/view-content-tracker"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import ProductActionsWrapper from "./product-actions-wrapper"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  images: HttpTypes.StoreProductImage[]
}

const TrustItem = ({
  title,
  body,
  icon,
}: {
  title: string
  body: string
  icon: React.ReactNode
}) => (
  <div className="surface-card p-6 flex items-start gap-4">
    <span
      aria-hidden
      className="shrink-0"
      style={{ color: "var(--brand-sacred-violet)" }}
    >
      {icon}
    </span>
    <div className="flex flex-col gap-1">
      <span className="font-heading uppercase tracking-[0.18em] text-sm text-brand-ghost-white">
        {title}
      </span>
      <p className="text-xs leading-relaxed text-brand-silver-ash">{body}</p>
    </div>
  </div>
)

const ProductTemplate: React.FC<ProductTemplateProps> = ({
  product,
  region,
  countryCode,
  images,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  return (
    <>
      <ViewContentTracker product={product} />
      <div
        className="content-container py-8 small:py-12 relative"
        data-testid="product-container"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 small:gap-12">
          {/* Gallery — wide left column */}
          <div className="lg:col-span-7">
            <ImageGallery
              images={images}
              badge={
                isOriginal(product) ? <OriginalBadge size="page" /> : undefined
              }
            />
          </div>

          {/* Sticky purchase column */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28 flex flex-col gap-y-8">
              <ProductOnboardingCta />
              <ProductInfo product={product} />

              {/* Social proof beside the price — where hesitation happens.
                  Links down to the client stories section. */}
              <Suspense fallback={null}>
                <BuyerProofBar />
              </Suspense>

              <Suspense
                fallback={
                  <ProductActions
                    disabled={true}
                    product={product}
                    region={region}
                  />
                }
              >
                <ProductActionsWrapper id={product.id} region={region} />
              </Suspense>
            </div>
          </div>
        </div>
      </div>

      {/* Founder strip — closes the "¿quién está detrás?" gap before anything else */}
      <FounderStrip
        productTitle={product.title}
        productHandle={product.handle}
        countryCode={countryCode}
      />

      {/* Trust strip — payment-first signals for the Honduran buyer */}
      <div className="content-container pb-12">
        <div className="grid grid-cols-1 small:grid-cols-2 gap-4 small:gap-10">
          <TrustItem
            icon={<Cash size="24" />}
            title="Pago Contra Entrega"
            body="Tegus y SPS. Paga cuando recibas tu pedido en la puerta."
          />
          {/* <TrustItem
            icon={<Refresh size="24" />}
            title="Cambio de Talla Gratis"
            body="7 días desde la entrega. Nosotros pagamos el reenvío."
          /> */}
          <TrustItem
            icon={<FastDelivery size="24" />}
            title="Envío Rastreado"
            body="Te mandamos y actualizamos sobre como va tu pedido hasta que llegue a tus manos via whatsapp."
          />
        </div>
      </div>

      {/* Creator wall — proof that real people already wear this. Renders
          nothing until the R2 feed has collabs with media. */}
      <Suspense fallback={null}>
        <CreatorWall
          productHandle={product.handle ?? undefined}
          collectionHandle={product.collection?.handle ?? undefined}
        />
      </Suspense>

      {/* Client stories — target of the trust bar's anchor link. */}
      <Suspense fallback={null}>
        <ClientStories />
      </Suspense>

      {/* Reviews — placeholder until the reviews module ships. Commented out for now. */}
      {/* <ReviewsSection /> */}

      {/* Detail tabs — full width below the fold */}
      <div className="content-container pb-16 small:pb-24">
        <div className="max-w-3xl mx-auto">
          <ProductTabs product={product} />
        </div>
      </div>

      {/* Social anchor — proof of life on TikTok / IG / FB */}
      <SocialAnchor />

      {/* Product-flavored FAQ — links out to /preguntas-frecuentes for the rest */}
      <ProductFAQ />

      <div
        className="content-container my-16 small:my-24"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </>
  )
}

export default ProductTemplate
