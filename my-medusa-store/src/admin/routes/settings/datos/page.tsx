import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, Plus } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import type { ReactNode } from "react"

import { dayKey } from "../../../../lib/analytics/time"
import { LAST_USE_DAYS } from "../../../../lib/store-data/limits"
import { ErrorState } from "../../../components/mobile/parts"
import { DownloadSheet } from "../../../components/store-data/download-sheet"
import { NewKeySheet } from "../../../components/store-data/new-key-sheet"
import { tr } from "../../../i18n/tr"
import { useT } from "../../../i18n/use-t"
import { formatDay, formatNumber, formatRange } from "../../../lib/analytics-format"
import { backendUrl } from "../../../lib/client"
import { errorMessage } from "../../../lib/compact"
import { copyText } from "../../../lib/copy-text"
import { formatAgo } from "../../../lib/orders-format"
import {
  DataKey,
  useDataKeys,
  useRevokeDataKey,
  useSaveNow,
  useSavedStatus,
} from "../../../lib/store-data"
import { useSheet } from "../../../lib/use-sheet"
import "../../../theme/boot"

const Block = ({
  title,
  detail,
  action,
  children,
}: {
  title: string
  detail: string
  action?: ReactNode
  children?: ReactNode
}) => (
  <Container className="divide-y p-0">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-4">
      <div className="flex max-w-prose flex-col gap-1">
        <Heading level="h2">{title}</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {detail}
        </Text>
      </div>
      {action}
    </div>
    {children}
  </Container>
)

const Loading = () => (
  <div className="px-6 py-4" aria-hidden>
    <div className="bg-ui-bg-component h-10 animate-pulse rounded-lg" />
  </div>
)

/** Uses are remembered for a while: no news of an old key is news too. */
const lastUseOf = ({ created_at, last_used_at }: DataKey): string => {
  const words = tr().storeData.access.keys
  if (last_used_at) {
    return words.used(formatAgo(last_used_at))
  }
  const age = Date.now() - Date.parse(created_at)
  return age < LAST_USE_DAYS * 24 * 60 * 60 * 1000
    ? words.neverUsed
    : words.unusedLately(LAST_USE_DAYS)
}

const KeyRow = ({ dataKey }: { dataKey: DataKey }) => {
  const words = useT().storeData.access.keys
  const prompt = usePrompt()
  const revoke = useRevokeDataKey()

  const onRevoke = async () => {
    const sure = await prompt({
      title: words.revokeAsk(dataKey.name),
      description: words.revokeDetail,
      confirmText: words.revoke,
      cancelText: words.cancel,
    })
    if (sure) {
      revoke.mutate(dataKey.id, {
        onSuccess: () => toast.success(words.revoked),
        onError: (error) => toast.error(errorMessage(error, words.revokeFailed)),
      })
    }
  }

  return (
    <li className="flex items-center justify-between gap-4 px-6 py-3" data-y2k-key={dataKey.id}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Text size="small" leading="compact" weight="plus" className="break-words">
            {dataKey.name}
          </Text>
          <Badge size="2xsmall" color={dataKey.customers ? "orange" : "grey"}>
            {dataKey.customers ? words.withCustomers : words.withoutCustomers}
          </Badge>
        </div>
        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
          <span className="font-mono">{dataKey.hint}</span>
          {" · "}
          {words.created(formatDay(dayKey(Date.parse(dataKey.created_at))))}
          {" · "}
          {lastUseOf(dataKey)}
        </Text>
      </div>
      <Button
        size="small"
        variant="secondary"
        className="shrink-0"
        isLoading={revoke.isPending}
        disabled={revoke.isPending}
        onClick={onRevoke}
      >
        {words.revoke}
      </Button>
    </li>
  )
}

const Keys = ({ onCreate }: { onCreate: () => void }) => {
  const words = useT().storeData.access
  const keys = useDataKeys()

  return (
    <Block
      title={words.keys.title}
      detail={words.keys.detail}
      action={
        <Button size="small" onClick={onCreate}>
          <Plus />
          {words.keys.create}
        </Button>
      }
    >
      {keys.data ? (
        keys.data.length === 0 ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle px-6 py-4">
            {words.keys.empty}
          </Text>
        ) : (
          <ul className="divide-y">
            {keys.data.map((dataKey) => (
              <KeyRow key={dataKey.id} dataKey={dataKey} />
            ))}
          </ul>
        )
      ) : keys.isError ? (
        <div className="px-6 py-4">
          <ErrorState
            message={errorMessage(keys.error, words.loadError)}
            onRetry={() => keys.refetch()}
          />
        </div>
      ) : (
        <Loading />
      )}
    </Block>
  )
}

