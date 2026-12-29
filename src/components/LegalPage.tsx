import { Logo } from "./Logo";

export function LegalPage({ title, clauses }: { title: string; clauses: [string, string][] }) {
  return (
    <main>
      <header className="flex flex-col gap-8 px-6 pb-10 pt-8 md:px-24 md:pt-16">
        <div><Logo /></div>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold md:text-5xl">{title}</h1>
          <p className="text-sm font-medium text-yellow">Draft — needs legal review before launch</p>
        </div>
      </header>
      <section className="min-h-[60vh] rounded-t-[2rem] bg-panel px-6 py-10 text-black md:px-24 md:py-16">
        <ol className="flex max-w-3xl list-decimal flex-col gap-7 pl-5 text-lg font-bold">
          {clauses.map(([heading, body]) => (
            <li key={heading}>
              {heading}
              <p className="mt-2 text-base font-normal text-ink">{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
