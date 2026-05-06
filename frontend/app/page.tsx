import Uploader from "@/components/Uploader"

export default function Page() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Image Uploader</h1>
        <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
          Drop images or click to choose. Files are uploaded directly to S3 via
          presigned URLs.
        </p>
      </header>
      <Uploader />
    </main>
  )
}
