import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/organizers", label: "Organizers" },
  { href: "/signup", label: "Create an Event" },
  { href: "/#platform", label: "Platform" },
  { href: "/pricing", label: "Pricing" },
  { href: "/resources", label: "Resources" },
];

const legal = [
  { href: "/find-ticket", label: "Find my ticket" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refund policy" },
];

export function LandingFooter() {
  return (
    <footer className="relative mt-24">
      <div aria-hidden className="footer-glow pointer-events-none absolute inset-x-0 -top-[900px] bottom-0 -z-10" />
      <div className="mx-auto w-full max-w-[1376px] px-6">
        <Image src="/landing/footer-logo.webp" alt="Convia" width={547} height={160} className="mx-auto h-auto w-[233px] md:w-[547px]" />
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-6 md:mt-20">
          <ul className="flex flex-wrap gap-x-2 gap-y-2 text-xs font-light md:gap-x-6 md:text-lg">
            {links.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:underline">{link.label}</Link>
              </li>
            ))}
          </ul>
          {/* Social profile addresses are still needed before these become links. */}
          <div aria-hidden className="flex gap-3 md:gap-4">
            {["instagram", "twitter", "sms"].map((icon) => (
              <Image key={icon} src={`/landing/icon-${icon}.svg`} alt="" width={24} height={24} />
            ))}
          </div>
        </div>
        <ul className="mt-4 flex gap-4 text-xs text-white/60">
          {legal.map((link) => (
            <li key={link.label}>
              <Link href={link.href} className="hover:underline">{link.label}</Link>
            </li>
          ))}
        </ul>
      </div>
      <Image src="/landing/wordmark.webp" alt="" width={1728} height={242} sizes="100vw" className="mt-10 h-auto w-full mix-blend-overlay" />
    </footer>
  );
}
