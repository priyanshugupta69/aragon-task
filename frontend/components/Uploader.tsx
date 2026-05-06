"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Gallery from "./Gallery"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000"

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
])

type UploadStatus = "queued" | "uploading" | "done" | "error"

type UploadItem = {
  localId: string
  file: File
  previewUrl: string
  status: UploadStatus
  progress: number
  error?: string
  remoteId?: string
}

type PresignedUpload = {
  id: string
  filename: string
  key: string
  uploadUrl: string
  contentType: string
}

function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2)
}

function putWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    xhr.setRequestHeader("Content-Type", file.type)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`S3 upload failed: ${xhr.status}`))
    }
    xhr.onerror = () => reject(new Error("Network error during upload"))
    xhr.send(file)
  })
}

export default function Uploader() {
  const [items, setItems] = useState<UploadItem[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [galleryVersion, setGalleryVersion] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      items.forEach((i) => URL.revokeObjectURL(i.previewUrl))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addFiles = useCallback((files: FileList | File[]) => {
    const next: UploadItem[] = []
    for (const file of Array.from(files)) {
      if (!ALLOWED_MIME.has(file.type)) continue
      next.push({
        localId: uuid(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued",
        progress: 0,
      })
    }
    if (next.length) setItems((prev) => [...next, ...prev])
  }, [])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files)
    },
    [addFiles],
  )

  const removeItem = (localId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.localId === localId)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((i) => i.localId !== localId)
    })
  }

  const clearDone = () => {
    setItems((prev) => {
      prev.filter((i) => i.status === "done").forEach((i) => URL.revokeObjectURL(i.previewUrl))
      return prev.filter((i) => i.status !== "done")
    })
  }

  const updateItem = (localId: string, patch: Partial<UploadItem>) => {
    setItems((prev) => prev.map((i) => (i.localId === localId ? { ...i, ...patch } : i)))
  }

  const uploadAll = async () => {
    const queued = items.filter((i) => i.status === "queued" || i.status === "error")
    if (queued.length === 0) return

    queued.forEach((i) => updateItem(i.localId, { status: "uploading", progress: 0, error: undefined }))

    let presigned: PresignedUpload[] = []
    try {
      const res = await fetch(`${API_URL}/api/images/presigned-batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: queued.map((i) => ({
            filename: i.file.name,
            contentType: i.file.type,
          })),
        }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(`presigned-batch failed: ${res.status} ${text}`)
      }
      const data = await res.json()
      presigned = data.uploads
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get upload URLs"
      queued.forEach((i) => updateItem(i.localId, { status: "error", error: msg }))
      return
    }

    await Promise.all(
      queued.map(async (item, idx) => {
        const target = presigned[idx]
        try {
          await putWithProgress(target.uploadUrl, item.file, (pct) =>
            updateItem(item.localId, { progress: pct }),
          )
          updateItem(item.localId, { status: "done", progress: 100, remoteId: target.id })
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Upload failed"
          updateItem(item.localId, { status: "error", error: msg })
        }
      }),
    )

    setGalleryVersion((v) => v + 1)
  }

  const queuedCount = items.filter((i) => i.status === "queued" || i.status === "error").length
  const doneCount = items.filter((i) => i.status === "done").length

  return (
    <div className="space-y-10">
      <section>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 text-center transition ${
            isDragging
              ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
              : "border-neutral-300 bg-white hover:border-neutral-400 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-neutral-500"
          }`}
        >
          <svg
            className="mb-3 h-10 w-10 text-neutral-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
            />
          </svg>
          <p className="text-sm font-medium">Drop images here or click to browse</p>
          <p className="mt-1 text-xs text-neutral-500">
            JPEG, PNG, WebP, GIF, HEIC
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/heic"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files)
              e.target.value = ""
            }}
          />
        </div>

        {items.length > 0 && (
          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={uploadAll}
              disabled={queuedCount === 0}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-neutral-300 dark:disabled:bg-neutral-700"
            >
              Upload {queuedCount > 0 ? `(${queuedCount})` : ""}
            </button>
            {doneCount > 0 && (
              <button
                onClick={clearDone}
                className="rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Clear completed
              </button>
            )}
            <span className="ml-auto text-xs text-neutral-500">
              {items.length} file{items.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {items.length > 0 && (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => (
              <li
                key={item.localId}
                className="group relative overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="aspect-square w-full bg-neutral-100 dark:bg-neutral-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-full w-full object-cover"
                  />
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    removeItem(item.localId)
                  }}
                  className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                  aria-label="Remove"
                >
                  <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
                  </svg>
                </button>

                <div className="space-y-1 p-2">
                  <p className="truncate text-xs" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <StatusRow item={item} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Uploaded</h2>
          <button
            onClick={() => setGalleryVersion((v) => v + 1)}
            className="text-xs text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
          >
            Refresh
          </button>
        </div>
        <Gallery key={galleryVersion} apiUrl={API_URL} />
      </section>
    </div>
  )
}

function StatusRow({ item }: { item: UploadItem }) {
  if (item.status === "queued") {
    return <p className="text-xs text-neutral-500">Queued</p>
  }
  if (item.status === "uploading") {
    return (
      <div>
        <div className="h-1 w-full overflow-hidden rounded bg-neutral-200 dark:bg-neutral-800">
          <div
            className="h-full bg-blue-600 transition-all"
            style={{ width: `${item.progress}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-neutral-500">{item.progress}%</p>
      </div>
    )
  }
  if (item.status === "done") {
    return <p className="text-xs text-green-600 dark:text-green-400">Uploaded</p>
  }
  return (
    <p className="truncate text-xs text-red-600 dark:text-red-400" title={item.error}>
      {item.error ?? "Failed"}
    </p>
  )
}
