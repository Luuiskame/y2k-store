import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { InventoryProduct } from "../../lib/inventory-value"
import type { Preset } from "./analytics"
import { sdk } from "./client"

/**
 * Data for "Valor del inventario", "Acceso a los datos" and the download
 * buttons. The shapes mirror what `src/api/admin/store-data/*` return.
 */

const ROOT = "/admin/store-data"

/* -------------------------------------------------------------- inventory */

export type InventoryResponse = { currency: string; products: InventoryProduct[] }

/** The whole catalog; the page filters it and adds it up on its own. */
export const useInventory = () =>
  useQuery({
    queryKey: ["y2k-store-data", "inventory"],
    queryFn: () => sdk.client.fetch<InventoryResponse>(`${ROOT}/inventory`),
  })

/* -------------------------------------------------------------- downloads */

export type FileFormat = "xlsx" | "csv" | "json"

export type Period = { preset: Preset } | { from: string; to: string }

export type Download = {
  format: FileFormat
  /** One table of it; everything when there is none. */
  dataset?: string
  /** Not asked of what is only as of now, like the inventory. */
  period?: Period
  /** With the customers' names and phones. */
  customers?: boolean
}

const nameOf = (response: Response, format: FileFormat): string =>
  /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ??
  `y2k-datos.${format}`

/** Asks for the file and brings it whole, with the name the server gave it. */
export const fetchDownload = async ({
  period,
  ...query
}: Download): Promise<File> => {
  // Asked for anything but JSON, the SDK hands the response over as it came.
  const response = await sdk.client.fetch<Response>(`${ROOT}/download`, {
    query: { ...query, ...period },
    headers: { accept: "*/*" },
  })
  const content = await response.blob()
  return new File([content], nameOf(response, query.format), { type: content.type })
}

/* ------------------------------------------------------------------- keys */

export type DataKey = {
  id: string
  name: string
  /** Its first and last letters, to tell one from another. */
  hint: string
  customers: boolean
  created_at: string
  last_used_at: string | null
}

const KEYS = ["y2k-store-data", "keys"]

export const useDataKeys = () =>
  useQuery({
    queryKey: KEYS,
    queryFn: () => sdk.client.fetch<{ keys: DataKey[] }>(`${ROOT}/keys`),
    select: ({ keys }) => keys,
  })

/** The answer is the only time the key itself is seen. */
export const useCreateDataKey = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; customers: boolean }) =>
      sdk.client.fetch<{ id: string; key: string }>(`${ROOT}/keys`, {
        method: "POST",
        body,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS }),
  })
}

export const useRevokeDataKey = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`${ROOT}/keys/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS }),
  })
}

/* --------------------------------------------------------- the saved copy */

type Kept = { count: number; from: string | null; to: string | null }

export type SavedStatus = {
  days: Kept
  visits: Kept
  inventory: Kept
  /** The first day there is anything of; null in a store with nothing yet. */
  since: string | null
}

const BACKUP = ["y2k-store-data", "backup"]

export const useSavedStatus = () =>
  useQuery({
    queryKey: BACKUP,
    queryFn: () => sdk.client.fetch<{ saved: SavedStatus }>(`${ROOT}/backup`),
    select: ({ saved }) => saved,
  })

/** What the nightly job does, now. */
export const useSaveNow = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ saved: SavedStatus }>(`${ROOT}/backup`, {
        method: "POST",
        body: {},
      }),
    onSuccess: (answer) => queryClient.setQueryData(BACKUP, answer),
  })
}
