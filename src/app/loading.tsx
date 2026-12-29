export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex max-w-md flex-col gap-4 p-6">
      {["h-8 w-40", "h-40", "h-24", "h-24"].map((size, i) => (
        <div key={i} className={`animate-pulse rounded-2xl bg-white/10 ${size}`} />
      ))}
    </div>
  );
}
