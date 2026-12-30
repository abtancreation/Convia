import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/** Titles drawn in Ganky, kept as artwork until the font is licensed for the web. */
const lettering = {
  almost: { src: "/titles/almost.svg", width: 431, height: 54 },
  welcome: { src: "/titles/welcome.svg", width: 480, height: 51 },
};

type Props = {
  title: string;
  art?: keyof typeof lettering;
  intro: string;
  /** Dark for signing up, colourful for everything else. */
  wash?: "wash-auth" | "wash-night";
  /** Shows the workspace picture, and which side the card goes on. */
  picture?: "left" | "right";
  children: ReactNode;
};

/** Full-height page with a colour wash and a black card: accounts, recovery and fallback screens. */
export function AuthShell({ title, art, intro, wash = "wash-auth", picture, children }: Props) {
  const card = <div className="flex w-full flex-col gap-10 rounded-3xl bg-black p-6 md:p-10 lg:w-[33rem]">{children}</div>;
  const collage = <Image src="/pages/art-dashboard.webp" alt="" width={1098} height={816} preload sizes="(min-width: 1024px) 40vw, 1px" className="hidden h-auto w-[42.875rem] lg:block" />;
  const sideCard = picture === "left";
  return (
    <main className={`${wash} min-h-screen px-6 pt-10 pb-16 lg:px-[12.5rem] lg:pt-[4.625rem]`}>
      <Link href="/" className="block w-fit">
        <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} preload className="h-auto w-[8rem] lg:w-[12.625rem]" />
      </Link>
      <div className={`mx-auto mt-10 flex w-full max-w-[33rem] flex-col gap-8 lg:mx-0 lg:mt-[6.875rem] lg:max-w-none ${sideCard ? "lg:flex-row lg:justify-between" : "lg:gap-10"}`}>
        <div>
          <header>
            <h1 className="text-4xl leading-none font-bold text-balance lg:text-[4rem] lg:leading-none">
              {art ? (
                <>
                  <span className="sr-only">{title}</span>
                  <Image {...lettering[art]} alt="" unoptimized preload className="h-10 w-auto lg:h-[3.375rem]" />
                </>
              ) : (
                title
              )}
            </h1>
            <p className="mt-3 text-lg leading-tight font-light lg:mt-6 lg:max-w-[33rem] lg:text-2xl lg:leading-none">{intro}</p>
          </header>
          {sideCard && <div className="mt-20">{collage}</div>}
        </div>
        {picture === "right" ? <div className="flex items-start justify-between">{card}{collage}</div> : card}
      </div>
    </main>
  );
}
