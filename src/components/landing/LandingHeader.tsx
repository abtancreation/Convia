import Image from "next/image";
import Link from "next/link";
import { MobileMenu } from "./MobileMenu";
import { navLinks } from "./nav";

const pill = "rounded-full px-6 py-3.5 text-base font-medium transition";

export function LandingHeader() {
  return (
    <header className="relative z-20 flex items-start justify-between px-6 pt-10 lg:px-20 lg:pt-16">
      <nav aria-label="Main" className="hidden flex-col gap-3 text-lg leading-none font-light lg:flex">
        {navLinks.map((link) => (
          <Link key={link.href} href={link.href} className="hover:underline">
            {link.label}
          </Link>
        ))}
      </nav>
      <Link href="/" className="lg:absolute lg:left-1/2 lg:-translate-x-1/2">
        <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} preload className="h-auto w-[104px] lg:w-[240px]" />
      </Link>
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/login" className={`${pill} hover:bg-white/10`}>Login</Link>
        <Link href="/signup" className={`${pill} bg-white text-black hover:bg-brand-800 hover:text-white`}>Create an Event</Link>
      </div>
      <MobileMenu />
    </header>
  );
}
