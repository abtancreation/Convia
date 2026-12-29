import Link from "next/link";

const pill = "flex w-full items-center justify-center rounded-full py-5 text-sm font-medium transition md:w-auto md:h-[4.5rem] md:px-16 md:py-0 md:text-xl";
const kinds = {
  glass: "border border-white/20 bg-white/10 hover:bg-brand-800",
  lime: "bg-[#aeec01] text-black hover:bg-brand-800 hover:text-white",
};
const tones = { home: "cta-glow", pricing: "cta-glow-pricing", warm: "cta-glow-warm" };

type Action = { href: string; label: string; kind: keyof typeof kinds };

type Props = {
  title?: string;
  text?: string;
  tone?: keyof typeof tones;
  actions?: Action[];
  /** Desktop space above the panel, which differs from page to page in the design. */
  className?: string;
};

export function ClosingCta({
  title = "What will you create next?",
  text = "Whether you're looking for your next experience or planning one of your own, Convia is here to make it happen.",
  tone = "home",
  className = "lg:pt-20",
  actions = [
    { href: "/signup", label: "Create an Event", kind: "glass" },
    { href: "/events", label: "Explore Events", kind: "lime" },
  ],
}: Props) {
  const wide = tone !== "home";
  return (
    <section className={`relative mx-auto w-full max-w-[86rem] px-6 pt-16 md:pt-28 ${className}`}>
      <div className={`${tones[tone]} flex min-h-[36.5rem] flex-col items-center justify-center gap-6 rounded-[2.5rem] px-4 py-20 text-center md:min-h-[32rem]`}>
        <h2 className={`text-[3rem] leading-[0.95] font-bold tracking-[-0.05em] md:leading-[0.9] ${wide ? "max-w-[68.75rem] md:text-[5rem]" : "max-w-[37.5rem] max-md:text-[4rem] md:text-[6rem]"}`}>
          {title}
        </h2>
        <p className="max-w-[47.0625rem] text-base leading-tight md:text-2xl md:leading-tight">{text}</p>
        <div className="mt-4 flex w-full flex-col gap-3 md:w-auto md:flex-row md:gap-4">
          {actions.map((action) => (
            <Link key={action.label} href={action.href} className={`${pill} ${kinds[action.kind]}`}>
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
