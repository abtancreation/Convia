"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { MobileMenu } from "./MobileMenu";
import { navLinks } from "./nav";

const subscribe = (onChange: () => void) => {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
};
const scrolled = () => window.scrollY > 240;

/** The floating pill that takes over once the page header has scrolled away. */
export function ScrollNavbar() {
  const visible = useSyncExternalStore(subscribe, scrolled, () => false);
  return (
    <div
      inert={!visible}
      className={`fixed inset-x-0 top-3 z-50 flex justify-center px-4 transition duration-300 motion-reduce:transition-none lg:top-6 ${visible ? "translate-y-0 opacity-100" : "-translate-y-[150%] opacity-0"}`}
    >
      <div className="relative flex w-full items-center justify-between gap-6 rounded-full border border-white/20 bg-[rgb(62_62_62/0.78)] py-2 pr-2 pl-5 backdrop-blur-xl lg:w-auto lg:justify-start lg:px-6 lg:py-4">
        <Link href="/" className="shrink-0">
          <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} className="h-auto w-[104px] lg:w-[163px]" />
        </Link>
        <nav aria-label="Sections" className="hidden gap-4 text-lg leading-none font-light whitespace-nowrap lg:flex">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-4 text-base leading-none font-medium whitespace-nowrap lg:flex">
          <Link href="/login" className="rounded-full px-6 py-4 transition hover:bg-white/10">Login</Link>
          <Link href="/signup" className="rounded-full bg-white px-6 py-4 text-black transition hover:bg-brand-800 hover:text-white">
            Create an Event
          </Link>
        </div>
        <MobileMenu />
      </div>
    </div>
  );
}
