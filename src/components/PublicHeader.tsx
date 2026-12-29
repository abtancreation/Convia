import Link from "next/link";
import { Logo } from "./Logo";

export function PublicHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
      <Logo />
      <nav className="flex gap-5 text-sm font-medium">
        <Link href="/events">Events</Link>
        <Link href="/find-ticket">Find ticket</Link>
        <Link href="/login">Log in</Link>
      </nav>
    </header>
  );
}
