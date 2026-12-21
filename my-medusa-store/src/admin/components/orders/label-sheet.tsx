import { ArrowDownTray, Share } from "@medusajs/icons"
import { Button, Text, toast } from "@medusajs/ui"
import { useEffect, useMemo, useState } from "react"

import { useT } from "../../i18n/use-t"
import { formatMoney } from "../../lib/analytics-format"
import { LABEL_HEIGHT, LABEL_WIDTH, labelData } from "../../lib/label-layout"
import {
  LETTER_SPOT,
  PAPERS,
  Paper,
  labelPdf,
  labelPng,
  pdfPicture,
  printLabel,
  renderLabel,
} from "../../lib/label-render"
import type { PdfPicture } from "../../lib/pdf"
import { STORE_HANDLE, STORE_NAME, STORE_PHONE, STORE_WEB } from "../../lib/orders-format"
import type { ShippingInfo } from "../../lib/shipping"
import { useIsPhone } from "../../lib/use-media"
import { Sheet } from "../common/sheet"

const PAPER_KEY = "y2k-label-paper"

const readPaper = (): Paper => {
  try {
    return localStorage.getItem(PAPER_KEY) === "label" ? "label" : "letter"
  } catch {
    return "letter"
  }
}

/** "21 dic 2026": the guide is Spanish whatever the panel's language. */
const guideDate = (iso: string | null) =>
  new Intl.DateTimeFormat("es-HN", { day: "numeric", month: "short", year: "numeric" })
    .format(iso ? new Date(iso) : new Date())
    .replace(".", "")

type Drawn =
  | { status: "working" }
  | { status: "failed" }
  | { status: "ready"; png: string; picture: PdfPicture }

/**
 * The guide before it is printed: the paper to print it on, how it will
 * come out, and the ways out (print, PDF, and on a phone the share sheet,
 * which also prints). It is drawn once per visit; changing the paper only
 * moves it on the page.
 */
