import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Profile settings" };

export default function ProfilePage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-24 text-center">
      <h1 className="text-4xl font-bold">Profile settings</h1>
      <p className="mt-3 font-light text-white/80">This page is on the way.</p>
      <Link href="/workspace" className="mt-8 flex h-12 items-center rounded-full bg-white px-6 font-medium text-black">Back to My Events</Link>
    </main>
  );
}
