import { ArrowLeft2, Location } from "iconsax-reactjs";
import Link from "next/link";

/** "Back" on the left and the city on the right, above the content. */
export function TopRow({ city, back }: { city: string; back?: { href: string; label: string } }) {
  return (
    <div className="flex h-10 items-center justify-between gap-4">
      {back ? (
        <Link href={back.href} className="flex items-center gap-2 text-lg leading-none hover:underline md:text-xl md:leading-none">
          <ArrowLeft2 size="1.5rem" />
          {back.label}
        </Link>
      ) : (
        <span />
      )}
      <p className="flex h-10 items-center gap-1 rounded-full border border-white/10 bg-[rgb(255_147_240/0.1)] px-6 text-base leading-none font-light">
        <Location size="1rem" className="shrink-0" />
        <span>
          Happening {city === "Online" ? "" : "in "}
          <strong className="font-medium">{city}</strong>
        </span>
      </p>
    </div>
  );
}