export const LabelSheet = ({
  info,
  currency,
  isOpen,
  onClose,
}: {
  info: ShippingInfo
  currency: string
  isOpen: boolean
  onClose: () => void
}) => {
  const words = useT().shipping.sheet
  const isPhone = useIsPhone()
  const [paper, setPaper] = useState<Paper>(readPaper)
  const [drawn, setDrawn] = useState<Drawn>({ status: "working" })
  const [attempt, setAttempt] = useState(0)

  const title = words.title(info.orderNumber)
  const fileName = words.fileName(info.orderNumber)

  useEffect(() => {
    if (!isOpen) {
      return
    }
    let canceled = false
    let url: string | null = null
    setDrawn({ status: "working" })
    ;(async () => {
      const canvas = await renderLabel(
        labelData(info, {
          money: (amount) => formatMoney(amount, currency),
          date: guideDate(info.createdAt),
          sender: {
            name: STORE_NAME,
            phone: STORE_PHONE,
            web: STORE_WEB,
            handle: STORE_HANDLE,
          },
        })
      )
      const [png, picture] = await Promise.all([labelPng(canvas), pdfPicture(canvas)])
      if (canceled) {
        return
      }
      url = URL.createObjectURL(png)
      setDrawn({ status: "ready", png: url, picture })
    })().catch(() => {
      if (!canceled) {
        setDrawn({ status: "failed" })
      }
    })
    return () => {
      canceled = true
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [isOpen, info, currency, attempt])

  const pdf = useMemo(
    () =>
      drawn.status === "ready"
        ? labelPdf(drawn.picture, paper, { title, cutHere: words.cutHere })
        : null,
    [drawn, paper, title, words.cutHere]
  )
  const pdfUrl = useMemo(() => (pdf ? URL.createObjectURL(pdf) : null), [pdf])
  useEffect(
    () => () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl)
      }
    },
    [pdfUrl]
  )

  // The share sheet needs the file ready when the button is tapped: Safari
  // refuses to share after a wait.
  const file = useMemo(
    () => (pdf ? new File([pdf], fileName, { type: "application/pdf" }) : null),
    [pdf, fileName]
  )
  const canShare =
    isPhone &&
    !!file &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })

  const choosePaper = (next: Paper) => {
    setPaper(next)
    try {
      localStorage.setItem(PAPER_KEY, next)
    } catch {
      // Private mode: the choice lasts this visit.
    }
  }

  const onPrint = async () => {
    if (drawn.status !== "ready") {
      return
    }
    try {
      await printLabel(drawn.png, paper, { title, cutHere: words.cutHere })
    } catch {
      toast.error(words.printFailed)
    }
  }

  const onShare = async () => {
    if (!file) {
      return
    }
    try {
      await navigator.share({ files: [file], title })
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        toast.error(words.printFailed)
      }
    }
  }

  const ready = drawn.status === "ready"

  const footer = (
    <>
      {pdfUrl ? (
        <Button size="small" variant="secondary" asChild>
          <a href={pdfUrl} download={fileName} data-y2k-label-download>
            <ArrowDownTray />
            {words.download}
          </a>
        </Button>
      ) : (
        <Button size="small" variant="secondary" disabled>
          <ArrowDownTray />
          {words.download}
        </Button>
      )}
      {canShare ? (
        <Button size="small" onClick={onShare} disabled={!ready}>
          <Share />
          {words.share}
        </Button>
      ) : (
        <Button size="small" onClick={onPrint} disabled={!ready}>
          {words.print}
        </Button>
      )}
    </>
  )

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title} footer={footer}>
      <div className="flex flex-col gap-4 px-4 py-4 md:px-6" data-y2k-label-sheet>
        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">
            {words.paper}
          </Text>
          <div className="y2k-chips" role="group" aria-label={words.paper}>
            {(["letter", "label"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className="y2k-chip"
                aria-pressed={paper === option}
                onClick={() => choosePaper(option)}
              >
                {option === "letter" ? words.letter : words.label}
              </button>
            ))}
          </div>
          <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {paper === "letter" ? words.letterHint : words.labelHint}
          </Text>
        </div>

        <div className="y2k-label-stage">
          {drawn.status === "working" && (
            <Text size="small" className="text-ui-fg-subtle" role="status">
              {words.preparing}
            </Text>
          )}
          {drawn.status === "failed" && (
            <div className="flex flex-col items-center gap-2" role="alert">
              <Text size="small">{words.failed}</Text>
              <Button size="small" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                {words.retry}
              </Button>
            </div>
          )}
          {drawn.status === "ready" &&
            (paper === "letter" ? (
              <div
                className="y2k-label-page"
                style={{ aspectRatio: `${PAPERS.letter.width} / ${PAPERS.letter.height}` }}
              >
                <img
                  src={drawn.png}
                  alt={words.preview}
                  className="y2k-label-cut"
                  style={{
                    left: `${(LETTER_SPOT.x / PAPERS.letter.width) * 100}%`,
                    top: `${(LETTER_SPOT.y / PAPERS.letter.height) * 100}%`,
                    width: `${(LETTER_SPOT.w / PAPERS.letter.width) * 100}%`,
                  }}
                />
                <span
                  className="y2k-label-caption"
                  style={{
                    left: `${(LETTER_SPOT.x / PAPERS.letter.width) * 100}%`,
                    top: `${((LETTER_SPOT.y + LETTER_SPOT.h + 7) / PAPERS.letter.height) * 100}%`,
                  }}
                >
                  {words.cutHere}
                </span>
              </div>
            ) : (
              <img
                src={drawn.png}
                alt={words.preview}
                className="y2k-label-alone"
                style={{ aspectRatio: `${LABEL_WIDTH} / ${LABEL_HEIGHT}` }}
              />
            ))}
        </div>

        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle text-center">
          {canShare ? words.shareHint : words.printHint}
        </Text>
      </div>
    </Sheet>
  )
}
