import { Logo } from "./Logo";

/** Dark page with a soft colour wash and a card: auth, recovery and fallback screens. */
export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[radial-gradient(60%_60%_at_85%_10%,#5b4191_0%,transparent_70%),radial-gradient(50%_50%_at_75%_90%,#8a4f86_0%,transparent_70%),radial-gradient(40%_40%_at_0%_0%,#4a3320_0%,transparent_70%)] px-6 py-10 md:px-24">
      <Logo />
      <div className="mt-10 flex w-full max-w-[33rem] flex-col gap-8 md:mt-20">
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold md:text-5xl">{title}</h1>
          <p className="text-base font-light md:text-lg">{intro}</p>
        </header>
        <div className="flex flex-col gap-8 rounded-3xl bg-black p-6 md:p-10">{children}</div>
      </div>
    </main>
  );
}
