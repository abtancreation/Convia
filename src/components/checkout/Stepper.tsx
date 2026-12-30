import { Fragment } from "react";

export type Step = "tickets" | "details" | "payment";

const steps: { id: Step; label: string }[] = [
  { id: "tickets", label: "Tickets" },
  { id: "details", label: "Your Details" },
  { id: "payment", label: "Payment" },
];

export function Stepper({ step }: { step: Step }) {
  const current = steps.findIndex((item) => item.id === step);
  return (
    <ol aria-label="Checkout steps" className="flex items-center gap-2 md:gap-4">
      {steps.map(({ id, label }, i) => (
        <Fragment key={id}>
          {i > 0 && <li aria-hidden className="h-px min-w-2 flex-1 bg-[repeating-linear-gradient(to_right,white_0_4px,transparent_4px_8px)] opacity-70" />}
          <li aria-current={i === current ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-3 md:gap-4">
            <span className={`flex size-8 items-center justify-center rounded-full text-xs font-semibold md:size-12 md:text-base ${i <= current ? "bg-[#feebca] text-black" : "bg-[#454545] text-white/60"}`}>
              0{i + 1}
            </span>
            <span className={`text-xs leading-none font-medium whitespace-nowrap sm:text-sm md:text-xl md:leading-none ${i <= current ? "text-[#feebca]" : "text-white/60"}`}>{label}</span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