const Address = () => {
  const words = useT().storeData.access
  const url = backendUrl("/data")

  const copy = async () => {
    if (await copyText(url)) {
      toast.success(words.create.copied)
    } else {
      toast.error(words.create.copyFailed)
    }
  }

  return (
    <Block
      title={words.address.title}
      detail={words.address.detail}
      action={
        <Button size="small" variant="secondary" onClick={copy}>
          {words.address.copy}
        </Button>
      }
    >
      <div className="px-6 py-4">
        <code className="text-ui-fg-base select-all break-all font-mono text-[13px] leading-5">
          {url}
        </code>
      </div>
    </Block>
  )
}

const SAVED = ["days", "visits", "inventory"] as const

/** What is in the database for good, and the way to not wait for tonight. */
const Saved = () => {
  const words = useT().storeData.access
  const status = useSavedStatus()
  const save = useSaveNow()

  return (
    <Block
      title={words.saved.title}
      detail={words.saved.detail}
      action={
        <Button
          size="small"
          variant="secondary"
          isLoading={save.isPending}
          disabled={save.isPending}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => toast.success(words.saved.done),
              onError: (error) => toast.error(errorMessage(error, words.saved.failed)),
            })
          }
        >
          {words.saved.now}
        </Button>
      }
    >
      {status.data ? (
        <dl className="divide-y">
          {SAVED.map((what) => {
            const { count, from, to } = status.data[what]
            return (
              <div key={what} className="flex items-baseline justify-between gap-4 px-6 py-3">
                <dt className="txt-compact-small text-ui-fg-subtle">{words.saved[what]}</dt>
                <dd className="flex flex-col items-end gap-0.5 text-right">
                  <Text size="small" leading="compact" weight="plus" className="tabular-nums">
                    {count > 0
                      ? words.saved.count[what](count, formatNumber(count))
                      : words.saved.nothing}
                  </Text>
                  {from && to && (
                    <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                      {formatRange(from, to)}
                    </Text>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
      ) : status.isError ? (
        <div className="px-6 py-4">
          <ErrorState
            message={errorMessage(status.error, words.loadError)}
            onRetry={() => status.refetch()}
          />
        </div>
      ) : (
        <Loading />
      )}
    </Block>
  )
}

/**
 * Ajustes → Acceso a los datos: the keys agents and programs read the store
 * with (`/data`), the same data as files, and what is saved of it.
 */
const DatosPage = () => {
  const words = useT().storeData.access
  const creating = useSheet("nueva-clave")
  const everything = useSheet("descargar")
  const inventory = useSheet("descargar-inventario")

  return (
    <div className="flex flex-col gap-y-3" data-y2k-ready>
      <Container className="flex flex-col gap-1 px-6 py-4">
        <Heading>{words.title}</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle max-w-prose">
          {words.intro}
        </Text>
      </Container>

      <Keys onCreate={creating.open} />
      <Address />
      <Block
        title={words.download.title}
        detail={words.download.detail}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={everything.open}>
              <ArrowDownTray />
              {words.download.everything}
            </Button>
            <Button size="small" variant="secondary" onClick={inventory.open}>
              <ArrowDownTray />
              {words.download.inventory}
            </Button>
          </div>
        }
      />
      <Saved />

      <NewKeySheet isOpen={creating.isOpen} onClose={creating.close} />
      <DownloadSheet isOpen={everything.isOpen} onClose={everything.close} />
      <DownloadSheet
        isOpen={inventory.isOpen}
        onClose={inventory.close}
        dataset="inventory"
      />
    </div>
  )
}

export const config = defineRouteConfig({
  // A key, not the words: Medusa looks it up in our menu labels (i18n/menu.ts).
  label: "menu.dataAccess",
  translationNs: "y2k",
})

export const handle = {
  breadcrumb: () => tr().storeData.access.title,
}

export default DatosPage
