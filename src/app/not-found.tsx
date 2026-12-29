import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <AuthShell title="We can’t find that page" intro="The link may be old, or the event was removed.">
      <div className="flex flex-col gap-2">
        <Link href="/events" className={button("light")}>Browse events</Link>
        <Link href="/" className={button("text")}>Go home</Link>
      </div>
    </AuthShell>
  );
}
