import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="mx-auto mt-20 flex w-full max-w-6xl flex-wrap gap-5 border-t border-white/15 px-6 py-8 text-sm text-white/60">
      <Link href="/terms">Terms</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/refunds">Refund policy</Link>
    </footer>
  );
}
