import Image from "next/image";
import Link from "next/link";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

const pill = "flex h-12 items-center rounded-full px-6 text-base font-medium transition";

export function LandingHeader() {
  return (
    <header className="relative z-20 flex items-start justify-between px-6 pt-10 lg:px-20 lg:pt-16">
      <nav aria-label="Main" className="hidden flex-col gap-3 text-lg leading-none font-light lg:flex">
<NavLinks />
      </nav>
      <Link href="/" className="lg:absolute lg:left-1/2 lg:-translate-x-1/2">
        <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} preload className="h-auto w-[6.5rem] lg:w-[15rem]" />
      </Link>
      <div className="hidden items-center gap-4 lg:mt-[1.3125rem] lg:flex">
        <Link href="/login" className={`${pill} hover:bg-white/10`}>Login</Link>
        <Link href="/signup" className={`${pill} bg-white text-black hover:bg-brand-800 hover:text-white`}>Create an Event</Link>
      </div>
      <MobileMenu />
    </header>
  );
}
