import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PublishedScreen } from "@/components/create/Published";

export const metadata: Metadata = { title: "Event published" };

export default function PublishedPage() {
  return (
    <main className="wash-night relative min-h-screen px-6 pt-16 pb-16 lg:pt-20">
      <Link href="/" className="mx-auto block w-fit lg:absolute lg:left-1/2 lg:-translate-x-1/2">
        <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} preload className="h-auto w-[8.625rem]" />
      </Link>
      <PublishedScreen />
    </main>
  );
}
