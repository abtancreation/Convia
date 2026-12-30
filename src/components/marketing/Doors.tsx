import { CountUp } from "./CountUp";
import { SectionTitle } from "./SectionTitle";

/* Each number with its glass labels, placed from the number's own corner as in the design. */
const stats = [
  {
    value: 1248,
    word: "registered",
    size: [272, 142],
    text: "1,248 registered",
    /** Where it stands on phones. */
    side: "self-start",
    labels: [
      { text: "Fast QR scanning", colour: "#ff93f0", place: "left-[-3.75rem] top-[-1.125rem] max-lg:left-[-0.5rem]" },
      { text: "Ticket validation", colour: "#ff6f00", place: "left-[5.625rem] top-[9.75rem] max-lg:top-[7.25rem]" },
    ],
  },
  {
    value: 892,
    word: "checked",
    size: [214, 131],
    text: "892 checked in",
    side: "self-end mr-6",
    labels: [
      { text: "Manual check-in fallback", colour: "#aeec01", place: "left-[7rem] top-[-1.125rem] max-md:left-[-3rem] md:max-lg:left-[1.5rem]" },
      { text: "Staff access controls", colour: "#02ba5a", place: "left-[6.9375rem] top-[9.25rem] max-md:left-[-1rem] md:max-lg:left-[2.5rem] max-lg:top-[7rem]" },
    ],
  },
  {
    value: 71,
    unit: "%",
    word: "checked",
    size: [214, 131],
    text: "71% checked in",
    side: "self-start ml-8",
    labels: [{ text: "Live attendance count", colour: "#ffcf01", place: "left-[9.8125rem] top-[8.9375rem] max-lg:left-[5rem] max-lg:top-[6.75rem]" }],
  },
] as const;

export function Doors() {
  return (
    <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32">
      <SectionTitle>
        When the doors open,
        <br />
        Convia keeps up.
      </SectionTitle>
      <ul className="relative mx-auto mt-16 flex max-w-[64.6875rem] flex-col gap-20 [--lettering:0.75] md:mt-20 md:h-[8rem] md:flex-row md:justify-between md:gap-0 md:pr-12 lg:mt-[5.75rem] lg:h-[9.75rem] lg:pr-0 lg:[--lettering:1]">
        {stats.map((stat, i) => (
          <li key={stat.text} className={`relative ${stat.side} md:m-0 md:self-start`}>
            <CountUp value={stat.value} unit={"unit" in stat ? stat.unit : undefined} word={stat.word} text={stat.text} width={stat.size[0]} height={stat.size[1]} />
            <ul>
              {stat.labels.map((label, k) => (
                <li
                  key={label.text}
                  className={`glass-pill bob absolute! flex h-10 items-center rounded-full px-5 text-sm font-medium whitespace-nowrap lg:h-12 lg:px-6 lg:text-base ${label.place}`}
                  style={{ color: label.colour, "--bob": "0.4rem", "--bob-delay": `${(i * 2 + k) * -1.1}s` } as React.CSSProperties}
                >
                  {label.text}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
