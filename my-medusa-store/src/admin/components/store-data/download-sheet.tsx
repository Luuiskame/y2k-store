import { ArrowDownTray, Share } from "@medusajs/icons"
import { Button, Input, RadioGroup, Text, toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { ReactNode, useEffect, useState } from "react"

import { MAX_RANGE_DAYS, addDays, dayKey } from "../../../lib/analytics/time"
import { useT } from "../../i18n/use-t"
import { PRESETS, Preset } from "../../lib/analytics"
import { formatDay } from "../../lib/analytics-format"
import { errorMessage } from "../../lib/compact"
import { canShareFile, isSavingSafe, saveFile } from "../../lib/save-file"
import { FileFormat, Period, fetchDownload, useSavedStatus } from "../../lib/store-data"
import { useIsPhone } from "../../lib/use-media"
import { Field } from "../common/field"
import { Sheet } from "../common/sheet"
import { Toggle } from "../common/toggle"
import { Chip } from "../mobile/parts"

/** A table alone can be a CSV; everything at once is several of them. */
const FORMATS: Record<"everything" | "inventory", readonly FileFormat[]> = {
  everything: ["xlsx", "json"],
  inventory: ["xlsx", "csv", "json"],
}

type Choice = Preset | "everything" | "custom"

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2" role="group" aria-label={title}>
    <Text size="small" leading="compact" weight="plus">
      {title}
    </Text>
    {children}
  </div>
)

/**
 * The store's data as a file: everything there is of a period, or only the
 * inventory as it stands. Open it with `useSheet`.
 *
 * On a computer it downloads as soon as it is ready. On a phone, or where a
 * file can only leave through the share sheet, that takes a second tap:
 * Safari does not let a page share or save after a wait.
 */
