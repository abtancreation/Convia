import { HamburgerMenu } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/events", label: "Explore Events" },
  { href: "/event-solutions", label: "Event Solutions" },
  { href: "/organizers", label: "For Organizers" },
  { href: "/pricing", label: "Pricing" },
];

const pill = "rounded-full px-6 py-3.5 text-base font-medium transition";

export function LandingHeader() {
  return (
    <header className="relative z-20 flex items-start justify-between px-6 pt-10 lg:px-20 lg:pt-16">
      <nav aria-label="Main" className="hidden flex-col gap-3 text-lg leading-none font-light lg:flex">
        {links.map((link) => (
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
      <details className="group lg:hidden">
        <summary aria-label="Menu" className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl bg-white/15 [&::-webkit-details-marker]:hidden">
          <HamburgerMenu size={22} />
        </summary>
        <nav aria-label="Menu" className="absolute inset-x-6 top-full mt-3 flex flex-col rounded-3xl bg-surface p-3 text-base">
          {[...links, { href: "/login", label: "Login" }, { href: "/signup", label: "Create an Event" }].map((link) => (
            <Link key={link.href} href={link.href} className="rounded-2xl px-4 py-3 hover:bg-white/10">
              {link.label}
            </Link>
          ))}
        </nav>
      </details>
    </header>
  );
}
