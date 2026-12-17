import { useCallback, useEffect, useRef, useState } from "react"

import { sdk } from "./client"

/**
 * Photos picked on a phone, uploaded while the rest of the form is filled.
 * They keep the order they were picked in, whichever one finishes first.
 */

/** Asking for these and nothing else makes an iPhone hand over its HEIC as JPEG. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]

export const MAX_PHOTOS = 20

/** More of them only makes each one slower, and a phone short of memory. */
const AT_ONCE = 2

/** The long side, in pixels, of what is uploaded: more than any screen shows. */
const LONG_SIDE = 2560

const QUALITY = 0.85

export type Photo = {
  id: string
  /** Its address, once it is uploaded. */
  url: string | null
  /** What to show of it meanwhile, and after, without downloading it back. */
  preview: string | null
  failed: boolean
}

/**
 * A photo straight from the camera is several megabytes of which no screen
 * shows a quarter. Only those are made smaller: a PNG or a WebP was prepared
 * by somebody. Whatever goes wrong, the original goes up.
 */
const lighter = async (file: File): Promise<File> => {
  if (file.type !== "image/jpeg") {
    return file
  }
  const address = URL.createObjectURL(file)
  const canvas = document.createElement("canvas")
  try {
    const image = new Image()
    image.src = address
    await image.decode()

    const scale = LONG_SIDE / Math.max(image.naturalWidth, image.naturalHeight)
    if (scale >= 1) {
      return file
    }
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALITY)
    )
    return blob && blob.size < file.size
      ? new File([blob], file.name, { type: blob.type })
      : file
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(address)
    // Safari keeps the pixels of a canvas until it is resized.
    canvas.width = 0
    canvas.height = 0
  }
}

const uploaded = (url: string): Photo => ({ id: url, url, preview: null, failed: false })

export const usePhotoUploads = (initial: string[]) => {
  const [photos, setPhotos] = useState<Photo[]>(() => initial.map(uploaded))

  // Files still to be uploaded, by photo.
  const files = useRef(new Map<string, File>())
  const waiting = useRef<string[]>([])
  const running = useRef(0)

  const change = useCallback(
    (id: string, patch: Partial<Photo>) =>
      setPhotos((list) =>
        list.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo))
      ),
    []
  )

  const previews = useRef(new Map<string, string>())
  const forget = useCallback((id: string) => {
    files.current.delete(id)
    const preview = previews.current.get(id)
    if (preview) {
      URL.revokeObjectURL(preview)
      previews.current.delete(id)
    }
  }, [])

  useEffect(() => {
    const shown = previews.current
    return () => shown.forEach((preview) => URL.revokeObjectURL(preview))
  }, [])

  const upload = useCallback(
    async (id: string) => {
      const picked = files.current.get(id)
      if (!picked) {
        return
      }
      const file = previews.current.has(id) ? picked : await lighter(picked)
      // Taken out of the form while it was being made smaller.
      if (!files.current.has(id)) {
        return
      }
      if (!previews.current.has(id)) {
        const preview = URL.createObjectURL(file)
        files.current.set(id, file)
        previews.current.set(id, preview)
        change(id, { preview })
      }
      try {
        const { files: saved } = await sdk.admin.upload.create({ files: [file] })
        files.current.delete(id)
        change(id, { url: saved[0].url })
      } catch {
        change(id, { failed: true })
      }
    },
    [change]
  )

  const next = useCallback(() => {
    while (running.current < AT_ONCE && waiting.current.length > 0) {
      running.current += 1
      upload(waiting.current.shift() as string).finally(() => {
        running.current -= 1
        next()
      })
    }
  }, [upload])

  const add = (picked: File[]) => {
    const added = picked.map((file) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      files.current.set(id, file)
      waiting.current.push(id)
      return { id, url: null, preview: null, failed: false }
    })
    setPhotos((list) => [...list, ...added])
    next()
  }

  const retry = (id: string) => {
    change(id, { failed: false })
    waiting.current.push(id)
    next()
  }

  const remove = (id: string) => {
    forget(id)
    setPhotos((list) => list.filter((photo) => photo.id !== id))
  }

  const makeCover = (id: string) =>
    setPhotos((list) => [
      ...list.filter((photo) => photo.id === id),
      ...list.filter((photo) => photo.id !== id),
    ])

  const clear = () => {
    photos.forEach((photo) => forget(photo.id))
    setPhotos([])
  }

  return { photos, add, retry, remove, makeCover, clear }
}
