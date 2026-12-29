import Link from "next/link";

const pill = "flex w-full items-center justify-center rounded-full py-5 text-sm font-medium transition md:w-auto md:px-16 md:py-6 md:text-xl";

export function ClosingCta() {
  return (
    <section className="relative mx-auto w-full max-w-[1376px] px-6 pt-16 md:pt-28">
      <div className="cta-glow flex min-h-[584px] flex-col items-center justify-center gap-6 rounded-[40px] px-4 py-20 text-center md:min-h-[512px]">
        <h2 className="max-w-[600px] text-[64px] leading-[0.9] font-bold tracking-[-0.05em] md:text-[96px]">
          What will you create next?
        </h2>
        <p className="max-w-[753px] text-base leading-none md:text-2xl md:leading-none">
          Whether you&apos;re looking for your next experience or planning one of your own, Convia is here to make it happen.
        </p>
        <div className="mt-4 flex w-full flex-col gap-3 md:w-auto md:flex-row md:gap-4">
          <Link href="/signup" className={`${pill} border border-white/20 bg-white/10 hover:bg-brand-800`}>Create an Event</Link>
          <Link href="/events" className={`${pill} bg-[#aeec01] text-black hover:bg-brand-800 hover:text-white`}>Explore Events</Link>
        </div>
      </div>
    </section>
  );
}
