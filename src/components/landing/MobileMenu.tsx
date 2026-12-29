"use client";

import { HamburgerMenu } from "iconsax-reactjs";
import Link from "next/link";
import { navLinks } from "./nav";

export function MobileMenu() {
  return (
    <details className="lg:hidden">
      <summary
        aria-label="Menu"
        className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl bg-white/15 [&::-webkit-details-marker]:hidden"
      >
        <HamburgerMenu size="1.375rem" />
      </summary>
      <nav aria-label="Menu" className="absolute inset-x-4 top-full mt-3 flex flex-col rounded-3xl bg-surface p-3 text-base">
        {[...navLinks, { href: "/login", label: "Login" }, { href: "/signup", label: "Create an Event" }].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
            className="rounded-2xl px-4 py-3 hover:bg-white/10"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
