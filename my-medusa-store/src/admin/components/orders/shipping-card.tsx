import { CheckMini, ChevronDownMini, SquareTwoStack } from "@medusajs/icons"
import type { AdminOrder } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, clx, toast } from "@medusajs/ui"
import { useEffect, useMemo, useRef, useState } from "react"

import { useT } from "../../i18n/use-t"
import { formatMoney } from "../../lib/analytics-format"
import { copyText } from "../../lib/copy-text"
import { STORE_NAME } from "../../lib/orders-format"
import {
  CourierField,
  ShippingOrder,
  contentText,
  courierFields,
  courierText,
  formAmount,
  shippingInfo,
} from "../../lib/shipping"
import { useIsPhone, useMediaQuery } from "../../lib/use-media"
import { useSheet } from "../../lib/use-sheet"
import { LabelSheet } from "./label-sheet"

export const PrinterIcon = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden className="shrink-0">
    <path
      d="M4.25 5.25V1.75h6.5v3.5M4.25 10.75h-1.5a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1h9.5a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1h-1.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M4.25 8.75h6.5v4.5h-6.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
)

const TruckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M3 6.5A1.5 1.5 0 0 1 4.5 5h9A1.5 1.5 0 0 1 15 6.5V16H3zM15 9h3.4l2.6 3.4V16h-6z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="7" cy="17.5" r="1.9" fill="var(--bg-base)" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="17.5" cy="17.5" r="1.9" fill="var(--bg-base)" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const OPEN_KEY = "y2k-courier-open"

const readOpen = (): boolean => {
  try {
    return localStorage.getItem(OPEN_KEY) === "1"
  } catch {
    return false
  }
}

/** Typing somewhere: the number keys are the field's, not the card's. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

type Tile = {
  id: string
  /** Its number in the delivery company's form; none for the extras. */
  key?: number
  label: string
  copy: string
  shown: string
  detail?: string
}

/**
 * Under the customer's card on an order: the delivery address split the way
 * the delivery company's form asks for it, one box per field and in its
 * order, each copied with a click (or its number key on a computer), and
 * the button that prints the guide.
 *
 * Going back and forth between two windows, it is easy to lose count: what
 * was copied on this visit keeps a check, and the box that comes next says
 * so.
 */
