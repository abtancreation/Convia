"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navLinks } from "./nav";

/** The four marketing links, with the current page picked out. */
export function NavLinks() {
  const pathname = usePathname();
  return navLinks.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={pathname === link.href ? "page" : undefined}
      className="hover:underline aria-[current=page]:font-bold"
    >
      {link.label}
    </Link>
  ));
}
