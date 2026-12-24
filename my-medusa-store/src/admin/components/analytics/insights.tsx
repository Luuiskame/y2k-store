import {
  CheckCircleSolid,
  ChevronDownMini,
  CreditCard,
  Eye,
  Funnel,
  MagnifyingGlass,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
} from "@medusajs/icons"
import { Badge, Button, Text, clx } from "@medusajs/ui"
import { ComponentType, useId, useState } from "react"
import { Link } from "react-router-dom"

import { useT } from "../../i18n/use-t"
import type {
  InsightsResponse,
  Journey,
  JourneyAction,
  OpenCart,
  TrafficResponse,
} from "../../lib/analytics"
import {
  countryName,
  deviceLabel,
  flagOf,
  formatDuration,
  formatMoney,
  formatNumber,
  formatStamp,
  paymentChoiceLabel,
  sourceLabel,
} from "../../lib/analytics-format"
import { describeStep, formatElapsed } from "../../lib/journeys"
import { formatAgo, summarizeItems } from "../../lib/orders-format"
import { WhatsappIcon, WhatsappLink } from "../common/whatsapp"
import { BarList, ProductThumb } from "./bar-list"
import { Empty, ErrorNote, Section } from "./section"
import { Body, Query, productLink, shareOf } from "./sections"

/**
 * What visitors do beyond opening pages: how far into the checkout, what they
 * search for, the sizes there are none of, the carts nobody finished, and the
 * latest visits one step at a time.
 */

const SubTitle = ({ children }: { children: string }) => (
  <Text size="small" leading="compact" weight="plus">
    {children}
  </Text>
)

/* --------------------------------------------------------------- checkout */

/** In the order they are gone through, which is not the order of the counts. */
const STEPS = ["address", "delivery", "payment", "review"]

export const CheckoutSteps = ({ traffic }: { traffic: Query<TrafficResponse> }) => {
  const words = useT().analytics.checkout

  return (
    <Section
      title={words.title}
      description={words.description}
      dimmed={traffic.isPlaceholderData}
    >
      <Body query={traffic}>
        {({ checkout_steps = [], payment_choices = [] }) => {
          const counts = new Map(checkout_steps.map(({ key, count }) => [key, count]))
          const most = Math.max(0, ...counts.values())
          return (
            <div className="flex flex-col gap-y-5">
              <BarList
                max={most}
                empty={words.empty}
                items={
                  most === 0
                    ? []
                    : STEPS.map((step) => {
                        const count = counts.get(step) ?? 0
                        return {
                          key: step,
                          label: words.steps[step],
                          value: count,
                          display: formatNumber(count),
                          detail: shareOf(count, most),
                        }
                      })
                }
              />
              {payment_choices.length > 0 && (
                <div className="flex flex-col gap-y-2">
                  <SubTitle>{words.choices}</SubTitle>
                  <BarList
                    empty=""
                    items={payment_choices.map(({ key, count }) => ({
                      key,
                      label: paymentChoiceLabel(key),
                      value: count,
                      display: formatNumber(count),
                    }))}
                  />
                </div>
              )}
            </div>
          )
        }}
      </Body>
    </Section>
  )
}

/* ------------------------------------------------------------------ carts */

