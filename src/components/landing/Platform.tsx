import { MagicStar, ReceiptDiscount, Shop, StatusUp } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { Backdrop } from "@/components/Backdrop";
import { dashboard } from "@/components/marketing/glows";

const features = [
  { title: "Create", text: "Build beautiful event pages in minutes.", Icon: MagicStar },
  { title: "Sell", text: "Create flexible ticket types and accept payments securely.", Icon: ReceiptDiscount },
  { title: "Manage", text: "Create flexible ticket types and accept payments securely.", Icon: Shop },
  { title: "Measure", text: "Understand ticket sales, revenue and attendance.", Icon: StatusUp },
];

/* Floating labels around the dashboard, placed as percentages of its size. */
const chips = [
  { src: "chip-events", alt: "Events", width: 133, left: "-5.5%", top: "7%" },
  { src: "chip-attendees", alt: "Attendees", width: 140, left: "0.9%", top: "39%" },
  { src: "chip-sold", alt: "2,481 sold", width: 174, left: "42%", top: "57.8%" },
  { src: "chip-revenue", alt: "₦24.8M revenue", width: 149, left: "90%", top: "36%" },
  { src: "chip-attendance", alt: "94% attendance", width: 232, left: "93%", top: "3.9%" },
];

export function Platform() {
  return (
    <section id="platform" className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-36 lg:pt-[6.25rem]">
      <div className="flex flex-col items-center gap-4 text-center lg:flex-row lg:items-start lg:justify-between lg:text-left">
        <h2 className="text-[1.75rem] leading-none font-bold tracking-[-0.05em] md:text-[4rem]">
          Everything your event needs.
          <br />
          Nothing you don&apos;t.
        </h2>
        <div className="flex max-w-[21.25rem] flex-col items-center gap-4 lg:max-w-[25.6875rem] lg:items-end">
          <p className="text-base leading-none md:text-2xl md:leading-none">
            From your first ticket sale to the final check-in, Convia gives you the tools to run your event with confidence.
          </p>
          <Link href="/organizers" className="rounded-full bg-white px-6 py-2.5 text-xs font-medium text-black transition hover:bg-brand-800 hover:text-white md:flex md:h-12 md:items-center md:px-10 md:py-0 md:text-base">
            Explore
          </Link>
        </div>
      </div>
      <ul className="mt-12 grid grid-cols-2 gap-4 lg:mt-[6.9375rem] lg:grid-cols-4">
        {features.map(({ title, text, Icon }) => (
          <li key={title} className="flex flex-col gap-4 rounded-2xl bg-white p-4 text-black md:gap-6 md:p-6">
            <Icon size="2.5rem" />
            <h3 className="text-2xl leading-none font-bold tracking-[-0.05em] md:text-[2.5rem]">{title}</h3>
            <p className="text-base leading-none tracking-tight md:text-2xl md:leading-none">{text}</p>
          </li>
        ))}
      </ul>
      <h2 className="mx-auto mt-20 max-w-[16.25rem] text-center text-[2rem] leading-none font-medium tracking-[-0.05em] md:mt-36 md:max-w-none md:text-[4rem] lg:mt-20">
        Your entire event. <strong className="font-bold">One workspace.</strong>
      </h2>
      <div className="relative mx-auto mt-10 w-[76%] max-w-[68.75rem] md:mt-20 lg:w-full">
        <Backdrop wide={dashboard} className="inset-x-[-28%] -top-60 h-[78rem] max-lg:hidden [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_60%,transparent),linear-gradient(to_right,transparent,black_18%,black_82%,transparent)] [mask-composite:intersect]" />
        <Image
          src="/landing/dashboard.webp"
          alt="The Convia organizer dashboard showing tickets sold, revenue and recent orders"
          width={1265}
          height={818}
          sizes="64vw"
          className="relative h-auto w-full [mask-image:linear-gradient(to_bottom,black_60%,transparent)]"
        />
        {chips.map((chip, i) => (
          <Image
            key={chip.src}
            src={`/landing/${chip.src}.webp`}
            alt={chip.alt}
            width={chip.width * 2}
            height={112}
            className="bob absolute h-auto"
            style={{ left: chip.left, top: chip.top, width: `${(chip.width / 1100) * 100}%`, minWidth: 56, "--bob-delay": `${i * -1.3}s` } as React.CSSProperties}
          />
        ))}
      </div>
    </section>
  );
}
