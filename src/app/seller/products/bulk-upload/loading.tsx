export default function Loading() {
  return (
    <div className="max-w-4xl animate-pulse space-y-4">
      <div className="h-8 w-48 rounded bg-muted" />
      <div className="h-40 rounded-xl border bg-muted" />
      <div className="h-10 w-64 rounded bg-muted" />
    </div>
  );
}