const CartRow = ({ cart }: { cart: OpenCart }) => {
  const words = useT().analytics.carts

  return (
    <li className="flex items-center gap-x-3">
      <Link
        to={`/nuevo-pedido?cart=${cart.id}`}
        className="hover:bg-ui-bg-base-hover focus-visible:shadow-borders-interactive-with-focus flex min-w-0 flex-1 flex-col gap-y-1 rounded-md px-2 py-2 outline-none transition-colors"
      >
        <span className="flex items-baseline justify-between gap-x-3">
          <Text as="span" size="small" leading="compact" weight="plus" className="truncate">
            {cart.customer_name || words.noName}
          </Text>
          <Text
            as="span"
            size="small"
            leading="compact"
            weight="plus"
            className="shrink-0 tabular-nums"
          >
            {formatMoney(cart.total, cart.currency)}
          </Text>
        </span>
        <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-subtle">
          {[formatAgo(cart.updated_at), cart.city, words.gotTo[cart.got_to]]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-subtle line-clamp-1">
          {summarizeItems(
            cart.items.map(({ product, size, quantity }) => ({
              title: product,
              variant_title: size,
              quantity,
            })),
            cart.units
          )}
        </Text>
      </Link>
      {/* Its place is kept when there is no phone, so the totals line up. */}
      <span className="flex w-10 shrink-0 justify-end">
        <WhatsappLink phone={cart.customer_phone} countryCode="hn" iconOnly />
      </span>
    </li>
  )
}

export const OpenCarts = ({ insights }: { insights: Query<InsightsResponse> }) => {
  const t = useT()
  const words = t.analytics.carts
  const days = insights.data?.carts?.days

  return (
    <Section title={words.title} description={days && words.description(days)}>
      <Body query={insights}>
        {({ carts, currency }) =>
          !carts ? (
            <ErrorNote error={null} />
          ) : carts.count === 0 ? (
            <Empty>{words.empty}</Empty>
          ) : (
            <div className="flex flex-col gap-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <Text size="base" leading="compact" weight="plus" className="tabular-nums">
                  {words.summary(
                    carts.count,
                    formatNumber(carts.count),
                    formatMoney(carts.total, currency)
                  )}
                </Text>
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  {words.phones(carts.with_phone, formatNumber(carts.with_phone))}
                </Text>
              </div>
              <ul className="-mx-2 flex flex-col gap-y-1 pr-2">
                {carts.latest.map((cart) => (
                  <CartRow key={cart.id} cart={cart} />
                ))}
              </ul>
              <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                {words.hint}
              </Text>
            </div>
          )
        }
      </Body>
    </Section>
  )
}

/* ---------------------------------------------------------- what they want */

export const Searches = ({ traffic }: { traffic: Query<TrafficResponse> }) => {
  const words = useT().analytics.searches

  return (
    <Section
      title={words.title}
      description={words.description}
      dimmed={traffic.isPlaceholderData}
    >
      <Body query={traffic}>
        {({ searches = [], empty_searches = [] }) => {
          const toItem = ({ key, count }: { key: string; count: number }) => ({
            key,
            label: key,
            value: count,
            display: words.times(count, formatNumber(count)),
          })
          return searches.length === 0 ? (
            <Empty>{words.empty}</Empty>
          ) : (
            <div className="flex flex-col gap-y-5">
              {empty_searches.length > 0 && (
                <div className="flex flex-col gap-y-2">
                  <SubTitle>{words.missing}</SubTitle>
                  <BarList empty="" items={empty_searches.slice(0, 5).map(toItem)} />
                </div>
              )}
              <div className="flex flex-col gap-y-2">
                <SubTitle>{words.top}</SubTitle>
                <BarList empty="" items={searches.slice(0, 7).map(toItem)} />
              </div>
            </div>
          )
        }}
      </Body>
    </Section>
  )
}

export const MissedSizes = ({ traffic }: { traffic: Query<TrafficResponse> }) => {
  const words = useT().analytics.missed

  return (
    <Section
      title={words.title}
      description={words.description}
      dimmed={traffic.isPlaceholderData}
    >
      <Body query={traffic}>
        {({ sold_out_sizes = [] }) => (
          <BarList
            empty={words.empty}
            items={sold_out_sizes.map(({ handle, size, count, product }) => ({
              key: `${handle}|${size}`,
              leading: (
                <ProductThumb src={product?.thumbnail ?? null} alt={product?.title ?? handle} />
              ),
              label: productLink(product?.id, product?.title ?? handle),
              value: count,
              display: words.size(size),
              detail: words.taps(count, formatNumber(count)),
            }))}
          />
        )}
      </Body>
    </Section>
  )
}

/* --------------------------------------------------------------- journeys */

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  view: Eye,
  select_size: Tag,
  add_to_cart: Plus,
  remove_from_cart: Minus,
  search: MagnifyingGlass,
  filter: Funnel,
  checkout_step: ShoppingCart,
  payment_method: CreditCard,
  purchase: CheckCircleSolid,
}

/** What went well and what there was nothing of are told apart at a glance. */
const toneOf = ({ action, sold_out, results }: JourneyAction) =>
  action === "purchase"
    ? "text-ui-tag-green-icon"
    : sold_out || (action === "search" && results === 0)
    ? "text-ui-tag-orange-icon"
    : "text-ui-fg-muted"

