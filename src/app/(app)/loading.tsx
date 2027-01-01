export default function Loading() {
  return (
    <div role="status" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">Loading page…</span>
      <div className="h-7 w-2/5 rounded-lg bg-teal-100" />
      <div className="h-32 rounded-3xl bg-teal-50" />
      <div className="h-16 rounded-2xl bg-gray-100" />
      <div className="h-16 rounded-2xl bg-gray-100" />
    </div>
  )
}