export const DownloadSheet = ({
  isOpen,
  onClose,
  dataset,
  preset = "last_30_days",
}: {
  isOpen: boolean
  onClose: () => void
  /** Only this table; everything when there is none. */
  dataset?: "inventory"
  /** The period it starts on: the one of the page it is opened from. */
  preset?: Preset
}) => {
  const t = useT()
  const words = t.storeData.download
  const isHandedOver = useIsPhone() || !isSavingSafe()
  const since = useSavedStatus().data?.since

  const [choice, setChoice] = useState<Choice | null>(null)
  const [dates, setDates] = useState({ from: "", to: "" })
  const [format, setFormat] = useState<FileFormat>("xlsx")
  const [customers, setCustomers] = useState(true)

  const { mutate, reset, data: file, isPending } = useMutation({
    mutationFn: fetchDownload,
    onSuccess: (made) => {
      if (!isHandedOver) {
        saveFile(made)
      }
    },
    onError: (error) => toast.error(errorMessage(error, words.failed)),
  })

  // The next time it opens it is about whatever the page is on by then.
  useEffect(() => {
    if (!isOpen) {
      setChoice(null)
      reset()
    }
  }, [isOpen, reset])

  /** A file that is not of what is chosen any more is not offered. */
  const change = (apply: () => void) => {
    apply()
    reset()
  }

  const chosen = choice ?? preset
  const today = dayKey(Date.now())
  const furthest = addDays(today, 1 - MAX_RANGE_DAYS)
  const isAllOfIt = !!since && since >= furthest
  const areDatesGood = !!dates.from && !!dates.to && dates.from <= dates.to
  const period: Period =
    chosen === "everything"
      ? { from: isAllOfIt ? since : furthest, to: today }
      : chosen === "custom"
      ? dates
      : { preset: chosen }
  const isReady = !!dataset || chosen !== "custom" || areDatesGood

  const share = async (made: File) => {
    try {
      await navigator.share({ files: [made] })
    } catch (error) {
      // Closing the share sheet without choosing is not a failure.
      if ((error as Error)?.name !== "AbortError") {
        toast.error(words.shareFailed)
      }
    }
  }

  const isShareable = isHandedOver && !!file && canShareFile(file)
  const isSaveable = !isShareable || isSavingSafe()

  const footer = file ? (
    <>
      <div className="flex min-w-0 flex-col" role="status">
        <Text size="small" leading="compact" weight="plus">
          {words.ready}
        </Text>
        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle truncate">
          {file.name}
        </Text>
      </div>
      <div className="flex shrink-0 items-center gap-x-2">
        {isSaveable && (
          <Button
            size="small"
            variant={isShareable ? "secondary" : "primary"}
            onClick={() => saveFile(file)}
          >
            <ArrowDownTray />
            {words.save}
          </Button>
        )}
        {isShareable && (
          <Button size="small" onClick={() => share(file)}>
            <Share />
            {words.share}
          </Button>
        )}
      </div>
    </>
  ) : (
    <>
      <Text size="small" leading="compact" className="text-ui-fg-subtle" role="status">
        {isPending ? words.preparing : ""}
      </Text>
      <Button
        size="small"
        className="shrink-0"
        isLoading={isPending}
        disabled={isPending || !isReady}
        onClick={() =>
          mutate(dataset ? { dataset, format } : { format, period, customers })
        }
      >
        <ArrowDownTray />
        {isHandedOver ? words.prepare : words.download}
      </Button>
    </>
  )

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={dataset ? words.titleInventory : words.title}
      footer={footer}
    >
      <div className="flex flex-col gap-6 px-4 py-4 md:px-6" data-y2k-download-sheet>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {dataset ? words.introInventory : words.intro}
        </Text>

        {!dataset && (
          <Group title={words.period}>
            <div className="y2k-chips-wrap">
              {PRESETS.map(({ value }) => (
                <Chip
                  key={value}
                  on={chosen === value}
                  onClick={() => change(() => setChoice(value))}
                >
                  {t.analytics.presets[value].label}
                </Chip>
              ))}
              <Chip
                on={chosen === "everything"}
                onClick={() => change(() => setChoice("everything"))}
              >
                {words.everything}
              </Chip>
              <Chip
                on={chosen === "custom"}
                onClick={() => change(() => setChoice("custom"))}
              >
                {words.custom}
              </Chip>
            </div>
            {chosen === "everything" && (
              <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                {isAllOfIt
                  ? words.since(formatDay(since, { long: true }))
                  : words.longest(MAX_RANGE_DAYS)}
              </Text>
            )}
            {chosen === "custom" && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  {(["from", "to"] as const).map((end) => (
                    <Field key={end} id={`y2k-download-${end}`} label={words[end]}>
                      <Input
                        id={`y2k-download-${end}`}
                        type="date"
                        max={today}
                        value={dates[end]}
                        onChange={({ target }) =>
                          change(() => setDates({ ...dates, [end]: target.value }))
                        }
                      />
                    </Field>
                  ))}
                </div>
                {!areDatesGood && (
                  <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                    {words.badDates}
                  </Text>
                )}
              </div>
            )}
          </Group>
        )}

        <Group title={words.format}>
          <RadioGroup
            value={format}
            aria-label={words.format}
            onValueChange={(value) => change(() => setFormat(value as FileFormat))}
          >
            {FORMATS[dataset ?? "everything"].map((value) => (
              <RadioGroup.ChoiceBox
                key={value}
                value={value}
                label={words.formats[value].name}
                description={words.formats[value].detail}
                // Its circle gives way when the text takes two lines.
                className="[&>div:first-child]:shrink-0"
              />
            ))}
          </RadioGroup>
        </Group>

        {!dataset && (
          <Toggle
            id="y2k-download-customers"
            label={words.customers}
            description={words.customersHint}
            checked={customers}
            onChange={(on) => change(() => setCustomers(on))}
          />
        )}

        {isShareable && !isSaveable && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {words.shareHint}
          </Text>
        )}
      </div>
    </Sheet>
  )
}