export const ShippingCard = ({ order }: { order: AdminOrder }) => {
  const t = useT()
  const words = t.shipping.card
  const isPhone = useIsPhone()
  const hasKeyboard = useMediaQuery("(hover: hover) and (pointer: fine)")
  const sheet = useSheet("guia")

  const info = useMemo(() => shippingInfo(order as unknown as ShippingOrder), [order])
  const currency = order.currency_code
  const money = (amount: number) => formatMoney(amount, currency)

  const tiles = useMemo<Tile[]>(
    () =>
      info
        ? courierFields(info).map((field: CourierField) => ({
            id: field.id,
            key: field.key,
            label: words.fields[field.id],
            copy: field.copy,
            shown: field.shown,
            detail: field.detail,
          }))
        : [],
    [info, words]
  )

  const extras = useMemo<Tile[]>(() => {
    if (!info) {
      return []
    }
    const list: Tile[] = []
    if (info.collect !== null) {
      list.push({
        id: "collect",
        label: words.fields.collect,
        copy: formAmount(info.collect),
        shown: formatMoney(info.collect, currency),
      })
    }
    if (info.pieces > 0) {
      const content = contentText(info.pieces)
      list.push({ id: "content", label: words.fields.content, copy: content, shown: content })
    }
    return list
  }, [info, words, currency])

  const [flash, setFlash] = useState<string | null>(null)
  const [done, setDone] = useState<string[]>([])
  const [lastKey, setLastKey] = useState<number | null>(null)
  const [announce, setAnnounce] = useState("")
  const [open, setOpen] = useState(readOpen)
  const timer = useRef<number>()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async (tile: Tile) => {
    if (!tile.copy) {
      return
    }
    if (!(await copyText(tile.copy))) {
      toast.error(words.copyFailed)
      return
    }
    setFlash(tile.id)
    setDone((ids) => (ids.includes(tile.id) ? ids : [...ids, tile.id]))
    if (tile.key) {
      setLastKey(tile.key)
    }
    setAnnounce(words.copiedAnnounce(tile.label))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlash(null), 1600)
  }

  const copyAll = async () => {
    if (!info) {
      return
    }
    if (await copyText(courierText(info, money, STORE_NAME))) {
      toast.success(words.copiedAll)
    } else {
      toast.error(words.copyFailed)
    }
  }

  // 1 to 6 copy the boxes of the form, from anywhere on the page.
  const copyRef = useRef(copy)
  copyRef.current = copy
  const tilesRef = useRef(tiles)
  tilesRef.current = tiles
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isTyping(event.target) ||
        document.querySelector('[role="dialog"]')
      ) {
        return
      }
      const tile = tilesRef.current.find((item) => String(item.key) === event.key)
      if (tile?.copy) {
        event.preventDefault()
        copyRef.current(tile)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  if (!info || order.status === "canceled") {
    return null
  }

  const next =
    lastKey === null
      ? null
      : tiles.find((tile) => tile.key! > lastKey && tile.copy && !done.includes(tile.id))
          ?.id ?? null

  const toggle = () => {
    setOpen((value) => {
      try {
        localStorage.setItem(OPEN_KEY, value ? "0" : "1")
      } catch {
        // Private mode: it stays as it is for this visit.
      }
      return !value
    })
  }

  const renderTile = (tile: Tile) => {
    const copied = flash === tile.id
    const wasCopied = done.includes(tile.id)
    return (
      <button
        key={tile.id}
        type="button"
        className="y2k-copy"
        data-state={copied ? "copied" : wasCopied ? "done" : undefined}
        data-next={next === tile.id || undefined}
        data-field={tile.id}
        disabled={!tile.copy}
        onClick={() => copy(tile)}
        aria-label={tile.copy ? words.copyLabel(tile.label, tile.shown) : `${tile.label}: ${words.empty}`}
        title={tile.copy ? words.copy : undefined}
      >
        {tile.key !== undefined && (
          <span className="y2k-copy-key" aria-hidden>
            {wasCopied && !copied ? <CheckMini /> : tile.key}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          <span className="y2k-copy-label">
            {tile.label}
            {next === tile.id && <span className="y2k-copy-next">{words.next}</span>}
          </span>
          <span className={clx("y2k-copy-value", !tile.copy && "is-empty")}>
            {tile.shown || words.empty}
          </span>
          {tile.detail && <span className="y2k-copy-detail">{tile.detail}</span>}
        </span>
        {tile.copy && (
          <span className="y2k-copy-icon" aria-hidden>
            {copied ? (
              <>
                <CheckMini />
                <span>{words.copied}</span>
              </>
            ) : (
              <SquareTwoStack />
            )}
          </span>
        )}
      </button>
    )
  }

  const showFields = !isPhone || open
  const location = tiles.filter((tile) => tile.key !== undefined && tile.key <= 4)
  const contact = tiles.filter((tile) => tile.key !== undefined && tile.key > 4)

  return (
    <Container className="relative divide-y p-0" data-y2k-shipping>
      <div className="flex flex-col gap-3 px-6 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="y2k-copy-badge" aria-hidden>
            <TruckIcon />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level="h2">{words.title}</Heading>
            {showFields && (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                {isPhone ? words.phoneHint : words.hint}
                {hasKeyboard && !isPhone ? ` ${words.keysHint}` : ""}
              </Text>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button size="small" variant="secondary" onClick={copyAll}>
            <SquareTwoStack />
            {words.copyAll}
          </Button>
          <Button size="small" onClick={sheet.open} data-y2k-print-guide>
            <PrinterIcon />
            {words.print}
          </Button>
        </div>
      </div>

      {isPhone && (
        <button
          type="button"
          className="flex w-full items-center justify-between px-6 py-3 text-left"
          aria-expanded={open}
          onClick={toggle}
        >
          <Text size="small" leading="compact" weight="plus">
            {open ? words.hide : words.show}
          </Text>
          <ChevronDownMini
            className={clx("text-ui-fg-muted transition-transform", open && "rotate-180")}
          />
        </button>
      )}

      {showFields && (
        <div className="grid grid-cols-1 gap-4 px-6 py-4 xl:grid-cols-3">
          <section className="flex flex-col gap-2 xl:col-span-2" aria-label={words.location}>
            <Text size="xsmall" leading="compact" weight="plus" className="y2k-copy-group">
              {words.location}
            </Text>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{location.map(renderTile)}</div>
          </section>
          <section className="flex flex-col gap-2" aria-label={words.contact}>
            <Text size="xsmall" leading="compact" weight="plus" className="y2k-copy-group">
              {words.contact}
            </Text>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
              {contact.map(renderTile)}
            </div>
          </section>
        </div>
      )}

      {showFields && extras.length > 0 && (
        <div className="flex flex-col gap-2 px-6 py-4">
          <Text size="xsmall" leading="compact" weight="plus" className="y2k-copy-group">
            {words.more}
          </Text>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {extras.map(renderTile)}
          </div>
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>

      <LabelSheet info={info} currency={currency} isOpen={sheet.isOpen} onClose={sheet.close} />
    </Container>
  )
}
