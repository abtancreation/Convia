import Link from "next/link";
import { button } from "@/components/ui/button";
import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";

export function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
        <h1 className="font-display text-4xl font-extrabold">{title}</h1>
        <p className="text-white/70">This page is on the way.</p>
        <Link href="/" className={button("light", "mt-4")}>Back to home</Link>
      </main>
      <PublicFooter />
    </>
  );
}