const Step = ({ step }: { step: JourneyAction }) => {
  const Icon = ICONS[step.action] ?? Eye

  return (
    <li className="flex items-start gap-x-3">
      <Text
        as="span"
        size="xsmall"
        leading="compact"
        className="text-ui-fg-muted w-12 shrink-0 pt-0.5 text-right tabular-nums"
      >
        {formatElapsed(step.at)}
      </Text>
      <span className={clx("flex h-5 w-4 shrink-0 items-center", toneOf(step))} aria-hidden>
        {step.action === "whatsapp" ? <WhatsappIcon size={15} /> : <Icon />}
      </span>
      <Text as="span" size="small" leading="compact" className="min-w-0 break-words pt-0.5">
        {describeStep(step)}
      </Text>
    </li>
  )
}

const JourneyRow = ({ journey }: { journey: Journey }) => {
  const t = useT()
  const words = t.analytics.journeys
  const badges = t.analytics.live
  const [open, setOpen] = useState(false)
  const steps = useId()

  const place = journey.country
    ? `${flagOf(journey.country)} ${journey.city ?? countryName(journey.country)}`.trim()
    : badges.unknownPlace
  const lasted = Date.parse(journey.last_seen_at) - Date.parse(journey.started_at)

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={steps}
        onClick={() => setOpen((value) => !value)}
        className="hover:bg-ui-bg-base-hover focus-visible:shadow-borders-interactive-with-focus flex w-full items-center gap-x-3 rounded-md px-2 py-2 text-left outline-none transition-colors"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-y-1">
          <Text as="span" size="small" leading="compact" weight="plus">
            {words.from(sourceLabel(journey.source))}
            {journey.campaign ? ` · ${journey.campaign}` : ""}
          </Text>
          <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {[
              formatStamp(Date.parse(journey.started_at)),
              place,
              deviceLabel(journey.device),
              formatDuration(lasted),
              journey.new_visitor ? words.firstTime : words.cameBack,
            ].join(" · ")}
          </Text>
          <span className="flex flex-wrap items-center gap-1">
            {journey.purchased && (
              <Badge size="2xsmall" color="green">
                {badges.badgeBought}
              </Badge>
            )}
            {journey.contacted_whatsapp && (
              <Badge size="2xsmall" color="green">
                WhatsApp
              </Badge>
            )}
            {journey.reached_checkout && (
              <Badge size="2xsmall" color="orange">
                {badges.badgeCheckout}
              </Badge>
            )}
            {journey.added_to_cart && (
              <Badge size="2xsmall" color="blue">
                {badges.badgeCart}
              </Badge>
            )}
            <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-muted">
              {words.steps(journey.actions.length)}
            </Text>
          </span>
        </span>
        <ChevronDownMini
          className={clx("text-ui-fg-muted shrink-0 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <div id={steps} className="flex flex-col gap-y-3 pb-4 pt-2">
          <ol className="flex flex-col gap-y-2">
            {journey.actions.map((step, i) => (
              <Step key={i} step={step} />
            ))}
          </ol>
          {journey.order_id && (
            <Button size="small" variant="secondary" className="ml-[68px] self-start" asChild>
              <Link to={`/orders/${journey.order_id}`}>{words.seeOrder}</Link>
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

const COLLAPSED_JOURNEYS = 5

export const Journeys = ({ insights }: { insights: Query<InsightsResponse> }) => {
  const t = useT()
  const words = t.analytics.journeys
  const [all, setAll] = useState(false)

  return (
    <Section
      title={words.title}
      description={words.description}
      dimmed={insights.isPlaceholderData}
    >
      <Body query={insights}>
        {({ journeys }) =>
          !journeys ? (
            <ErrorNote error={null} />
          ) : journeys.length === 0 ? (
            <Empty>{words.empty}</Empty>
          ) : (
            <div className="flex flex-col gap-y-2">
              <ul className="-mx-2 flex flex-col divide-y">
                {(all ? journeys : journeys.slice(0, COLLAPSED_JOURNEYS)).map((journey) => (
                  <JourneyRow key={journey.id} journey={journey} />
                ))}
              </ul>
              {journeys.length > COLLAPSED_JOURNEYS && (
                <Button
                  size="small"
                  variant="transparent"
                  className="self-start"
                  onClick={() => setAll((value) => !value)}
                >
                  {all ? t.analytics.live.showLess : words.showAll(journeys.length)}
                </Button>
              )}
            </div>
          )
        }
      </Body>
    </Section>
  )
}
